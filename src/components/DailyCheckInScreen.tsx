import React, { useState } from 'react';
import { Camera } from 'lucide-react';
import { useCopilot } from '../lib/store';
import type { EnergyCheckIn } from '../types/app';
import { ArtworkGhostVignette, CuteGhostIcon, type GhostVariant } from './GhostIcons';
import { ProfileAvatarModal } from './ProfileAvatarPicker';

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
  const { profile, setEnergyCheckIn, updateProfileAvatar, showNudge } = useCopilot();
  const [hoveredOption, setHoveredOption] = useState<Exclude<EnergyCheckIn, ''> | null>(null);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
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
    <main className="min-h-[calc(100dvh-4rem)] flex items-center justify-center px-4 sm:px-5 py-4 sm:py-8">
      <div className="w-full max-w-3xl grid grid-cols-1 md:grid-cols-12 items-center gap-3.5 sm:gap-5 md:gap-8">
        {/* Compact framed profile vignette with one-tap avatar edit */}
        <div className="md:col-span-4 flex flex-col items-center">
          <div className="relative">
            <ArtworkGhostVignette
              profileAvatar={profile.settings.profileAvatar || ''}
              className="w-20 h-20 sm:w-24 sm:h-24 md:w-36 md:h-36 aspect-square"
            />
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              aria-label="Trocar imagem de perfil"
              title="Trocar imagem de perfil"
              className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full border shadow-sm flex items-center justify-center transition-transform hover:scale-105"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent-text)',
              }}
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Greeting & Minimalist Cute Ghost Check-in */}
        <div className="md:col-span-8 space-y-3.5 sm:space-y-5">
          <header className="space-y-0.5 text-center md:text-left">
            <h1
              className="text-2xl sm:text-3xl font-semibold tracking-tight font-display"
              style={{ textWrap: 'balance' }}
            >
              {greeting}, {firstName}.
            </h1>
            <p className="text-sm sm:text-lg" style={{ color: 'var(--text-secondary)' }}>
              Hoje é {weekday}.
            </p>
          </header>

          <section aria-labelledby="checkin-question" className="space-y-2">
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
                  className="w-full flex items-center justify-between gap-3 text-left px-3.5 sm:px-4 py-2 min-h-[42px] sm:min-h-[46px] transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.04] active:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <span className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <CuteGhostIcon variant={option.ghost} className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
                    <span className="text-sm sm:text-[15px] font-medium truncate">{option.label}</span>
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
      <ProfileAvatarModal
        open={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        value={profile.settings.profileAvatar || ''}
        displayName={profile.displayName}
        onSelectAndSave={async (nextAvatar) => {
          await updateProfileAvatar(nextAvatar);
          showNudge('Imagem de perfil atualizada.');
        }}
      />
    </main>
  );
};
