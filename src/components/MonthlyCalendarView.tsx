import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  connectGoogleCalendar,
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  fetchGoogleCalendarMonthEvents,
  getCalendarAccessToken,
  type GoogleCalendarEventItem,
} from '../lib/googleCalendar';
import { getTodayDateKey, useCopilot } from '../lib/store';
import type { TaskItem } from '../types/app';
import { GoogleSignInButton } from './GoogleSignInButton';

const WEEKDAY_HEADERS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function toDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatMonthTitle(year: number, monthIndex: number): string {
  const date = new Date(year, monthIndex, 1);
  const label = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

type PendingConfirmation =
  | { type: 'create'; task: TaskItem }
  | { type: 'delete'; event: GoogleCalendarEventItem };

export const MonthlyCalendarView: React.FC = () => {
  const { profile, tasks, addTask, completeTask, showNudge } = useCopilot();
  const todayKey = getTodayDateKey();

  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  // Google Calendar sync state
  const [hasCalendarAuth, setHasCalendarAuth] = useState(() => Boolean(getCalendarAccessToken()));
  const [googleEvents, setGoogleEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  // Quick add task on selected date
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskHour, setNewTaskHour] = useState('9');

  // Explicit confirmation modal for any Google Calendar write/delete
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);
  const [syncingAction, setSyncingAction] = useState(false);

  const loadGoogleEvents = useCallback(async (): Promise<boolean> => {
    if (!getCalendarAccessToken()) {
      setHasCalendarAuth(false);
      return false;
    }
    setLoadingEvents(true);
    setCalendarError(null);
    try {
      const items = await fetchGoogleCalendarMonthEvents(viewYear, viewMonth);
      setGoogleEvents(items);
      setHasCalendarAuth(true);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'TOKEN_MISSING' || msg === 'TOKEN_EXPIRED') {
        setHasCalendarAuth(false);
        setGoogleEvents([]);
        if (msg === 'TOKEN_EXPIRED') {
          setCalendarError('Sua autorização do Google Calendar expirou. Toque em "Sincronizar Google Calendar" para reconectar.');
        }
      } else {
        setHasCalendarAuth(Boolean(getCalendarAccessToken()));
        setCalendarError(msg || 'Não foi possível carregar eventos do Google Calendar.');
      }
      return false;
    } finally {
      setLoadingEvents(false);
    }
  }, [viewYear, viewMonth]);

  useEffect(() => {
    if (getCalendarAccessToken()) {
      void loadGoogleEvents();
    }
  }, [loadGoogleEvents]);

  const handleConnectGoogleCalendar = async () => {
    setCalendarError(null);
    setLoadingEvents(true);
    try {
      await connectGoogleCalendar();
      setHasCalendarAuth(true);
      const ok = await loadGoogleEvents();
      if (ok) {
        showNudge('Google Calendar conectado. Seus compromissos do mês estão visíveis.');
      }
    } catch (err) {
      setHasCalendarAuth(false);
      setCalendarError(
        err instanceof Error ? err.message : 'Não foi possível conectar ao Google Calendar.'
      );
    } finally {
      setLoadingEvents(false);
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDateKey(todayKey);
  };

  // Build calendar cells (leading empty slots + days of month)
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateKey: string | null; weekday: number }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, dateKey: null, weekday: i });
    }
    for (let d = 1; d <= totalDays; d++) {
      const dateKey = toDateKey(viewYear, viewMonth, d);
      const weekday = new Date(viewYear, viewMonth, d).getDay();
      cells.push({ day: d, dateKey, weekday });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const selectedDayTasks = useMemo(
    () => tasks.filter((t) => t.status === 'pending' && (t.dueDate || todayKey) === selectedDateKey),
    [tasks, selectedDateKey, todayKey]
  );

  const selectedDayGoogleEvents = useMemo(
    () => googleEvents.filter((e) => e.dateKey === selectedDateKey),
    [googleEvents, selectedDateKey]
  );

  const selectedDayIsShift = useMemo(() => {
    const [y, m, d] = selectedDateKey.split('-').map((n) => parseInt(n, 10));
    if (!y || !m || !d) return false;
    const wd = new Date(y, m - 1, d).getDay();
    return profile.settings.shiftDays.includes(wd);
  }, [selectedDateKey, profile.settings.shiftDays]);

  const handleAddTaskForDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await addTask({
      title: newTaskTitle,
      dueDate: selectedDateKey,
      scheduledHour: Math.max(0, Math.min(23, parseInt(newTaskHour, 10) || 9)),
      estimatedMinutes: 25,
    });
    setNewTaskTitle('');
    showNudge('Ação adicionada no calendário.');
  };

  const executeConfirmedSyncAction = async () => {
    if (!pendingConfirmation) return;
    setSyncingAction(true);
    setCalendarError(null);
    try {
      if (pendingConfirmation.type === 'create') {
        const { task } = pendingConfirmation;
        const created = await createGoogleCalendarEvent({
          summary: task.title,
          dateKey: task.dueDate || selectedDateKey,
          startHour: task.scheduledHour >= 0 ? task.scheduledHour : 9,
          durationMinutes: task.estimatedMinutes,
        });
        setGoogleEvents((prev) => [...prev, created]);
        showNudge(`"${task.title}" enviado para o Google Calendar.`);
      } else {
        const { event } = pendingConfirmation;
        await deleteGoogleCalendarEvent(event.id);
        setGoogleEvents((prev) => prev.filter((e) => e.id !== event.id));
        showNudge(`Evento "${event.summary}" removido do Google Calendar.`);
      }
      setPendingConfirmation(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'TOKEN_MISSING' || msg === 'TOKEN_EXPIRED') {
        setHasCalendarAuth(false);
        setCalendarError('Sua sessão do Google Calendar expirou. Conecte novamente para sincronizar.');
      } else {
        setCalendarError(msg || 'Falha ao sincronizar com o Google Calendar.');
      }
      setPendingConfirmation(null);
    } finally {
      setSyncingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Month Controls + Google Calendar Connection */}
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-2 rounded-xl border hover:bg-black/5 dark:hover:bg-white/5 min-h-[44px] min-w-[44px] flex items-center justify-center"
            style={{ borderColor: 'var(--border-hairline)' }}
            aria-label="Mês anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="text-lg sm:text-xl font-semibold font-display min-w-[170px] text-center">
            {formatMonthTitle(viewYear, viewMonth)}
          </h2>
          <button
            type="button"
            onClick={handleNextMonth}
            className="p-2 rounded-xl border hover:bg-black/5 dark:hover:bg-white/5 min-h-[44px] min-w-[44px] flex items-center justify-center"
            style={{ borderColor: 'var(--border-hairline)' }}
            aria-label="Próximo mês"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleJumpToday}
            className="ml-1 rounded-xl border px-3.5 py-2 min-h-[44px] text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            Hoje
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!hasCalendarAuth ? (
            <GoogleSignInButton
              onClick={() => void handleConnectGoogleCalendar()}
              disabled={loadingEvents}
              label={loadingEvents ? 'Conectando...' : 'Sincronizar Google Calendar'}
            />
          ) : (
            <button
              type="button"
              disabled={loadingEvents}
              onClick={() => void loadGoogleEvents()}
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 min-h-[44px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent-text)',
              }}
            >
              <RefreshCw className={`w-4 h-4 ${loadingEvents ? 'animate-spin' : ''}`} aria-hidden="true" />
              {loadingEvents ? 'Atualizando...' : 'Atualizar Google Calendar'}
            </button>
          )}
        </div>
      </div>

      {calendarError && (
        <div
          className="rounded-xl border px-4 py-3 text-sm text-red-700 dark:text-red-300"
          style={{
            backgroundColor: 'color-mix(in srgb, #ef4444 10%, var(--bg-surface))',
            borderColor: 'color-mix(in srgb, #ef4444 35%, var(--border-hairline))',
          }}
          role="alert"
        >
          {calendarError}
        </div>
      )}

      {/* Responsive Split: Monthly Grid + Day Focus Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <section
          aria-label="Grade do calendário mensal"
          className="lg:col-span-8 rounded-2xl border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div
            className="grid grid-cols-7 border-b text-center text-xs font-medium py-2.5"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            {WEEKDAY_HEADERS.map((wd) => (
              <div key={wd}>{wd}</div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="min-h-[82px] sm:min-h-[100px] border-b border-r opacity-30"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  />
                );
              }

              const dayTasks = tasks.filter(
                (t) => t.status === 'pending' && (t.dueDate || todayKey) === cell.dateKey
              );
              const dayEvents = googleEvents.filter((e) => e.dateKey === cell.dateKey);
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDateKey;
              const isShift = profile.settings.shiftDays.includes(cell.weekday);
              const totalItems = dayTasks.length + dayEvents.length;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(cell.dateKey!)}
                  aria-pressed={isSelected}
                  className="min-h-[82px] sm:min-h-[100px] p-1.5 sm:p-2 border-b border-r text-left flex flex-col gap-1 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-xs sm:text-sm font-mono tabular-nums font-medium ${
                        isToday ? 'underline underline-offset-4 decoration-2' : ''
                      }`}
                      style={{
                        color: isToday || isSelected ? 'var(--accent-text)' : 'var(--text-primary)',
                      }}
                    >
                      {cell.day}
                    </span>
                    {isShift && (
                      <span
                        className="text-[10px] font-medium truncate"
                        style={{ color: 'var(--pink-text)' }}
                      >
                        Plantão
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 overflow-hidden">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className="text-[11px] leading-tight truncate font-medium"
                        style={{ color: 'var(--accent-text)' }}
                      >
                        {ev.isAllDay ? ev.summary : `${ev.startTimeLabel} ${ev.summary}`}
                      </div>
                    ))}
                    {dayTasks.slice(0, Math.max(0, 2 - dayEvents.slice(0, 2).length)).map((t) => (
                      <div
                        key={t.id}
                        className="text-[11px] leading-tight truncate"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        · {t.title}
                      </div>
                    ))}
                    {totalItems > 2 && (
                      <div className="text-[10px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        +{totalItems - 2}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Details & Google Sync Actions */}
        <aside
          aria-label="Detalhes do dia selecionado"
          className="lg:col-span-4 rounded-2xl border p-5 space-y-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div>
            <div className="text-xs font-medium" style={{ color: 'var(--accent-text)' }}>
              {selectedDayIsShift ? 'Dia habitual de plantão' : 'Dia selecionado'}
            </div>
            <h3 className="text-lg font-semibold font-display">
              {new Intl.DateTimeFormat('pt-BR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              }).format(new Date(`${selectedDateKey}T12:00:00`))}
            </h3>
          </div>

          {/* Quick add task on selected day */}
          <form onSubmit={(e) => void handleAddTaskForDay(e)} className="space-y-2.5">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Adicionar ação neste dia..."
              maxLength={200}
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={23}
                value={newTaskHour}
                onChange={(e) => setNewTaskHour(e.target.value)}
                aria-label="Hora prevista"
                className="w-20 rounded-xl border px-3 py-2 text-sm font-mono tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>h</span>
              <button
                type="submit"
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-4 py-2 min-h-[40px] text-xs font-medium"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Adicionar
              </button>
            </div>
          </form>

          {/* Google Calendar Events for Day */}
          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Google Calendar ({selectedDayGoogleEvents.length})
            </h4>
            {!hasCalendarAuth ? (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Conecte sua conta Google acima para visualizar seus eventos e enviar ações para o Google Calendar com sua confirmação.
              </p>
            ) : selectedDayGoogleEvents.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Nenhum evento do Google Calendar neste dia.
              </p>
            ) : (
              <ul className="space-y-2">
                {selectedDayGoogleEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="rounded-xl border p-3 flex items-start justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-mono tabular-nums" style={{ color: 'var(--accent-text)' }}>
                        {ev.startTimeLabel}
                      </div>
                      <div className="text-sm font-medium break-words">{ev.summary}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {ev.htmlLink && (
                        <a
                          href={ev.htmlLink}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[36px] min-w-[36px] flex items-center justify-center"
                          aria-label={`Abrir ${ev.summary} no Google Calendar`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setPendingConfirmation({ type: 'delete', event: ev })}
                        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[36px] min-w-[36px] flex items-center justify-center"
                        aria-label={`Remover ${ev.summary} do Google Calendar`}
                      >
                        <Trash2 className="w-3.5 h-3.5 opacity-70" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Local Planner Tasks for Day */}
          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Ações do Planner ({selectedDayTasks.length})
            </h4>
            {selectedDayTasks.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Nenhuma ação planejada para este dia.
              </p>
            ) : (
              <ul className="space-y-2">
                {selectedDayTasks.map((task) => (
                  <li
                    key={task.id}
                    className="rounded-xl border p-3 space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium">{task.title}</span>
                      <button
                        type="button"
                        onClick={() => void completeTask(task.id, 0)}
                        className="p-1.5 rounded-lg border min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                        aria-label={`Concluir ${task.title}`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      <span className="tabular-nums">
                        {task.scheduledHour >= 0 ? `${String(task.scheduledHour).padStart(2, '0')}:00 · ` : ''}
                        {task.estimatedMinutes} min
                      </span>
                      {hasCalendarAuth && (
                        <button
                          type="button"
                          onClick={() => setPendingConfirmation({ type: 'create', task })}
                          className="inline-flex items-center gap-1 underline underline-offset-4 min-h-[32px]"
                          style={{ color: 'var(--accent-text)' }}
                        >
                          <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                          Enviar ao Google
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Explicit Confirmation Modal Before Any Google Calendar Mutation */}
      {pendingConfirmation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gcal-confirm-title"
        >
          <div
            className="w-full max-w-md rounded-3xl border p-6 space-y-5 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <h3 id="gcal-confirm-title" className="text-lg font-semibold font-display">
              {pendingConfirmation.type === 'create'
                ? 'Criar evento no Google Calendar?'
                : 'Remover evento do Google Calendar?'}
            </h3>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {pendingConfirmation.type === 'create' ? (
                <>
                  Isso criará o evento <strong>"{pendingConfirmation.task.title}"</strong> em{' '}
                  <strong>{pendingConfirmation.task.dueDate || selectedDateKey}</strong> às{' '}
                  <strong>
                    {String(
                      pendingConfirmation.task.scheduledHour >= 0
                        ? pendingConfirmation.task.scheduledHour
                        : 9
                    ).padStart(2, '0')}
                    :00
                  </strong>{' '}
                  ({pendingConfirmation.task.estimatedMinutes} min) no seu Google Calendar principal.
                </>
              ) : (
                <>
                  Isso removerá permanentemente o evento{' '}
                  <strong>"{pendingConfirmation.event.summary}"</strong> ({pendingConfirmation.event.dateKey}) do seu Google Calendar.
                </>
              )}
            </p>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={syncingAction}
                onClick={() => setPendingConfirmation(null)}
                className="rounded-xl border px-4 py-2.5 min-h-[44px] text-sm font-medium"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={syncingAction}
                onClick={() => void executeConfirmedSyncAction()}
                className="rounded-xl px-5 py-2.5 min-h-[44px] text-sm font-medium disabled:opacity-50"
                style={{
                  backgroundColor:
                    pendingConfirmation.type === 'delete' ? '#b91c1c' : 'var(--accent)',
                  color:
                    pendingConfirmation.type === 'delete' ? '#ffffff' : 'var(--accent-fg)',
                }}
              >
                {syncingAction
                  ? 'Sincronizando...'
                  : pendingConfirmation.type === 'create'
                    ? 'Confirmar envio'
                    : 'Confirmar remoção'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
