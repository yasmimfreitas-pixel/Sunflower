import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Coffee,
  Droplets,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getTodayDateKey, isMedicationScheduledForDate, useCopilot } from '../lib/store';
import type { EnergyCheckIn, TaskItem } from '../types/app';
import { FoodDiaryModal, getMealTypeLabel } from './FoodDiaryModal';
import { CuteGhostIcon, type GhostVariant } from './GhostIcons';
import { GymHabitTracker } from './GymHabitTracker';
import { MedicationsModal } from './MedicationsModal';

const ENERGY_META: Record<
  Exclude<EnergyCheckIn, ''>,
  { ghost: GhostVariant; label: string; banner: string }
> = {
  excellent: {
    ghost: 'excellent',
    label: 'Excelente',
    banner: 'Energia alta hoje — limite de novas adições ativo para evitar sobrecarga.',
  },
  good: {
    ghost: 'good',
    label: 'Bem',
    banner: 'Ritmo equilibrado — lembre de manter suas pausas curtas entre blocos.',
  },
  normal: {
    ghost: 'normal',
    label: 'Normal',
    banner: 'Um passo de cada vez. Só a tarefa atual importa agora.',
  },
  low: {
    ghost: 'low',
    label: 'Baixa energia',
    banner: 'Modo gentil ativado — tarefas opcionais ocultas e foco reduzido ao essencial.',
  },
  overloaded: {
    ghost: 'overloaded',
    label: 'Sobrecarregada',
    banner: 'Dia de proteção cognitiva — divida em micro-passos e respeite pausas.',
  },
};

const WATER_GOALS = [6, 8, 10, 12] as const;
const SLEEP_GOALS = [6, 7, 8, 9] as const;

const MOOD_GHOST_CHOICES: Array<{
  value: Exclude<EnergyCheckIn, ''>;
  ghost: GhostVariant;
  shortLabel: string;
  label: string;
}> = [
  { value: 'overloaded', ghost: 'overloaded', shortLabel: 'Difícil', label: 'Sobrecarregada' },
  { value: 'low', ghost: 'low', shortLabel: 'Baixo', label: 'Desanimada / Cansada' },
  { value: 'normal', ghost: 'normal', shortLabel: 'Neutro', label: 'Tranquila' },
  { value: 'good', ghost: 'good', shortLabel: 'Bem', label: 'Bem e leve' },
  { value: 'excellent', ghost: 'excellent', shortLabel: 'Radiante', label: 'Radiante' },
];

function getPlayfulWaterCue(cups: number, goal: number): string {
  if (cups <= 0) return 'Hora do primeiro gole';
  if (cups >= goal) return 'Fantasminha hidratado!';
  if (cups >= Math.ceil(goal / 2)) return 'Na metade do caminho!';
  return 'Um gole de cada vez';
}

function getPlayfulSleepCue(hours: number, goal: number): string {
  if (hours <= 0) return 'Quantas horas descansou?';
  if (hours >= goal) return 'Fantasminha bem descansado!';
  if (hours >= 6) return 'Recarregando aos poucos';
  return 'Descanso curto — seja gentil hoje';
}

