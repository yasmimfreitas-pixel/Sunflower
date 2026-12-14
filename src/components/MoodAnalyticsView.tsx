import React, { useEffect, useMemo, useState } from 'react';
import { useCopilot } from '../lib/store';
import type { MoodMetricsMap } from '../types/app';
import { CuteGhostIcon } from './GhostIcons';

const METRIC_FIELDS: Array<{ key: keyof MoodMetricsMap; label: string; lowLabel: string; highLabel: string }> = [
  { key: 'energy', label: 'Energia', lowLabel: 'Exausta', highLabel: 'Vibrante' },
  { key: 'anxiety', label: 'Ansiedade', lowLabel: 'Calma', highLabel: 'Acelerada' },
  { key: 'focus', label: 'Concentração', lowLabel: 'Dispersa', highLabel: 'Focada' },
  { key: 'productivity', label: 'Produtividade', lowLabel: 'Leve', highLabel: 'Fluida' },
  { key: 'sleepQuality', label: 'Sono', lowLabel: 'Picado', highLabel: 'Reparador' },
];

export const MoodAnalyticsView: React.FC = () => {
  const { todayLog, historyLogs, updateMoodMetrics, showNudge } = useCopilot();
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [draft, setDraft] = useState<MoodMetricsMap>(todayLog.moodMetrics);

  useEffect(() => {
    setDraft(todayLog.moodMetrics);
  }, [todayLog.dateKey, todayLog.moodMetrics]);

  const chartLogs = useMemo(() => {
    const limitCount = range === 'week' ? 7 : 30;
    return [...historyLogs].slice(0, limitCount).reverse();
  }, [historyLogs, range]);

  const correlationInsight = useMemo(() => {
    if (chartLogs.length < 2) {
      return 'Continue registrando suavemente seus dias para descobrir padrões entre sono, energia e foco.';
    }
    const highEnergyDays = chartLogs.filter((l) => l.moodMetrics.energy >= 4);
    const lowEnergyDays = chartLogs.filter((l) => l.moodMetrics.energy <= 2);
    const avgHighMins =
      highEnergyDays.length > 0
        ? Math.round(
            highEnergyDays.reduce((acc, l) => acc + l.focusMinutesTotal, 0) / highEnergyDays.length
          )
        : 0;
    const avgLowMins =
      lowEnergyDays.length > 0
        ? Math.round(
            lowEnergyDays.reduce((acc, l) => acc + l.focusMinutesTotal, 0) / lowEnergyDays.length
          )
        : 0;

    if (highEnergyDays.length > 0 && lowEnergyDays.length > 0) {
      return `Nos dias de maior energia, sua média foi de ${avgHighMins} min de foco; nos dias de baixa energia, ${avgLowMins} min. Adaptar as metas protege seu ritmo na ciclotimia.`;
    }
    const avgSleep = (
      chartLogs.reduce((acc, l) => acc + l.moodMetrics.sleepQuality, 0) / chartLogs.length
    ).toFixed(1);
    return `Sua média recente de sono está em ${avgSleep}/5. Noites mais estáveis costumam sustentar blocos de foco mais suaves.`;
  }, [chartLogs]);

  const handleSaveMetrics = async () => {
    await updateMoodMetrics(draft);
    showNudge('Registro de humor salvo com carinho.');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-10 space-y-8 pb-28 md:pb-12">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold font-display inline-flex items-center gap-2.5">
            <CuteGhostIcon variant="mood" className="w-8 h-8 shrink-0" />
            Humor e Ritmo Ciclotímico
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Observe sua curva sem julgamentos — cada dia tem um tamanho possível.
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
            onClick={() => setRange('week')}
            className="rounded-lg px-4 py-2 min-h-[40px] text-sm font-medium"
            style={{
              backgroundColor: range === 'week' ? 'var(--bg-surface)' : 'transparent',
            }}
          >
            Semanal (7d)
          </button>
          <button
            type="button"
            onClick={() => setRange('month')}
            className="rounded-lg px-4 py-2 min-h-[40px] text-sm font-medium"
            style={{
              backgroundColor: range === 'month' ? 'var(--bg-surface)' : 'transparent',
            }}
          >
            Mensal (30d)
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Daily Check-in Sliders */}
        <section
          aria-labelledby="mood-log-heading"
          className="lg:col-span-5 rounded-2xl border p-6 space-y-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <h2 id="mood-log-heading" className="text-lg font-semibold font-display">
            Como está hoje (1 a 5)
          </h2>

          <div className="space-y-4">
            {METRIC_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{field.label}</span>
                  <span className="font-mono tabular-nums" style={{ color: 'var(--accent-text)' }}>
                    {draft[field.key]}/5
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, [field.key]: val }))}
                      className="rounded-lg border py-2 min-h-[40px] text-sm font-mono tabular-nums transition-colors"
                      style={{
                        backgroundColor:
                          draft[field.key] === val ? 'var(--accent)' : 'var(--bg-canvas)',
                        color: draft[field.key] === val ? 'var(--accent-fg)' : 'var(--text-primary)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {val}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  <span>{field.lowLabel}</span>
                  <span>{field.highLabel}</span>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleSaveMetrics()}
            className="w-full rounded-xl py-3 px-4 min-h-[44px] text-sm font-medium"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            Registrar dia
          </button>
        </section>

        {/* Chart + Correlation Insight */}
        <section
          aria-labelledby="mood-chart-heading"
          className="lg:col-span-7 rounded-2xl border p-6 space-y-6"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="mood-chart-heading" className="text-lg font-semibold font-display">
              Energia, Sono e Produtividade
            </h2>
            <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
              <span>Linha contínua: Energia</span>
              <span>Barras: Foco (min)</span>
            </div>
          </div>

          {chartLogs.length === 0 ? (
            <p className="text-sm py-8 text-center" style={{ color: 'var(--text-secondary)' }}>
              Seus registros aparecerão aqui conforme os dias forem salvos.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 560 220"
                  className="w-full h-52"
                  role="img"
                  aria-label="Gráfico comparando energia e minutos de foco"
                >
                  {[1, 2, 3, 4, 5].map((level) => {
                    const y = 180 - ((level - 1) / 4) * 140;
                    return (
                      <line
                        key={level}
                        x1="28"
                        x2="540"
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity="0.1"
                        strokeDasharray="3 3"
                      />
                    );
                  })}

                  {/* Focus Minutes Bars */}
                  {chartLogs.map((log, i) => {
                    const step = 500 / Math.max(1, chartLogs.length);
                    const x = 36 + i * step;
                    const barW = Math.max(8, Math.min(28, step * 0.5));
                    const barH = Math.min(140, (log.focusMinutesTotal / 120) * 140);
                    return (
                      <g key={log.dateKey}>
                        <rect
                          x={x}
                          y={180 - barH}
                          width={barW}
                          height={barH}
                          rx={4}
                          fill="var(--accent)"
                          fillOpacity={0.22}
                        />
                        <text
                          x={x + barW / 2}
                          y={202}
                          textAnchor="middle"
                          fontSize="10"
                          fill="currentColor"
                          fillOpacity="0.6"
                        >
                          {log.dateKey.slice(5)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Energy Polyline */}
                  {chartLogs.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={chartLogs
                        .map((log, i) => {
                          const step = 500 / Math.max(1, chartLogs.length);
                          const barW = Math.max(8, Math.min(28, step * 0.5));
                          const x = 36 + i * step + barW / 2;
                          const y = 180 - ((log.moodMetrics.energy - 1) / 4) * 140;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  )}

                  {chartLogs.map((log, i) => {
                    const step = 500 / Math.max(1, chartLogs.length);
                    const barW = Math.max(8, Math.min(28, step * 0.5));
                    const x = 36 + i * step + barW / 2;
                    const y = 180 - ((log.moodMetrics.energy - 1) / 4) * 140;
                    return (
                      <circle key={log.dateKey} cx={x} cy={y} r="4.5" fill="var(--accent)" />
                    );
                  })}
                </svg>
              </div>
            </div>
          )}

          <div
            className="rounded-xl border p-4 space-y-1"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
              Leitura automática de padrão
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {correlationInsight}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
