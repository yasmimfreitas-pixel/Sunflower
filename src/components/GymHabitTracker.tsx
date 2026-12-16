import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Coffee, Dumbbell, Sparkles } from 'lucide-react';
import { getTodayDateKey, useCopilot } from '../lib/store';
import { BLUEPRINT_LIMITS, type DailyLog, type GymWorkoutType } from '../types/app';
import { CuteGhostIcon } from './GhostIcons';

const WORKOUT_TYPES: Array<{ value: Exclude<GymWorkoutType, ''>; label: string }> = [
  { value: 'upper', label: 'Superior' },
  { value: 'lower', label: 'Inferior' },
  { value: 'full', label: 'Corpo todo' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'mobility', label: 'Alongamento' },
  { value: 'other', label: 'Outro' },
];

const QUICK_MINUTES = [20, 30, 45, 60, 75];
const WEEKDAY_HEADERS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDate(dateKey: string): string {
  const dt = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateKey;
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(dt);
}

function getWorkoutTypeLabel(type?: GymWorkoutType): string {
  const found = WORKOUT_TYPES.find((t) => t.value === type);
  return found ? found.label : '';
}

function getNonPunitiveGymCue(weekCount: number, weekGoal: number, doneToday: boolean, restToday: boolean): string {
  if (doneToday) return 'Corpo em movimento hoje — orgulho do seu ritmo!';
  if (restToday) return 'Dia de descanso respeitado — recuperar faz parte do treino.';
  if (weekCount >= weekGoal) return 'Meta da semana já alcançada! Qualquer extra é bônus.';
  if (weekCount > 0) return 'Cada ida conta, sem cobrança por dias seguidos.';
  return 'Quando fizer sentido hoje, um treino curto já vale muito.';
}

