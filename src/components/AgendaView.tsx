import React, { useState } from 'react';
import { CalendarDays, Clock } from 'lucide-react';
import { CuteGhostIcon } from './GhostIcons';
import { MonthlyCalendarView } from './MonthlyCalendarView';
import { TimelineView } from './TimelineView';

export const AgendaView: React.FC = () => {
  const [mode, setMode] = useState<'month' | 'day'>('month');

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-8 py-6 sm:py-10 space-y-6 pb-28 md:pb-12">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold font-display inline-flex items-center gap-2.5">
            <CuteGhostIcon variant="calendar" className="w-8 h-8 shrink-0" />
            {mode === 'month' ? 'Calendário Mensal' : 'Linha do Tempo'}
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {mode === 'month'
              ? 'Visão do mês com opção de sincronização com seu Google Calendar.'
              : 'Blocos visuais do dia para enxergar o tempo sem sobrecarga.'}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl border shrink-0"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('month')}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 min-h-[40px] text-sm font-medium transition-colors whitespace-nowrap"
            style={{
              backgroundColor: mode === 'month' ? 'var(--bg-surface)' : 'transparent',
            }}
          >
            <CalendarDays className="w-4 h-4" aria-hidden="true" />
            Mensal
          </button>
          <button
            type="button"
            onClick={() => setMode('day')}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 min-h-[40px] text-sm font-medium transition-colors whitespace-nowrap"
            style={{
              backgroundColor: mode === 'day' ? 'var(--bg-surface)' : 'transparent',
            }}
          >
            <Clock className="w-4 h-4" aria-hidden="true" />
            Linha do tempo
          </button>
        </div>
      </header>

      {mode === 'month' ? <MonthlyCalendarView /> : <TimelineView embedded />}
    </div>
  );
};
