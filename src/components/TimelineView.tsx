import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Unlink } from 'lucide-react';
import { useCopilot } from '../lib/store';
import type { TaskItem } from '../types/app';
import { CuteGhostIcon } from './GhostIcons';

export const TimelineView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { profile, tasks, todayLog, updateTaskSchedule, showNudge } = useCopilot();
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [reorganizing, setReorganizing] = useState(false);
  const [coachBanner, setCoachBanner] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const startHour = profile.settings.workStartHour;
  const endHour = Math.max(startHour + 4, profile.settings.workEndHour);

  const hours = useMemo(() => {
    const arr: number[] = [];
    for (let h = startHour; h <= endHour; h++) {
      arr.push(h);
    }
    return arr;
  }, [startHour, endHour]);

  const currentHour = new Date().getHours();

  const pendingTasks = useMemo(() => tasks.filter((t) => t.status === 'pending'), [tasks]);
  const unscheduledTasks = useMemo(
    () => pendingTasks.filter((t) => t.scheduledHour < startHour || t.scheduledHour > endHour),
    [pendingTasks, startHour, endHour]
  );

  const handleDropOnHour = async (hour: number) => {
    if (!draggedTaskId) return;
    await updateTaskSchedule(draggedTaskId, hour);
    setDraggedTaskId(null);
  };

  const handleAiReorganize = async () => {
    if (pendingTasks.length === 0) return;
    setReorganizing(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/reorganize-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          energyLevel: todayLog.energyCheckIn || 'normal',
          currentHour,
          workEndHour: endHour,
          tasks: pendingTasks.map((t) => ({
            id: t.id,
            title: t.title,
            estimatedMinutes: t.estimatedMinutes,
            isPriority: t.isPriority,
            isOptional: t.isOptional,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao reorganizar agenda');

      if (Array.isArray(data.schedule)) {
        for (const entry of data.schedule as Array<{
          taskId: string;
          scheduledHour: number;
          isOptional?: boolean;
        }>) {
          await updateTaskSchedule(entry.taskId, entry.scheduledHour, entry.isOptional);
        }
      }
      if (data.coachMessage) {
        setCoachBanner(
          data.suggestedBreakNote
            ? `${data.coachMessage} · Pausa sugerida: ${data.suggestedBreakNote}`
            : data.coachMessage
        );
        showNudge('Agenda reorganizada respeitando sua energia.');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erro ao reorganizar com IA.');
    } finally {
      setReorganizing(false);
    }
  };

  const renderTaskBlock = (task: TaskItem) => {
    const durationPx = Math.max(52, Math.min(140, Math.round(task.estimatedMinutes * 1.4)));
    return (
      <div
        key={task.id}
        draggable
        onDragStart={() => setDraggedTaskId(task.id)}
        onDragEnd={() => setDraggedTaskId(null)}
        style={{
          minHeight: `${durationPx}px`,
          backgroundColor: task.isPriority ? 'var(--accent-soft)' : 'var(--bg-subtle)',
          borderColor: 'var(--border-hairline)',
        }}
        className="rounded-xl border px-4 py-3 flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-3 min-w-0">
          <GripVertical className="w-4 h-4 shrink-0 opacity-50" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-medium truncate">{task.title}</div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              {task.estimatedMinutes} min · {task.isPriority ? 'Prioridade' : task.isOptional ? 'Opcional' : 'Ação'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() =>
              void updateTaskSchedule(
                task.id,
                task.scheduledHour > startHour ? task.scheduledHour - 1 : startHour
              )
            }
            className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Mover 1 hora para cima"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              void updateTaskSchedule(
                task.id,
                task.scheduledHour < endHour ? task.scheduledHour + 1 : endHour
              )
            }
            className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Mover 1 hora para baixo"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void updateTaskSchedule(task.id, -1)}
            className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Remover da linha do tempo"
          >
            <Unlink className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className={embedded ? 'space-y-6' : 'mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-10 space-y-6 pb-28 md:pb-12'}>
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {!embedded ? (
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold font-display">Linha do Tempo</h1>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Arraste ou mova blocos para enxergar o tempo do dia sem sobrecarga.
            </p>
          </div>
        ) : (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Arraste ou mova blocos para enxergar o tempo do dia sem sobrecarga.
          </p>
        )}
        <button
          type="button"
          disabled={reorganizing || pendingTasks.length === 0}
          onClick={() => void handleAiReorganize()}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 min-h-[44px] text-sm font-medium disabled:opacity-50 whitespace-nowrap shrink-0"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
        >
          <CuteGhostIcon variant="sparkle" className="w-5 h-5" />
          {reorganizing ? 'Reorganizando...' : 'Reorganizar agenda (IA)'}
        </button>
      </header>

      {coachBanner && (
        <div
          className="rounded-2xl border p-4 text-sm"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {coachBanner}
        </div>
      )}

      {aiError && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {aiError}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hourly Timeline */}
        <section
          aria-label="Blocos horários do dia"
          className="lg:col-span-8 rounded-2xl border divide-y"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {hours.map((hour) => {
            const hourTasks = pendingTasks.filter((t) => t.scheduledHour === hour);
            const isNowHour = hour === currentHour;
            return (
              <div
                key={hour}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleDropOnHour(hour)}
                className="flex gap-4 p-4 transition-colors"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: isNowHour ? 'var(--bg-subtle)' : 'transparent',
                }}
              >
                <div className="w-16 shrink-0 pt-1">
                  <span className="text-sm font-mono tabular-nums font-medium">
                    {String(hour).padStart(2, '0')}:00
                  </span>
                  {isNowHour && (
                    <div className="text-[11px] font-medium" style={{ color: 'var(--accent-text)' }}>
                      Agora
                    </div>
                  )}
                </div>
                <div className="flex-1 min-h-[48px] space-y-2">
                  {hourTasks.length > 0 ? (
                    hourTasks.map((t) => renderTaskBlock(t))
                  ) : (
                    <div
                      className="h-12 rounded-xl border border-dashed flex items-center px-4 text-xs"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Espaço livre · solte aqui para agendar
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* Unscheduled Parking Lot */}
        <aside
          aria-label="Ações sem horário definido"
          className="lg:col-span-4 rounded-2xl border p-5 space-y-4 h-fit"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div>
            <h2 className="text-base font-semibold font-display">Sem horário ainda</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Arraste ou encaixe apenas o que couber com leveza.
            </p>
          </div>
          {unscheduledTasks.length === 0 ? (
            <p className="text-sm py-3" style={{ color: 'var(--text-secondary)' }}>
              Todas as ações ativas já têm um lugar tranquilo no dia.
            </p>
          ) : (
            <div className="space-y-2.5">
              {unscheduledTasks.map((t) => (
                <div
                  key={t.id}
                  draggable
                  onDragStart={() => setDraggedTaskId(t.id)}
                  onDragEnd={() => setDraggedTaskId(null)}
                  className="rounded-xl border p-3.5 space-y-2 cursor-grab"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="text-sm font-medium">{t.title}</div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {t.estimatedMinutes} min
                    </span>
                    <button
                      type="button"
                      onClick={() => void updateTaskSchedule(t.id, Math.max(startHour, currentHour))}
                      className="text-xs underline underline-offset-4 min-h-[34px]"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      Encaixar agora
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
