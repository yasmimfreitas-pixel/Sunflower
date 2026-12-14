import React, { useState } from 'react';
import { useCopilot } from '../lib/store';
import type { EnergyCheckIn } from '../types/app';
import { ArtworkGhostVignette, CuteGhostIcon, type GhostVariant } from './GhostIcons';

const ENERGY_OPTIONS: Array<{
  value: Exclude<EnergyCheckIn, ''>;
  ghost: GhostVariant;
  label: string;
  shortCue: string;
  hint: string;
}> = [
  {
    value: 'excellent',
    ghost: 'excellent',
    label: 'Excelente',
    shortCue: 'foco e pausas',
    hint: 'Energia alta — vamos proteger seu foco e lembrar das pausas.',
  },
  {
    value: 'good',
    ghost: 'good',
    label: 'Bem',
    shortCue: 'ritmo leve',
    hint: 'Ritmo bom para avançar nas prioridades com calma.',
  },
  {
    value: 'normal',
    ghost: 'normal',
    label: 'Normal',
    shortCue: 'um passo',
    hint: 'Um passo de cada vez, sem pressa.',
  },
  {
    value: 'low',
    ghost: 'low',
    label: 'Baixa energia',
    shortCue: 'metas suaves',
    hint: 'Metas reduzidas e tarefas opcionais guardadas para depois.',
  },
  {
    value: 'overloaded',
    ghost: 'overloaded',
    label: 'Sobrecarregada',
    shortCue: 'mínimo gentil',
    hint: 'Hoje fazemos só o mínimo gentil, em micro-passos.',
  },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function getWeekdayPtBr(): string {
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(new Date());
}

export const DailyCheckInScreen: React.FC<{ onSelected?: () => void }> = ({ onSelected }) => {
  const { profile, setEnergyCheckIn } = useCopilot();
  const [hoveredOption, setHoveredOption] = useState<Exclude<EnergyCheckIn, ''> | null>(null);
  const greeting = getGreeting();
  const weekday = getWeekdayPtBr();
  const firstName = profile.displayName.split(' ')[0] || 'Yasmim';

  const handleSelect = async (value: Exclude<EnergyCheckIn, ''>) => {
    await setEnergyCheckIn(value);
    onSelected?.();
  };

  const activeHint = hoveredOption
    ? ENERGY_OPTIONS.find((o) => o.value === hoveredOption)?.hint
    : 'Sua escolha adapta o ritmo do dia automaticamente.';

  return (
    <main className="min-h-[calc(100vh-4.5rem)] flex items-center justify-center px-5 py-8 sm:py-12">
      <div className="w-full max-w-3xl grid grid-cols-1 md:grid-cols-12 items-center gap-8 md:gap-10">
        {/* Framed artwork inspired vignette — proportioned gently alongside check-in */}
        <div className="md:col-span-5 flex flex-col items-center">
          <ArtworkGhostVignette className="w-44 sm:w-52 md:w-full max-w-[250px] aspect-square" />
        </div>

        {/* Greeting & Minimalist Cute Ghost Check-in */}
        <div className="md:col-span-7 space-y-6">
          <header className="space-y-1.5 text-center md:text-left">
            <h1
              className="text-3xl sm:text-4xl font-semibold tracking-tight font-display"
              style={{ textWrap: 'balance' }}
            >
              {greeting}, {firstName}.
            </h1>
            <p className="text-lg sm:text-xl" style={{ color: 'var(--text-secondary)' }}>
              Hoje é {weekday}.
            </p>
          </header>

          <section aria-labelledby="checkin-question" className="space-y-2.5">
            <h2
              id="checkin-question"
              className="text-xs font-medium uppercase tracking-wider text-center md:text-left"
              style={{ color: 'var(--text-secondary)' }}
            >
              Como você está hoje?
            </h2>

            <div
              className="rounded-2xl border overflow-hidden divide-y"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {ENERGY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => void handleSelect(option.value)}
                  onMouseEnter={() => setHoveredOption(option.value)}
                  onMouseLeave={() => setHoveredOption(null)}
                  onFocus={() => setHoveredOption(option.value)}
                  onBlur={() => setHoveredOption(null)}
                  className="w-full flex items-center justify-between gap-3 text-left px-4 py-2.5 min-h-[48px] transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.04] active:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <CuteGhostIcon variant={option.ghost} className="w-7 h-7 shrink-0" />
                    <span className="text-[15px] font-medium truncate">{option.label}</span>
                  </span>
                  <span
                    className="text-xs shrink-0 whitespace-nowrap"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {option.shortCue}
                  </span>
                </button>
              ))}
            </div>

            <p
              className="text-xs text-center md:text-left min-h-[1.25rem] transition-opacity"
              style={{ color: 'var(--text-secondary)' }}
            >
              {activeHint}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
};