export const GymHabitTracker: React.FC = () => {
  const { profile, historyLogs, logGymDay, updateGymWeeklyGoal } = useCopilot();
  const todayKey = getTodayDateKey();
  const weeklyGoal = Math.max(
    BLUEPRINT_LIMITS.GYM_WEEKLY_GOAL_MIN,
    Math.min(BLUEPRINT_LIMITS.GYM_WEEKLY_GOAL_MAX, profile.settings.gymWeeklyGoal || 3)
  );

  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [editingGoal, setEditingGoal] = useState(false);

  const logsByDate = useMemo(() => {
    const map = new Map<string, DailyLog>();
    for (const log of historyLogs) {
      map.set(log.dateKey, log);
    }
    return map;
  }, [historyLogs]);

  const selectedLog = logsByDate.get(selectedDateKey);
  const selectedDone = Boolean(selectedLog?.gymDone);
  const selectedRest = Boolean(selectedLog?.gymRestDay);

  const [workoutType, setWorkoutType] = useState<GymWorkoutType>(selectedLog?.gymType || 'full');
  const [minutes, setMinutes] = useState<number>(selectedLog?.gymMinutes || 45);
  const [note, setNote] = useState<string>(selectedLog?.gymNote || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWorkoutType(selectedLog?.gymType || 'full');
    setMinutes(selectedLog?.gymMinutes || 45);
    setNote(selectedLog?.gymNote || '');
  }, [selectedDateKey, selectedLog?.gymType, selectedLog?.gymMinutes, selectedLog?.gymNote]);

  // Build 4-week calendar matrix aligned Monday -> Sunday ending on current week's Sunday
  const calendarCells = useMemo(() => {
    const today = new Date(`${todayKey}T00:00:00`);
    const dayOfWeek = today.getDay(); // 0=Sun..6=Sat
    const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const currentWeekMonday = new Date(today);
    currentWeekMonday.setDate(today.getDate() - mondayOffset);

    const gridStart = new Date(currentWeekMonday);
    gridStart.setDate(currentWeekMonday.getDate() - 21); // 4 weeks total (28 cells)

    return Array.from({ length: 28 }, (_, idx) => {
      const cellDate = new Date(gridStart);
      cellDate.setDate(gridStart.getDate() + idx);
      const key = toDateKey(cellDate);
      const log = logsByDate.get(key);
      return {
        dateKey: key,
        dayNumber: cellDate.getDate(),
        isToday: key === todayKey,
        isFuture: key > todayKey,
        isCurrentWeek: idx >= 21,
        gymDone: Boolean(log?.gymDone),
        gymRestDay: Boolean(log?.gymRestDay),
        gymType: (log?.gymType || '') as GymWorkoutType,
        gymMinutes: log?.gymMinutes || 0,
      };
    });
  }, [todayKey, logsByDate]);

  const weeklyWorkouts = useMemo(
    () => calendarCells.filter((c) => c.isCurrentWeek && !c.isFuture && c.gymDone).length,
    [calendarCells]
  );

  const rolling28Workouts = useMemo(() => {
    let count = 0;
    const today = new Date(`${todayKey}T00:00:00`);
    for (let i = 0; i < 28; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const log = logsByDate.get(toDateKey(d));
      if (log?.gymDone) count++;
    }
    return count;
  }, [todayKey, logsByDate]);

  const rolling28RestDays = useMemo(() => {
    let count = 0;
    const today = new Date(`${todayKey}T00:00:00`);
    for (let i = 0; i < 28; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const log = logsByDate.get(toDateKey(d));
      if (log?.gymRestDay) count++;
    }
    return count;
  }, [todayKey, logsByDate]);

  const weekPct = Math.min(100, Math.round((weeklyWorkouts / weeklyGoal) * 100));
  const todayLog = logsByDate.get(todayKey);

  const handleMarkWorkout = async () => {
    setSaving(true);
    try {
      await logGymDay({
        dateKey: selectedDateKey,
        gymDone: true,
        gymType: workoutType || 'full',
        gymMinutes: minutes,
        gymNote: note,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkRestDay = async () => {
    setSaving(true);
    try {
      await logGymDay({
        dateKey: selectedDateKey,
        gymRestDay: true,
        gymType: '',
        gymMinutes: 0,
        gymNote: note,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearDay = async () => {
    setSaving(true);
    try {
      await logGymDay({
        dateKey: selectedDateKey,
        gymDone: false,
        gymRestDay: false,
        gymType: '',
        gymMinutes: 0,
        gymNote: '',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby="gym-tracker-heading"
      className="rounded-3xl border p-6 sm:p-7 space-y-6"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Header + Weekly Progress */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <CuteGhostIcon variant="gym" className="w-10 h-10 shrink-0" />
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 id="gym-tracker-heading" className="text-lg sm:text-xl font-semibold font-display">
                Habit Tracker · Academia
              </h3>
              <span
                className="text-xs font-medium px-2 py-0.5 rounded-lg border tabular-nums"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: weeklyWorkouts >= weeklyGoal ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  color: weeklyWorkouts >= weeklyGoal ? 'var(--accent-text)' : 'var(--text-secondary)',
                }}
              >
                {weeklyWorkouts}/{weeklyGoal} na semana
              </span>
            </div>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {getNonPunitiveGymCue(
                weeklyWorkouts,
                weeklyGoal,
                Boolean(todayLog?.gymDone),
                Boolean(todayLog?.gymRestDay)
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditingGoal((v) => !v)}
            className="text-xs rounded-xl border px-3 py-2 min-h-[38px] hover:bg-black/5 dark:hover:bg-white/5 tabular-nums"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            Meta: {weeklyGoal}x / semana
          </button>
        </div>
      </div>

      {/* Weekly goal picker + gentle bar */}
      <div className="space-y-2.5">
        {editingGoal && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <span style={{ color: 'var(--text-secondary)' }}>Quantos treinos por semana combinam com você agora?</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    void updateGymWeeklyGoal(g);
                    setEditingGoal(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border text-xs font-medium tabular-nums min-w-[36px]"
                  style={{
                    borderColor: weeklyGoal === g ? 'var(--accent)' : 'var(--border-hairline)',
                    backgroundColor: weeklyGoal === g ? 'var(--accent)' : 'var(--bg-surface)',
                    color: weeklyGoal === g ? 'var(--accent-fg)' : 'var(--text-primary)',
                  }}
                >
                  {g}x
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          className="h-2 w-full rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
          role="progressbar"
          aria-valuenow={weekPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progresso semanal de treinos"
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${weekPct}%`,
              background: 'linear-gradient(90deg, var(--pink-soft), var(--accent))',
            }}
          />
        </div>
      </div>

      {/* Two-column layout: Check-in / Day Editor + 4-week Visual Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Day Check-in & Details */}
        <div
          className="lg:col-span-6 rounded-2xl border p-4 sm:p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-2 text-sm font-medium">
              <Calendar className="w-4 h-4" style={{ color: 'var(--accent-text)' }} aria-hidden="true" />
              <span>
                {selectedDateKey === todayKey
                  ? 'Check-in de hoje'
                  : `Registro de ${formatShortDate(selectedDateKey)}`}
              </span>
            </div>
            {selectedDateKey !== todayKey && (
              <button
                type="button"
                onClick={() => setSelectedDateKey(todayKey)}
                className="text-xs underline underline-offset-4"
                style={{ color: 'var(--accent-text)' }}
              >
                Voltar para hoje
              </button>
            )}
          </div>

          {/* Primary non-punitive action buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleMarkWorkout()}
              aria-pressed={selectedDone}
              className="rounded-xl border px-4 py-3 min-h-[46px] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              style={{
                borderColor: selectedDone ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: selectedDone ? 'var(--accent)' : 'var(--bg-surface)',
                color: selectedDone ? 'var(--accent-fg)' : 'var(--text-primary)',
              }}
            >
              {selectedDone ? (
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Dumbbell className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {selectedDone
                  ? 'Treino marcado ✓'
                  : selectedLog?.gymXpAwarded
                  ? 'Marcar treino'
                  : 'Treinei (+20 XP)'}
              </span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleMarkRestDay()}
              aria-pressed={selectedRest}
              className="rounded-xl border px-4 py-3 min-h-[46px] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              style={{
                borderColor: selectedRest ? '#E69BB4' : 'var(--border-hairline)',
                backgroundColor: selectedRest ? 'var(--pink-soft)' : 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            >
              <Coffee className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{selectedRest ? 'Dia de descanso ✓' : 'Dia de descanso'}</span>
            </button>
          </div>

          {/* Workout details (Type, Duration, Gentle Note) */}
          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Foco do treino
              </span>
              <div className="flex flex-wrap gap-1.5">
                {WORKOUT_TYPES.map((t) => {
                  const active = workoutType === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setWorkoutType(t.value)}
                      className="rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Duração (opcional)
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {QUICK_MINUTES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMinutes(m)}
                      className="rounded-lg border px-2 py-1 text-xs tabular-nums"
                      style={{
                        borderColor: minutes === m ? 'var(--accent)' : 'var(--border-hairline)',
                        backgroundColor: minutes === m ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        color: minutes === m ? 'var(--accent-text)' : 'var(--text-secondary)',
                      }}
                    >
                      {m}m
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0}
                    max={BLUEPRINT_LIMITS.GYM_MINUTES_MAX}
                    value={minutes}
                    onChange={(e) =>
                      setMinutes(
                        Math.max(
                          0,
                          Math.min(BLUEPRINT_LIMITS.GYM_MINUTES_MAX, Math.round(Number(e.target.value) || 0))
                        )
                      )
                    }
                    aria-label="Minutos de treino"
                    className="w-16 rounded-lg border px-2 py-1 text-xs font-mono tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Nota gentil (opcional)
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.GYM_NOTE_MAX}
                  placeholder="Ex.: Treino leve de pernas"
                  className="w-full rounded-lg border px-3 py-1.5 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
            </div>

            {(selectedDone || selectedRest) && (
              <div className="flex items-center justify-between gap-2 pt-1">
                {selectedDone && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleMarkWorkout()}
                    className="text-xs font-medium underline underline-offset-4"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    Atualizar detalhes do treino
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleClearDay()}
                  className="text-xs ml-auto hover:underline"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Desmarcar dia
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: 28-Day Visual Habit Tracker Grid */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">Últimas 4 semanas</span>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Toque em qualquer dia para registrar
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {WEEKDAY_HEADERS.map((h) => (
                <span
                  key={h}
                  className="text-[11px] font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {h}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label="Calendário de treinos das últimas 4 semanas">
              {calendarCells.map((cell) => {
                const isSelected = cell.dateKey === selectedDateKey;
                const statusLabel = cell.gymDone
                  ? `Treino (${getWorkoutTypeLabel(cell.gymType) || 'academia'})`
                  : cell.gymRestDay
                  ? 'Dia de descanso'
                  : 'Sem registro';

                let bg = 'var(--bg-canvas)';
                let border = 'var(--border-hairline)';
                let text = 'var(--text-secondary)';

                if (cell.gymDone) {
                  bg = 'var(--accent)';
                  border = 'var(--accent)';
                  text = 'var(--accent-fg)';
                } else if (cell.gymRestDay) {
                  bg = 'var(--pink-soft)';
                  border = '#E69BB4';
                  text = 'var(--text-primary)';
                } else if (cell.isToday) {
                  bg = 'var(--bg-blue-soft)';
                  border = 'var(--accent)';
                  text = 'var(--text-primary)';
                }

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    aria-label={`${formatShortDate(cell.dateKey)} — ${statusLabel}`}
                    aria-pressed={isSelected}
                    className="relative h-11 rounded-xl border flex flex-col items-center justify-center transition-transform active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: bg,
                      borderColor: isSelected ? 'var(--text-primary)' : border,
                      color: text,
                      boxShadow: isSelected ? '0 0 0 1.5px var(--text-primary)' : 'none',
                    }}
                  >
                    <span className="text-xs font-medium tabular-nums leading-none">
                      {cell.dayNumber}
                    </span>
                    <span className="mt-0.5 h-3 flex items-center justify-center">
                      {cell.gymDone ? (
                        <Check className="w-3 h-3" aria-hidden="true" />
                      ) : cell.gymRestDay ? (
                        <Coffee className="w-2.5 h-2.5 opacity-80" aria-hidden="true" />
                      ) : cell.isToday ? (
                        <Sparkles className="w-2.5 h-2.5 opacity-75" aria-hidden="true" />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend & Gentle Non-Punitive Counters */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex flex-wrap items-center gap-3" style={{ color: 'var(--text-secondary)' }}>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: 'var(--accent)' }} aria-hidden="true" />
                Treino
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm border inline-block" style={{ backgroundColor: 'var(--pink-soft)', borderColor: '#E69BB4' }} aria-hidden="true" />
                Descanso
              </span>
            </div>

            <div className="flex items-center gap-3 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              <span>
                <strong style={{ color: 'var(--text-primary)' }}>{rolling28Workouts}</strong> treinos em 28 dias
              </span>
              {rolling28RestDays > 0 && (
                <span>
                  <strong style={{ color: 'var(--text-primary)' }}>{rolling28RestDays}</strong> descansos
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