function formatSleepHours(hours: number): string {
  return Number.isInteger(hours) ? `${hours}h` : `${String(hours).replace('.', ',')}h`;
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const NowDashboardView: React.FC<{ onChangeEnergy: () => void }> = ({ onChangeEnergy }) => {
  const {
    profile,
    tasks,
    todayLog,
    medications,
    foodEntries,
    completeTask,
    addTask,
    toggleTaskPriority,
    updateTaskSubsteps,
    toggleTaskSubstepDone,
    toggleHabit,
    updateWaterIntake,
    updateSleepHours,
    setQuickMood,
    recordFocusSession,
    showNudge,
  } = useCopilot();

  const [nowClock, setNowClock] = useState(() => new Date());
  const [skippedIds, setSkippedIds] = useState<string[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState(true);
  const [addingTask, setAddingTask] = useState(false);
  const [medsModalOpen, setMedsModalOpen] = useState(false);
  const [foodModalOpen, setFoodModalOpen] = useState(false);
  const [editingWaterGoal, setEditingWaterGoal] = useState(false);
  const [editingSleepGoal, setEditingSleepGoal] = useState(false);

  // Smart Pomodoro & Initiation states
  const defaultFocusSec = (profile.settings.focusMinutes || 25) * 60;
  const [timerMode, setTimerMode] = useState<'idle' | 'focus' | 'micro2' | 'break5' | 'break15'>('idle');
  const [secondsLeft, setSecondsLeft] = useState(defaultFocusSec);
  const [isRunning, setIsRunning] = useState(false);
  const [promptBreakChoice, setPromptBreakChoice] = useState(false);
  const [sessionElapsedSec, setSessionElapsedSec] = useState(0);
  const [idleSecondsWithoutStart, setIdleSecondsWithoutStart] = useState(0);
  const [continuousFocusMinutes, setContinuousFocusMinutes] = useState(0);
  const [hyperfocusDismissed, setHyperfocusDismissed] = useState(false);

  // AI Split loading/error
  const [splittingAi, setSplittingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Live clock
  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 10000);
    return () => window.clearInterval(id);
  }, []);

  // Day progress bar (workStartHour -> workEndHour)
  const dayProgressPercent = useMemo(() => {
    const startMin = profile.settings.workStartHour * 60;
    const endMin = Math.max(startMin + 60, profile.settings.workEndHour * 60);
    const curMin = nowClock.getHours() * 60 + nowClock.getMinutes();
    const pct = ((curMin - startMin) / (endMin - startMin)) * 100;
    return Math.max(0, Math.min(100, Math.round(pct)));
  }, [nowClock, profile.settings.workStartHour, profile.settings.workEndHour]);

  const isLowEnergyDay =
    todayLog.energyCheckIn === 'low' || todayLog.energyCheckIn === 'overloaded';

  // Filter pending tasks adapted for Cyclothymia
  const visiblePendingTasks = useMemo(() => {
    let list = tasks.filter((t) => t.status === 'pending');
    if (isLowEnergyDay) {
      const nonOptional = list.filter((t) => !t.isOptional);
      if (nonOptional.length > 0) {
        list = nonOptional;
      }
      list = list.slice(0, 3);
    }
    return [...list].sort((a, b) => {
      if (a.isPriority !== b.isPriority) return a.isPriority ? -1 : 1;
      if (a.scheduledHour >= 0 && b.scheduledHour >= 0) return a.scheduledHour - b.scheduledHour;
      return a.priorityOrder - b.priorityOrder;
    });
  }, [tasks, isLowEnergyDay]);

  const currentTask: TaskItem | null = useMemo(() => {
    const unskipped = visiblePendingTasks.filter((t) => !skippedIds.includes(t.id));
    return unskipped[0] || visiblePendingTasks[0] || null;
  }, [visiblePendingTasks, skippedIds]);

  const priorityTasks = useMemo(() => {
    return tasks.filter((t) => t.status === 'pending' && t.isPriority).slice(0, 3);
  }, [tasks]);

  // Track idle procrastination nudge ("Vamos fazer apenas 2 minutos?")
  useEffect(() => {
    if (!currentTask || isRunning || timerMode !== 'idle') {
      setIdleSecondsWithoutStart(0);
      return;
    }
    const id = window.setInterval(() => {
      setIdleSecondsWithoutStart((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [currentTask?.id, isRunning, timerMode]);

  // Countdown tick
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          if (timerMode === 'focus') {
            const mins = Math.round(defaultFocusSec / 60);
            void recordFocusSession(mins, true);
            setContinuousFocusMinutes((c) => c + mins);
            setPromptBreakChoice(true);
            showNudge('Ciclo concluído. Você merece respirar.');
          } else if (timerMode === 'micro2') {
            void recordFocusSession(2, false);
            setContinuousFocusMinutes((c) => c + 2);
            setTimerMode('focus');
            setSecondsLeft(defaultFocusSec);
            showNudge('Você venceu a barreira inicial! Quer continuar no bloco normal?');
          } else {
            setTimerMode('idle');
            setContinuousFocusMinutes(0);
            setHyperfocusDismissed(false);
            showNudge('Pausa concluída. Qual é a próxima pequena ação?');
          }
          return 0;
        }
        return prev - 1;
      });
      if (timerMode === 'focus' || timerMode === 'micro2') {
        setSessionElapsedSec((e) => e + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, timerMode, defaultFocusSec, recordFocusSession, showNudge]);

  const startPomodoro = () => {
    setPromptBreakChoice(false);
    setTimerMode('focus');
    setSecondsLeft(defaultFocusSec);
    setIsRunning(true);
  };

  const startTwoMinutes = () => {
    setPromptBreakChoice(false);
    setTimerMode('micro2');
    setSecondsLeft(120);
    setIsRunning(true);
  };

  const startBreak = (minutes: 5 | 15) => {
    setPromptBreakChoice(false);
    setTimerMode(minutes === 5 ? 'break5' : 'break15');
    setSecondsLeft(minutes * 60);
    setIsRunning(true);
    setContinuousFocusMinutes(0);
    setHyperfocusDismissed(false);
  };

  const handleCompleteNow = async () => {
    if (!currentTask) return;
    const spentMins = Math.round(sessionElapsedSec / 60);
    setIsRunning(false);
    setTimerMode('idle');
    setSessionElapsedSec(0);
    setPromptBreakChoice(false);
    setSkippedIds((prev) => prev.filter((id) => id !== currentTask.id));
    await completeTask(currentTask.id, spentMins);
  };

  const handleSplitWithAi = async () => {
    if (!currentTask) return;
    setSplittingAi(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/split-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskTitle: currentTask.title,
          estimatedMinutes: currentTask.estimatedMinutes,
          energyLevel: todayLog.energyCheckIn || 'normal',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao dividir tarefa');
      if (Array.isArray(data.substeps) && data.substeps.length > 0) {
        await updateTaskSubsteps(currentTask.id, data.substeps, data.estimatedMinutes);
        if (data.encouragement) showNudge(data.encouragement);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Não foi possível consultar o Copiloto IA.');
    } finally {
      setSplittingAi(false);
    }
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await addTask({
      title: newTaskTitle,
      isPriority: newTaskPriority,
      estimatedMinutes: 20,
      energyLevel: isLowEnergyDay ? 'low' : 'medium',
    });
    setNewTaskTitle('');
    setAddingTask(false);
  };

  const energyInfo = todayLog.energyCheckIn ? ENERGY_META[todayLog.energyCheckIn] : null;
  const showTwoMinuteNudge =
    Boolean(currentTask) &&
    timerMode === 'idle' &&
    !isRunning &&
    (idleSecondsWithoutStart >= 25 || todayLog.energyCheckIn === 'overloaded' || todayLog.energyCheckIn === 'low');

  const showHyperfocusGuard =
    !hyperfocusDismissed && (continuousFocusMinutes >= 50 || todayLog.focusMinutesTotal >= 75);

  const estimatedTotalSec = (currentTask?.estimatedMinutes || 25) * 60;
  const spentTotalSec = (currentTask?.spentMinutes || 0) * 60 + sessionElapsedSec;
  const remainingTaskMin = Math.max(0, Math.ceil((estimatedTotalSec - spentTotalSec) / 60));

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-4 sm:py-6 space-y-6 pb-28 md:pb-12">
      {/* Compact Structured Today + Time Blindness Header */}
      <section
        aria-label="Resumo do dia e linha de tempo"
        className="rounded-2xl border overflow-hidden shadow-xs grid grid-cols-1 md:grid-cols-12"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {/* Left Structured Data Cells: Date, XP, Current Emotion & Compact Guidance */}
        <div className="md:col-span-8 flex flex-col justify-between">
          <div
            className="grid grid-cols-12 divide-y sm:divide-y-0 sm:divide-x"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {/* Date Cell */}
            <div
              className="col-span-7 sm:col-span-5 px-3.5 py-2.5 flex flex-col justify-center"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span
                className="text-[11px] font-medium capitalize leading-tight"
                style={{ color: 'var(--text-secondary)' }}
              >
                {new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(nowClock)}
              </span>
              <span className="text-sm sm:text-[15px] font-semibold font-display tracking-tight truncate">
                {new Intl.DateTimeFormat('pt-BR', {
                  day: 'numeric',
                  month: 'long',
                }).format(nowClock)}
              </span>
            </div>

            {/* XP Cell (shares top row with Date on mobile) */}
            <div
              className="col-span-5 sm:col-span-2 sm:order-3 px-3.5 py-2.5 border-l sm:border-l-0 flex flex-col justify-center items-end sm:items-start"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span
                className="text-[11px] font-medium leading-tight"
                style={{ color: 'var(--text-secondary)' }}
              >
                XP
              </span>
              <span className="text-sm font-semibold font-mono tabular-nums">
                {profile.xp}
              </span>
            </div>

            {/* Interactive Current Emotion / Energy Cell */}
            <button
              type="button"
              onClick={onChangeEnergy}
              aria-label={`Emoção de agora: ${energyInfo ? energyInfo.label : 'Definir'}. Toque para alterar.`}
              className="col-span-12 sm:col-span-5 sm:order-2 px-3.5 py-2 min-h-[46px] flex items-center gap-2.5 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <CuteGhostIcon
                variant={energyInfo ? energyInfo.ghost : 'daisy'}
                className="w-6 h-6 shrink-0"
              />
              <div className="min-w-0 flex-1 flex sm:block items-baseline justify-between gap-2">
                <span
                  className="block text-[11px] font-medium leading-tight"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Emoção agora · Alterar
                </span>
                <span
                  className="block text-sm font-semibold font-display truncate"
                  style={{ color: 'var(--pink-text)' }}
                >
                  {energyInfo ? energyInfo.label : 'Definir'}
                </span>
              </div>
            </button>
          </div>

          {energyInfo && (
            <div
              className="px-3.5 py-1.5 border-t text-xs leading-snug"
              style={{
                backgroundColor: 'var(--bg-pink-soft)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--pink-text)',
              }}
            >
              {energyInfo.banner}
            </div>
          )}
        </div>

        {/* Right Contrasting Time & Day Progress Panel (Compact Single-Row) */}
        <div
          className="md:col-span-4 px-4 py-2.5 sm:px-5 flex flex-row items-center justify-between gap-3 border-t md:border-t-0 md:border-l"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div>
            <span className="block text-[11px] font-medium opacity-85 leading-tight">
              Agora
            </span>
            <div className="text-2xl sm:text-[28px] font-bold tracking-tight font-mono tabular-nums leading-none">
              {formatClock(nowClock)}
            </div>
          </div>

          <div className="w-28 sm:w-32 space-y-1 shrink-0">
            <div className="flex items-center justify-between text-[11px] font-medium font-mono tabular-nums opacity-90">
              <span>Dia</span>
              <span>{dayProgressPercent}%</span>
            </div>
            <div
              className="h-2 w-full rounded-full overflow-hidden"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--accent-fg) 22%, transparent)',
              }}
              role="progressbar"
              aria-valuenow={dayProgressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progresso do dia"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${dayProgressPercent}%`,
                  backgroundColor: 'var(--accent-fg)',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Gentle Hyperfocus Care Guard (Non-intrusive) */}
      {showHyperfocusGuard && (
        <section
          aria-label="Cuidado no hiperfoco"
          className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-1">
            <p className="text-sm font-medium" style={{ color: 'var(--accent-text)' }}>
              Você está em foco contínuo há bastante tempo.
            </p>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Hora de beber água · Alongar os ombros · Ir ao banheiro · Respirar devagar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setHyperfocusDismissed(true);
              setContinuousFocusMinutes(0);
              showNudge('Pausa registrada. Cuidar do corpo também é avançar.');
            }}
            className="rounded-xl px-4 py-2 min-h-[44px] text-sm font-medium border shrink-0 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            Já fiz uma pausa
          </button>
        </section>
      )}

      {/* BLOCO "AGORA" — Single Dominant Focal Anchor */}
      <section
        aria-labelledby="now-block-heading"
        className="rounded-3xl border p-6 sm:p-10 space-y-8"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5">
            <CuteGhostIcon variant="daisy" className="w-7 h-7" />
            <span
              id="now-block-heading"
              className="text-xs font-semibold tracking-widest uppercase"
              style={{ color: 'var(--accent-text)' }}
            >
              Agora
            </span>
          </div>

          {currentTask && (
            <div className="flex items-center gap-3 text-sm tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4" aria-hidden="true" />
                Restam {remainingTaskMin} min
              </span>
              <span aria-hidden="true">·</span>
              <span>Gasto {Math.floor(spentTotalSec / 60)} min</span>
              <span aria-hidden="true">·</span>
              <span>Est. {currentTask.estimatedMinutes} min</span>
            </div>
          )}
        </div>

        {currentTask ? (
          <div className="space-y-7">
            <div className="space-y-4">
              <h2
                className="text-3xl sm:text-5xl font-semibold tracking-tight leading-tight font-display"
                style={{ textWrap: 'balance' }}
              >
                {currentTask.title}
              </h2>

              {/* Micro-steps if divided */}
              {currentTask.substeps.length > 0 && (
                <ul className="space-y-2 pt-2 max-w-2xl" aria-label="Micro-passos">
                  {currentTask.substeps.map((step, idx) => {
                    const done = currentTask.completedSubsteps.includes(idx);
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() => void toggleTaskSubstepDone(currentTask.id, idx)}
                          className="w-full flex items-center gap-3 text-left rounded-xl px-3.5 py-2.5 min-h-[44px] border transition-colors"
                          style={{
                            borderColor: 'var(--border-hairline)',
                            backgroundColor: done ? 'var(--bg-subtle)' : 'transparent',
                          }}
                        >
                          <span
                            className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                            style={{
                              borderColor: done ? 'var(--accent)' : 'var(--border-hairline)',
                              backgroundColor: done ? 'var(--accent)' : 'transparent',
                              color: 'var(--accent-fg)',
                            }}
                          >
                            {done && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                          </span>
                          <span className={`text-base ${done ? 'line-through opacity-60' : ''}`}>
                            {step}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Initiation nudge ("Vamos fazer apenas 2 minutos?") */}
            {showTwoMinuteNudge && (
              <div
                className="rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border"
                style={{
                  backgroundColor: 'var(--pink-soft)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center gap-3.5">
                  <CuteGhostIcon variant="sparkle" className="w-9 h-9 shrink-0" />
                  <div>
                    <p className="text-base font-medium">Vamos fazer apenas 2 minutos?</p>
                    <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                      Começar pequeno reduz o bloqueio. Depois você decide se continua.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={startTwoMinutes}
                  className="rounded-xl px-5 py-3 min-h-[44px] text-sm font-medium shrink-0 whitespace-nowrap"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  Começar agora
                </button>
              </div>
            )}

            {/* Pomodoro Completion Choice */}
            {promptBreakChoice && (
              <div
                className="rounded-2xl p-5 border space-y-4"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <p className="text-base font-medium">
                  Bloco concluído! O que faz sentido para você agora?
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={startPomodoro}
                    className="rounded-xl px-4 py-2.5 min-h-[44px] text-sm font-medium"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    Continuar mais 25 min
                  </button>
                  <button
                    type="button"
                    onClick={() => startBreak(todayLog.pomodoroCycles > 0 && todayLog.pomodoroCycles % 4 === 0 ? 15 : 5)}
                    className="rounded-xl px-4 py-2.5 min-h-[44px] text-sm font-medium border inline-flex items-center gap-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <Coffee className="w-4 h-4" aria-hidden="true" />
                    {todayLog.pomodoroCycles > 0 && todayLog.pomodoroCycles % 4 === 0
                      ? 'Pausa longa (15 min)'
                      : 'Pausa 5 minutos'}
                  </button>
                </div>
              </div>
            )}

            {/* Timer & Primary Actions */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleCompleteNow()}
                  className="inline-flex items-center justify-center gap-2.5 rounded-2xl px-7 py-4 min-h-[52px] text-base font-semibold transition-transform active:scale-[0.99] whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                >
                  <Check className="w-5 h-5" aria-hidden="true" />
                  Concluir (+{currentTask.isPriority ? 25 : 10} XP)
                </button>

                {timerMode === 'idle' ? (
                  <button
                    type="button"
                    onClick={startPomodoro}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border px-5 py-4 min-h-[52px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap shrink-0"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Pomodoro ({profile.settings.focusMinutes} min)
                  </button>
                ) : (
                  <div
                    className="inline-flex items-center gap-3 rounded-2xl border px-4 py-2 min-h-[52px]"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <span className="text-xl font-mono font-semibold tabular-nums">
                      {formatTimer(secondsLeft)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsRunning((r) => !r)}
                      className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[40px] min-w-[40px] flex items-center justify-center"
                      aria-label={isRunning ? 'Pausar timer' : 'Retomar timer'}
                    >
                      {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsRunning(false);
                        setTimerMode('idle');
                        setSecondsLeft(defaultFocusSec);
                      }}
                      className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[40px] min-w-[40px] flex items-center justify-center"
                      aria-label="Reiniciar timer"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={splittingAi}
                  onClick={() => void handleSplitWithAi()}
                  className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 min-h-[44px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <CuteGhostIcon variant="sparkle" className="w-5 h-5" />
                  {splittingAi ? 'Dividindo...' : 'Dividir em micro-passos'}
                </button>

                {visiblePendingTasks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSkippedIds((prev) => [...prev, currentTask.id])}
                    className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 min-h-[44px] text-sm hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap shrink-0"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <SkipForward className="w-4 h-4" aria-hidden="true" />
                    Outra depois
                  </button>
                )}
              </div>
            </div>

            {aiError && (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {aiError}
              </p>
            )}
          </div>
        ) : (
          <div className="py-6 space-y-4">
            <div className="flex items-center gap-4">
              <CuteGhostIcon variant="daisy" className="w-16 h-16 shrink-0" />
              <h2 className="text-2xl sm:text-3xl font-semibold font-display">
                Tudo calmo por aqui.
              </h2>
            </div>
            <p className="text-base max-w-lg" style={{ color: 'var(--text-secondary)' }}>
              Você concluiu suas ações visíveis de agora. Descanse sem culpa ou adicione uma única prioridade se fizer sentido.
            </p>
            <button
              type="button"
              onClick={() => setAddingTask(true)}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-3 min-h-[44px] text-sm font-medium"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Definir próximo passo
            </button>
          </div>
        )}
      </section>

      {/* Bottom Asymmetric Pair: 3 Priorities + 5 Essential Habits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 3 Priorities Rule */}
        <section
          aria-labelledby="priorities-heading"
          className="lg:col-span-7 rounded-2xl border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 id="priorities-heading" className="text-lg font-semibold font-display">
                Prioridades de Hoje
              </h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {priorityTasks.length} de 3 preenchidas · menos decisões, mais paz
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddingTask((a) => !a)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 min-h-[44px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Adicionar
            </button>
          </div>

          {addingTask && (
            <form onSubmit={(e) => void handleQuickAdd(e)} className="space-y-3 pt-1 pb-2">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Qual é a pequena ação?"
                maxLength={200}
                className="w-full rounded-xl border px-4 py-3 text-base focus:outline-none focus:ring-2"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-sm min-h-[40px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                  Marcar como prioridade (máx. 3)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingTask(false)}
                    className="rounded-xl px-4 py-2 min-h-[40px] text-sm"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl px-4 py-2 min-h-[40px] text-sm font-medium"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    Salvar
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {priorityTasks.length === 0 ? (
              <p className="py-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
                Nenhuma prioridade definida ainda. Escolha até 3 para guiar seu dia.
              </p>
            ) : (
              priorityTasks.map((task, idx) => (
                <div
                  key={task.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="text-sm font-mono tabular-nums shrink-0"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      0{idx + 1}.
                    </span>
                    <span className="text-base truncate">{task.title}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {task.estimatedMinutes} min
                    </span>
                    <button
                      type="button"
                      onClick={() => void completeTask(task.id, 0)}
                      className="rounded-lg border px-3 py-1.5 min-h-[38px] text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      Concluir
                    </button>
                  </div>
                </div>
              ))
            )}

            {/* Show non-priority pending tasks softly only to promote into priority (test 4th priority swap) */}
            {tasks.filter((t) => t.status === 'pending' && !t.isPriority).slice(0, 2).map((t) => (
              <div
                key={t.id}
                className="py-3 flex items-center justify-between gap-3 opacity-80"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <span className="text-sm truncate" style={{ color: 'var(--text-secondary)' }}>
                  {t.title}
                </span>
                <button
                  type="button"
                  onClick={() => void toggleTaskPriority(t.id)}
                  className="text-xs underline underline-offset-4 min-h-[36px] shrink-0"
                  style={{ color: 'var(--accent-text)' }}
                >
                  Tornar prioridade
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* 5 Core Habits Only */}
        {profile.settings.showHabitsWidget && (
          <section
            aria-labelledby="habits-heading"
            className="lg:col-span-5 rounded-2xl border p-6 space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div>
              <h3 id="habits-heading" className="text-lg font-semibold font-display">
                Cuidado Essencial
              </h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Apenas os 5 pilares do dia (+15 XP)
              </p>
            </div>

            <div className="space-y-2.5">
              {/* 1. Remédios: clicking opens personal medication list & schedules */}
              {(() => {
                const medsChecked = todayLog.habits.medication;
                const takenIds = todayLog.medicationsTaken || [];
                const todayKey = getTodayDateKey();
                const scheduledToday = medications.filter((m) =>
                  isMedicationScheduledForDate(m, todayKey)
                );
                const takenCount = scheduledToday.filter((m) => takenIds.includes(m.id)).length;
                const scheduleHint =
                  medications.length === 0
                    ? 'Adicionar horários e repetição'
                    : scheduledToday.length > 0
                    ? `${takenCount}/${scheduledToday.length} hoje · ${scheduledToday
                        .slice(0, 2)
                        .map((m) => m.time)
                        .join(', ')}${scheduledToday.length > 2 ? '…' : ''}`
                    : `${medications.length} salvos · nenhum obrigatório hoje`;
                return (
                  <div
                    className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 min-h-[52px] transition-colors"
                    style={{
                      borderColor: medsChecked ? 'var(--accent)' : 'var(--border-hairline)',
                      backgroundColor: medsChecked ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setMedsModalOpen(true)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left py-1 rounded-lg hover:opacity-85"
                    >
                      <CuteGhostIcon variant="pill" className="w-6 h-6 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-base font-medium leading-tight">Remédios</div>
                        <div
                          className="text-xs truncate tabular-nums"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {scheduleHint}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleHabit('medication')}
                      aria-pressed={medsChecked}
                      aria-label={
                        medsChecked
                          ? 'Desmarcar remédios de hoje'
                          : 'Marcar remédios como tomados hoje'
                      }
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <span
                        className="w-6 h-6 rounded-lg border flex items-center justify-center"
                        style={{
                          borderColor: medsChecked ? 'var(--accent)' : 'var(--border-hairline)',
                          backgroundColor: medsChecked ? 'var(--accent)' : 'transparent',
                          color: 'var(--accent-fg)',
                        }}
                      >
                        {medsChecked && <Check className="w-4 h-4" aria-hidden="true" />}
                      </span>
                    </button>
                  </div>
                );
              })()}

              {/* 2. Água: Playful interactive water cups / droplets tracker */}
              {(() => {
                const waterCups = todayLog.waterCups || 0;
                const waterGoal = todayLog.waterGoalCups || 8;
                const waterPct = Math.min(100, Math.round((waterCups / waterGoal) * 100));
                const waterDone = todayLog.habits.water || waterCups >= waterGoal;
                const mlTotal = waterCups * 250;

                return (
                  <div
                    className="rounded-xl border p-3.5 space-y-3 transition-colors"
                    style={{
                      borderColor: waterDone ? 'var(--accent)' : 'var(--border-hairline)',
                      backgroundColor: waterDone ? 'var(--bg-blue-soft)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <motion.span
                          key={waterCups}
                          initial={{ scale: 0.9, y: 2 }}
                          animate={{ scale: 1, y: 0 }}
                          transition={{ duration: 0.2 }}
                          className="inline-flex shrink-0"
                        >
                          <CuteGhostIcon variant="water" className="w-6 h-6" />
                        </motion.span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-base font-medium leading-tight">Água</span>
                            <span
                              className="text-xs tabular-nums"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {waterCups}/{waterGoal} copos · {mlTotal} ml
                            </span>
                          </div>
                          <p className="text-xs" style={{ color: 'var(--accent-text)' }}>
                            {getPlayfulWaterCue(waterCups, waterGoal)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void updateWaterIntake(Math.max(0, waterCups - 1))}
                          disabled={waterCups <= 0}
                          aria-label="Remover 1 copo de água"
                          className="w-8 h-8 rounded-lg border flex items-center justify-center disabled:opacity-35 hover:bg-black/5 dark:hover:bg-white/5"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void updateWaterIntake(waterCups + 1)}
                          aria-label="Adicionar 1 copo de água (250 ml)"
                          className="h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-transform active:scale-95"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-fg)',
                          }}
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>250ml</span>
                        </button>
                      </div>
                    </div>

                    {/* Playful interactive water droplets */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Copos de água de hoje">
                        {Array.from({ length: waterGoal }).map((_, idx) => {
                          const cupNum = idx + 1;
                          const filled = cupNum <= waterCups;
                          const nextVal = filled && cupNum === waterCups ? cupNum - 1 : cupNum;
                          return (
                            <button
                              key={cupNum}
                              type="button"
                              onClick={() => void updateWaterIntake(nextVal)}
                              aria-label={`${cupNum} ${cupNum === 1 ? 'copo' : 'copos'} (${cupNum * 250} ml)`}
                              aria-pressed={filled}
                              className="w-7 h-7 rounded-lg flex items-center justify-center transition-transform hover:scale-110 active:scale-90"
                              style={{
                                backgroundColor: filled ? 'var(--accent-soft)' : 'transparent',
                              }}
                            >
                              <Droplets
                                className="w-4 h-4 transition-colors"
                                style={{
                                  color: filled ? 'var(--accent)' : 'var(--text-secondary)',
                                  fill: filled ? 'var(--accent)' : 'transparent',
                                  opacity: filled ? 1 : 0.4,
                                }}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setEditingWaterGoal((v) => !v)}
                        className="text-[11px] underline decoration-dotted underline-offset-4 shrink-0"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Meta: {waterGoal * 250} ml
                      </button>
                    </div>

                    {editingWaterGoal && (
                      <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                        <span style={{ color: 'var(--text-secondary)' }}>Meta diária:</span>
                        <div className="flex items-center gap-1">
                          {WATER_GOALS.map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => {
                                void updateWaterIntake(waterCups, g);
                                setEditingWaterGoal(false);
                              }}
                              className="px-2 py-1 rounded-md border tabular-nums"
                              style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: waterGoal === g ? 'var(--accent)' : 'var(--bg-surface)',
                                color: waterGoal === g ? 'var(--accent-fg)' : 'var(--text-primary)',
                              }}
                            >
                              {g * 250}ml
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Animated water fill bar */}
                    <div
                      className="h-1.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-subtle)' }}
                      aria-hidden="true"
                    >
                      <motion.div
                        className="h-full rounded-full"
                        initial={false}
                        animate={{ width: `${waterPct}%` }}
                        transition={{ duration: 0.25 }}
                        style={{
                          background: 'linear-gradient(90deg, var(--accent-soft), var(--accent))',
                        }}
                      />
                    </div>
                  </div>
                );
              })()}

              {/* 3. Alimentação: clicking opens Diário Alimentar */}
              {(() => {
                const foodChecked = todayLog.habits.food || foodEntries.length > 0;
                const latestMeal = foodEntries[foodEntries.length - 1];
                const foodHint =
                  foodEntries.length > 0
                    ? `${foodEntries.length} ${
                        foodEntries.length === 1 ? 'refeição' : 'refeições'
                      } · ${getMealTypeLabel(latestMeal.mealType)} (${latestMeal.time})`
                    : 'Abrir diário alimentar';
                return (
                  <div
                    className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 min-h-[52px] transition-colors"
                    style={{
                      borderColor: foodChecked ? 'var(--accent)' : 'var(--border-hairline)',
                      backgroundColor: foodChecked ? 'var(--pink-soft)' : 'transparent',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setFoodModalOpen(true)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left py-1 rounded-lg hover:opacity-85"
                    >
                      <CuteGhostIcon variant="food" className="w-6 h-6 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-base font-medium leading-tight">Alimentação</div>
                        <div
                          className="text-xs truncate tabular-nums"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {foodHint}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleHabit('food')}
                      aria-pressed={todayLog.habits.food}
                      aria-label={
                        todayLog.habits.food
                          ? 'Desmarcar alimentação de hoje'
                          : 'Marcar alimentação como feita hoje'
                      }
                      className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <span
                        className="w-6 h-6 rounded-lg border flex items-center justify-center"
                        style={{
                          borderColor: todayLog.habits.food ? 'var(--accent)' : 'var(--border-hairline)',
                          backgroundColor: todayLog.habits.food ? 'var(--accent)' : 'transparent',
                          color: 'var(--accent-fg)',
                        }}
                      >
                        {todayLog.habits.food && <Check className="w-4 h-4" aria-hidden="true" />}
                      </span>
                    </button>
                  </div>
                );
              })()}

              {/* 4. Sono: playful sleep hours tracker */}
              {(() => {
                const sleepHours = todayLog.sleepHours || 0;
                const sleepGoal = todayLog.sleepGoalHours || 8;
                const sleepPct = Math.min(100, Math.round((sleepHours / sleepGoal) * 100));
                const sleepDone = todayLog.habits.sleep || sleepHours >= sleepGoal;

                return (
                  <div
                    className="rounded-xl border p-3.5 space-y-3 transition-colors"
                    style={{
                      borderColor: sleepDone ? 'var(--accent)' : 'var(--border-hairline)',
                      backgroundColor: sleepDone ? 'var(--bg-blue-soft)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <motion.span
                          key={sleepHours}
                          initial={{ scale: 0.9, rotate: -6 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ duration: 0.2 }}
                          className="inline-flex shrink-0"
                        >
                          <CuteGhostIcon variant="sleep" className="w-6 h-6" />
                        </motion.span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-base font-medium leading-tight">Sono</span>
                            <span
                              className="text-xs tabular-nums"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {formatSleepHours(sleepHours)} / {sleepGoal}h
                            </span>
                          </div>
                          <p className="text-xs" style={{ color: 'var(--accent-text)' }}>
                            {getPlayfulSleepCue(sleepHours, sleepGoal)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void updateSleepHours(Math.max(0, sleepHours - 0.5))}
                          disabled={sleepHours <= 0}
                          aria-label="Diminuir 30 minutos de sono"
                          className="w-8 h-8 rounded-lg border flex items-center justify-center disabled:opacity-35 hover:bg-black/5 dark:hover:bg-white/5"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void updateSleepHours(sleepHours + 0.5)}
                          disabled={sleepHours >= 16}
                          aria-label="Adicionar 30 minutos de sono"
                          className="h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-transform active:scale-95 disabled:opacity-35"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-fg)',
                          }}
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>30m</span>
                        </button>
                      </div>
                    </div>

                    {/* Playful clickable sleep moons (1h each) */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Horas de sono">
                        {Array.from({ length: sleepGoal }).map((_, idx) => {
                          const hourNum = idx + 1;
                          const filled = sleepHours >= hourNum;
                          const halfFilled = !filled && sleepHours >= hourNum - 0.5;
                          const nextVal = sleepHours === hourNum ? hourNum - 1 : hourNum;
                          return (
                            <button
                              key={hourNum}
                              type="button"
                              onClick={() => void updateSleepHours(nextVal)}
                              aria-label={`${hourNum} ${hourNum === 1 ? 'hora' : 'horas'} de sono`}
                              aria-pressed={filled}
                              className="w-7 h-7 rounded-lg flex items-center justify-center transition-transform hover:scale-110 active:scale-90"
                              style={{
                                backgroundColor: filled || halfFilled ? 'var(--accent-soft)' : 'transparent',
                              }}
                            >
                              <Moon
                                className="w-4 h-4 transition-colors"
                                style={{
                                  color: filled || halfFilled ? 'var(--accent)' : 'var(--text-secondary)',
                                  fill: filled ? 'var(--accent)' : 'transparent',
                                  opacity: filled ? 1 : halfFilled ? 0.75 : 0.4,
                                }}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setEditingSleepGoal((v) => !v)}
                        className="text-[11px] underline decoration-dotted underline-offset-4 shrink-0"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        Meta: {sleepGoal}h
                      </button>
                    </div>

                    {editingSleepGoal && (
                      <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                        <span style={{ color: 'var(--text-secondary)' }}>Meta de sono:</span>
                        <div className="flex items-center gap-1">
                          {SLEEP_GOALS.map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => {
                                void updateSleepHours(sleepHours, g);
                                setEditingSleepGoal(false);
                              }}
                              className="px-2 py-1 rounded-md border tabular-nums"
                              style={{
                                borderColor: 'var(--border-hairline)',
                                backgroundColor: sleepGoal === g ? 'var(--accent)' : 'var(--bg-surface)',
                                color: sleepGoal === g ? 'var(--accent-fg)' : 'var(--text-primary)',
                              }}
                            >
                              {g}h
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Animated night sky progress bar */}
                    <div
                      className="h-1.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-subtle)' }}
                      aria-hidden="true"
                    >
                      <motion.div
                        className="h-full rounded-full"
                        initial={false}
                        animate={{ width: `${sleepPct}%` }}
                        transition={{ duration: 0.25 }}
                        style={{
                          background: 'linear-gradient(90deg, var(--accent-soft), var(--accent))',
                        }}
                      />
                    </div>
                  </div>
                );
              })()}

              {/* 5. Humor: clickable cute ghost mood selector */}
              {(() => {
                const selectedMood = MOOD_GHOST_CHOICES.find((m) => m.value === todayLog.quickMood);
                const moodDone = todayLog.habits.mood || Boolean(selectedMood);

                return (
                  <div
                    className="rounded-xl border p-3.5 space-y-2.5 transition-colors"
                    style={{
                      borderColor: moodDone ? 'var(--accent)' : 'var(--border-hairline)',
                      backgroundColor: moodDone ? 'var(--pink-soft)' : 'transparent',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <CuteGhostIcon
                          variant={selectedMood ? selectedMood.ghost : 'mood'}
                          className="w-6 h-6 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-base font-medium leading-tight">Humor</div>
                          <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                            {selectedMood
                              ? `Agora: ${selectedMood.label}`
                              : 'Toque em um fantasminha para medir'}
                          </p>
                        </div>
                      </div>

                      {moodDone && (
                        <span
                          className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-fg)',
                          }}
                          aria-label="Humor registrado"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </span>
                      )}
                    </div>

                    <div
                      className="grid grid-cols-5 gap-1.5"
                      role="group"
                      aria-label="Medir humor com fantasminhas"
                    >
                      {MOOD_GHOST_CHOICES.map((choice) => {
                        const active = todayLog.quickMood === choice.value;
                        return (
                          <button
                            key={choice.value}
                            type="button"
                            onClick={() => void setQuickMood(choice.value)}
                            aria-pressed={active}
                            aria-label={`Humor: ${choice.label}`}
                            className="flex flex-col items-center justify-center gap-1 rounded-xl border py-2 px-1 min-h-[58px] transition-all hover:scale-[1.03] active:scale-95"
                            style={{
                              borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                              backgroundColor: active ? 'var(--bg-surface)' : 'var(--bg-canvas)',
                              boxShadow: active ? '0 0 0 1px var(--accent)' : 'none',
                            }}
                          >
                            <CuteGhostIcon variant={choice.ghost} className="w-7 h-7 shrink-0" />
                            <span
                              className="text-[10px] font-medium leading-none truncate max-w-full"
                              style={{
                                color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                              }}
                            >
                              {choice.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </section>
        )}
      </div>

      {/* Gym Habit Tracker */}
      <GymHabitTracker />

      <MedicationsModal open={medsModalOpen} onClose={() => setMedsModalOpen(false)} />
      <FoodDiaryModal open={foodModalOpen} onClose={() => setFoodModalOpen(false)} />
    </div>
  );
};
