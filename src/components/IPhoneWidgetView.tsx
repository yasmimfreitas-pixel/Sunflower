import React, { useMemo } from 'react';
import { ArrowUpRight, Check, Droplets, Dumbbell, Pill, Plus, Sparkles } from 'lucide-react';
import { getTodayDateKey, isMedicationScheduledForDate, useCopilot } from '../lib/store';
import { computeWeeklyGymDone } from '../lib/widgetSync';
import type { EnergyCheckIn } from '../types/app';
import { CuteGhostIcon, type GhostVariant } from './GhostIcons';

const ENERGY_PILLS: Array<{
  value: Exclude<EnergyCheckIn, ''>;
  label: string;
  ghost: GhostVariant;
}> = [
  { value: 'excellent', label: 'Excelente', ghost: 'excellent' },
  { value: 'good', label: 'Bem', ghost: 'good' },
  { value: 'normal', label: 'Normal', ghost: 'normal' },
  { value: 'low', label: 'Baixa', ghost: 'low' },
  { value: 'overloaded', label: 'Pausa', ghost: 'overloaded' },
];

export const IPhoneWidgetView: React.FC<{
  onOpenFullApp: () => void;
  onOpenBrainDump: () => void;
}> = ({ onOpenFullApp, onOpenBrainDump }) => {
  const {
    profile,
    tasks,
    todayLog,
    medications,
    historyLogs,
    setEnergyCheckIn,
    completeTask,
    updateWaterIntake,
    toggleMedicationTakenToday,
    logGymDay,
  } = useCopilot();

  const todayKey = getTodayDateKey();

  const priorities = useMemo(
    () =>
      tasks
        .filter((t) => t.isPriority && t.status !== 'archived')
        .sort((a, b) => a.priorityOrder - b.priorityOrder)
        .slice(0, 3),
    [tasks]
  );

  const scheduledMeds = useMemo(
    () =>
      medications
        .filter((m) => isMedicationScheduledForDate(m, todayKey))
        .sort((a, b) => a.time.localeCompare(b.time)),
    [medications, todayKey]
  );

  const takenSet = new Set(todayLog.medicationsTaken || []);
  const medsTaken = scheduledMeds.filter((m) => takenSet.has(m.id)).length;
  const nextPendingMed = scheduledMeds.find((m) => !takenSet.has(m.id)) || null;

  const waterCups = todayLog.waterCups || 0;
  const waterGoal = todayLog.waterGoalCups || 8;

  const weeklyGymGoal = Math.max(1, Math.min(7, profile.settings.gymWeeklyGoal || 3));
  const weeklyGymDone = useMemo(
    () => computeWeeklyGymDone(historyLogs, todayLog, todayKey),
    [historyLogs, todayLog, todayKey]
  );

  const activeEnergy = ENERGY_PILLS.find((e) => e.value === todayLog.energyCheckIn) || null;
  const todayLabel = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date());

  return (
    <div
      className="min-h-dvh px-4 py-5 pb-safe flex flex-col items-center justify-start"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div className="w-full max-w-md space-y-3.5">
        {/* Widget Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CuteGhostIcon variant={activeEnergy?.ghost || 'daisy'} className="w-8 h-8" />
            <div>
              <h1 className="text-base font-semibold font-display leading-tight">Lumi Hoje</h1>
              <p className="text-xs capitalize" style={{ color: 'var(--text-secondary)' }}>
                {todayLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenFullApp}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 min-h-[40px] text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <span>App completo</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </header>

        {/* Energy Quick Switcher Widget Tile */}
        <section
          aria-label="Energia de hoje"
          className="rounded-3xl border p-4 space-y-2.5 shadow-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Energia agora
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--pink-text)' }}>
              {activeEnergy ? activeEnergy.label : 'Toque para escolher'}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {ENERGY_PILLS.map((pill) => {
              const selected = todayLog.energyCheckIn === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => void setEnergyCheckIn(pill.value)}
                  className="flex flex-col items-center justify-center gap-1 rounded-2xl border py-2 px-1 min-h-[56px] transition-colors"
                  style={{
                    backgroundColor: selected ? 'var(--bg-pink-soft)' : 'var(--bg-canvas)',
                    borderColor: selected ? 'var(--pink-accent)' : 'var(--border-hairline)',
                  }}
                >
                  <CuteGhostIcon variant={pill.ghost} className="w-6 h-6" />
                  <span className="text-[10px] font-medium truncate max-w-full">{pill.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Medium iOS Widget: Prioridades */}
        <section
          aria-label="Prioridades de hoje"
          className="rounded-3xl border p-4 space-y-2.5 shadow-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Prioridades de Hoje
            </h2>
            <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--accent-text)' }}>
              {priorities.filter((p) => p.status === 'completed').length}/{priorities.length || 0}
            </span>
          </div>

          {priorities.length === 0 ? (
            <button
              type="button"
              onClick={onOpenFullApp}
              className="w-full rounded-2xl border border-dashed px-3.5 py-3 text-xs text-left"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              Nenhuma prioridade marcada ainda. Toque para escolher no Lumi.
            </button>
          ) : (
            <div className="space-y-2">
              {priorities.map((task) => {
                const done = task.status === 'completed';
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => void completeTask(task.id)}
                    className="w-full flex items-center gap-3 rounded-2xl border px-3 py-2.5 min-h-[44px] text-left transition-colors"
                    style={{
                      backgroundColor: done ? 'var(--bg-subtle)' : 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <span
                      className="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: done ? 'var(--accent)' : 'transparent',
                        borderColor: done ? 'var(--accent)' : 'var(--border-hairline)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      {done && <Check className="w-3 h-3" aria-hidden="true" />}
                    </span>
                    <span
                      className={`text-sm font-medium truncate ${done ? 'line-through opacity-60' : ''}`}
                    >
                      {task.title}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 2x2 Small Widget Grid */}
        <div className="grid grid-cols-2 gap-3">
          {/* Water */}
          <div
            className="rounded-3xl border p-4 flex flex-col justify-between gap-3"
            style={{
              backgroundColor: 'var(--bg-blue-soft)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--accent-text)' }}>
                <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                Água
              </span>
              <span className="text-xs font-mono tabular-nums font-semibold">
                {waterCups}/{waterGoal}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void updateWaterIntake(waterCups + 1)}
              className="w-full rounded-xl py-2 min-h-[40px] text-xs font-medium inline-flex items-center justify-center gap-1"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              +1 copo
            </button>
          </div>

          {/* Meds */}
          <div
            className="rounded-3xl border p-4 flex flex-col justify-between gap-3"
            style={{
              backgroundColor: 'var(--bg-pink-soft)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--pink-text)' }}>
                <Pill className="w-3.5 h-3.5" aria-hidden="true" />
                Remédios
              </span>
              <span className="text-xs font-mono tabular-nums font-semibold">
                {medsTaken}/{scheduledMeds.length}
              </span>
            </div>
            {nextPendingMed ? (
              <button
                type="button"
                onClick={() => void toggleMedicationTakenToday(nextPendingMed.id)}
                className="w-full rounded-xl border px-2.5 py-2 min-h-[40px] text-xs font-medium truncate text-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {nextPendingMed.time} • {nextPendingMed.name}
              </button>
            ) : (
              <div
                className="w-full rounded-xl border px-2.5 py-2 min-h-[40px] text-xs font-medium flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                {scheduledMeds.length > 0 ? 'Tudo tomado ✓' : 'Sem doses hoje'}
              </div>
            )}
          </div>

          {/* Gym */}
          <button
            type="button"
            onClick={() =>
              void logGymDay({
                dateKey: todayKey,
                gymDone: !todayLog.gymDone,
                gymRestDay: false,
                gymType: todayLog.gymType || 'full',
                gymMinutes: todayLog.gymMinutes || 45,
                gymNote: todayLog.gymNote || '',
              })
            }
            className="rounded-3xl border p-4 flex flex-col justify-between gap-2 text-left min-h-[104px] transition-colors"
            style={{
              backgroundColor: todayLog.gymDone ? 'var(--bg-pink-soft)' : 'var(--bg-surface)',
              borderColor: todayLog.gymDone ? 'var(--pink-accent)' : 'var(--border-hairline)',
            }}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
                Academia
              </span>
              <span className="text-xs font-mono tabular-nums">
                {weeklyGymDone}/{weeklyGymGoal}
              </span>
            </div>
            <span className="text-xs font-medium" style={{ color: todayLog.gymDone ? 'var(--pink-text)' : 'var(--text-secondary)' }}>
              {todayLog.gymDone ? 'Treino feito hoje ✓' : 'Toque para marcar hoje'}
            </span>
          </button>

          {/* Brain Dump */}
          <button
            type="button"
            onClick={onOpenBrainDump}
            className="rounded-3xl border p-4 flex flex-col justify-between gap-2 text-left min-h-[104px] transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--accent-text)' }}>
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Brain Dump
              </span>
              <CuteGhostIcon variant="brain" className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Esvaziar a mente agora
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
