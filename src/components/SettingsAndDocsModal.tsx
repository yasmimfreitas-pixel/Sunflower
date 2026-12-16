import React, { useEffect, useState } from 'react';
import { LogOut, Monitor, Moon, ShieldCheck, Smartphone, Sun, X } from 'lucide-react';
import { useCopilot } from '../lib/store';
import type { AccentColor, FontFamilyOption, FontScaleOption, ThemePreference, UserSettings } from '../types/app';
import { IPhoneWidgetStudio } from './IPhoneWidgetStudio';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileAvatarPicker } from './ProfileAvatarPicker';
import { PWAInstallButton } from './PWAInstallButton';

const WEEKDAYS_SHORT = [
  { idx: 0, label: 'Dom' },
  { idx: 1, label: 'Seg' },
  { idx: 2, label: 'Ter' },
  { idx: 3, label: 'Qua' },
  { idx: 4, label: 'Qui' },
  { idx: 5, label: 'Sex' },
  { idx: 6, label: 'Sáb' },
];

export type SettingsTab = 'prefs' | 'widget' | 'conta' | 'guia';

export const SettingsAndDocsModal: React.FC<{
  open: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
  onOpenWidgetMode?: () => void;
}> = ({
  open,
  initialTab = 'prefs',
  onClose,
  onOpenWidgetMode,
}) => {
  const {
    profile,
    user,
    authError,
    signInWithGoogle,
    signInWithApple,
    signOutUser,
    updateProfileAndSettings,
    showNudge,
  } = useCopilot();

  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [draft, setDraft] = useState<UserSettings>(profile.settings);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setDisplayName(profile.displayName);
      setDraft(profile.settings);
    }
  }, [open, initialTab, profile.displayName, profile.settings]);

  if (!open) return null;

  const handleSave = async () => {
    await updateProfileAndSettings(displayName, draft);
    showNudge('Preferências salvas.');
    onClose();
  };

  const toggleShiftDay = (dayIdx: number) => {
    setDraft((prev) => ({
      ...prev,
      shiftDays: prev.shiftDays.includes(dayIdx)
        ? prev.shiftDays.filter((d) => d !== dayIdx)
        : [...prev.shiftDays, dayIdx].sort(),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div
        className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border p-6 space-y-6 max-h-[90vh] overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="settings-title" className="text-xl font-semibold font-display">
              Personalização e Acessibilidade
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Adapte o Lumi para o conforto visual e o ritmo do seu cérebro.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Fechar configurações"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Subtabs */}
        <div
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl border"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {(
            [
              ['prefs', 'Aparência e Rotina'],
              ['widget', 'Widget iPhone'],
              ['conta', 'Conta e PWA'],
              ['guia', 'Guia e Arquitetura'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className="rounded-lg px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium whitespace-nowrap inline-flex items-center gap-1.5"
              style={{
                backgroundColor: tab === id ? 'var(--bg-surface)' : 'transparent',
              }}
            >
              {id === 'widget' && <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />}
              {label}
            </button>
          ))}
        </div>

        {tab === 'prefs' && (
          <div className="space-y-5">
            <ProfileAvatarPicker
              value={draft.profileAvatar || ''}
              displayName={displayName}
              onChange={(nextAvatar) => setDraft({ ...draft, profileAvatar: nextAvatar })}
            />

            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Como prefere ser chamada
              </span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={80}
                className="w-full rounded-xl border px-4 py-2.5 text-base"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {draft.theme === 'light' ? (
                    <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : draft.theme === 'dark' ? (
                    <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  Tema
                </span>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Selecionar tema">
                  {(
                    [
                      { value: 'system', label: 'Sistema', Icon: Monitor },
                      { value: 'light', label: 'Claro', Icon: Sun },
                      { value: 'dark', label: 'Escuro', Icon: Moon },
                    ] as const
                  ).map(({ value, label, Icon }) => {
                    const active = draft.theme === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setDraft({ ...draft, theme: value })}
                        aria-pressed={active}
                        className="rounded-xl border px-2.5 py-2.5 min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium transition-colors"
                        style={{
                          borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                          backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                          color: active ? 'var(--accent-text)' : 'var(--text-primary)',
                        }}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Cor de destaque
                </span>
                <select
                  value={draft.accentColor}
                  onChange={(e) => setDraft({ ...draft, accentColor: e.target.value as AccentColor })}
                  className="w-full rounded-xl border px-3.5 py-2.5 min-h-[44px] text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <option value="sage">Rosa Bebê e Azul Bebê (Padrão)</option>
                  <option value="ocean">Azul Bebê Intenso</option>
                  <option value="amber">Rosa Bebê Floral</option>
                  <option value="lavender">Lavanda e Céu</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Tipografia
                </span>
                <select
                  value={draft.fontFamily}
                  onChange={(e) =>
                    setDraft({ ...draft, fontFamily: e.target.value as FontFamilyOption })
                  }
                  className="w-full rounded-xl border px-3.5 py-2.5 min-h-[44px] text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <option value="jakarta">Plus Jakarta Sans</option>
                  <option value="dm">DM Sans</option>
                  <option value="hyperlegible">Atkinson Hyperlegible (Alta legibilidade)</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Tamanho do texto
                </span>
                <select
                  value={draft.fontScale}
                  onChange={(e) =>
                    setDraft({ ...draft, fontScale: e.target.value as FontScaleOption })
                  }
                  className="w-full rounded-xl border px-3.5 py-2.5 min-h-[44px] text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <option value="normal">Padrão</option>
                  <option value="large">Grande</option>
                  <option value="xlarge">Extra Grande</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center gap-3 rounded-xl border p-3.5 min-h-[48px] cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}>
                <input
                  type="checkbox"
                  checked={draft.highContrast}
                  onChange={(e) => setDraft({ ...draft, highContrast: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
                <span className="text-sm">Modo alto contraste</span>
              </label>

              <label className="flex items-center gap-3 rounded-xl border p-3.5 min-h-[48px] cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}>
                <input
                  type="checkbox"
                  checked={draft.reducedMotion}
                  onChange={(e) => setDraft({ ...draft, reducedMotion: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
                <span className="text-sm">Reduzir animações</span>
              </label>

              <label className="flex items-center gap-3 rounded-xl border p-3.5 min-h-[48px] cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}>
                <input
                  type="checkbox"
                  checked={draft.showHabitsWidget}
                  onChange={(e) => setDraft({ ...draft, showHabitsWidget: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
                <span className="text-sm">Mostrar Cuidado Essencial</span>
              </label>

              <label className="flex items-center gap-3 rounded-xl border p-3.5 min-h-[48px] cursor-pointer" style={{ borderColor: 'var(--border-hairline)' }}>
                <input
                  type="checkbox"
                  checked={draft.showTimelineWidget}
                  onChange={(e) => setDraft({ ...draft, showTimelineWidget: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
                <span className="text-sm">Mostrar aba Linha do Tempo</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Início do dia (h)
                </span>
                <input
                  type="number"
                  min={0}
                  max={22}
                  value={draft.workStartHour}
                  onChange={(e) =>
                    setDraft({ ...draft, workStartHour: Number(e.target.value) || 7 })
                  }
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Fim do dia (h)
                </span>
                <input
                  type="number"
                  min={1}
                  max={23}
                  value={draft.workEndHour}
                  onChange={(e) =>
                    setDraft({ ...draft, workEndHour: Number(e.target.value) || 19 })
                  }
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-mono tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Dias habituais de plantão
              </span>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS_SHORT.map((d) => {
                  const active = draft.shiftDays.includes(d.idx);
                  return (
                    <button
                      key={d.idx}
                      type="button"
                      onClick={() => toggleShiftDay(d.idx)}
                      className="rounded-xl border px-3 py-2 min-h-[40px] text-xs font-medium"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg-canvas)',
                        color: active ? 'var(--accent-fg)' : 'var(--text-primary)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Rotina de estudos
                </span>
                <input
                  type="text"
                  value={draft.studyRoutineNote}
                  onChange={(e) => setDraft({ ...draft, studyRoutineNote: e.target.value })}
                  maxLength={160}
                  className="w-full rounded-xl border px-4 py-2.5 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Rotina pessoal
                </span>
                <input
                  type="text"
                  value={draft.personalRoutineNote}
                  onChange={(e) => setDraft({ ...draft, personalRoutineNote: e.target.value })}
                  maxLength={160}
                  className="w-full rounded-xl border px-4 py-2.5 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-4 py-2.5 min-h-[44px] text-sm"
                style={{ color: 'var(--text-secondary)' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                className="rounded-xl px-5 py-2.5 min-h-[44px] text-sm font-medium"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Salvar preferências
              </button>
            </div>
          </div>
        )}

        {tab === 'conta' && (
          <div className="space-y-5">
            <div
              className="rounded-2xl border p-5 space-y-4"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <h3 className="text-base font-semibold font-display">
                  Sincronização em Tempo Real e LGPD
                </h3>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Seus dados ficam salvos offline no dispositivo e sincronizam com segurança no Cloud Firestore quando você entra com Google ou Apple. Não coletamos dados de pacientes nem informações desnecessárias.
              </p>

              {user ? (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-3">
                    <ProfileAvatar
                      avatar={profile.settings.profileAvatar || ''}
                      alt={`Foto de perfil de ${profile.displayName}`}
                      className="w-10 h-10"
                      iconClassName="w-7 h-7"
                    />
                    <div className="text-sm">
                      Conectada como <strong>{user.email || user.displayName}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab('prefs')}
                      className="rounded-xl border px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-medium"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      Trocar foto
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOutUser()}
                      className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 min-h-[44px] text-sm font-medium"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                      Sair
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="rounded-xl px-5 py-2.5 min-h-[44px] text-sm font-medium"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
                  >
                    Entrar com Google
                  </button>
                  <button
                    type="button"
                    onClick={() => void signInWithApple()}
                    className="rounded-xl border px-5 py-2.5 min-h-[44px] text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    Entrar com Apple
                  </button>
                </div>
              )}

              {authError && (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                  {authError}
                </p>
              )}
            </div>

            <div
              className="rounded-2xl border p-5 space-y-3"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <h3 className="text-base font-semibold font-display">Instalar no dispositivo (PWA)</h3>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Use o Lumi como aplicativo nativo offline no Android, iPhone, iPad ou computador.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={() => setTab('widget')}
                  className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 min-h-[44px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
                  style={{ borderColor: 'var(--border-hairline)' }}
                >
                  <Smartphone className="w-4 h-4" aria-hidden="true" />
                  Configurar Widget iPhone
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'widget' && (
          <IPhoneWidgetStudio
            onOpenWidgetMode={
              onOpenWidgetMode
                ? () => {
                    onClose();
                    onOpenWidgetMode();
                  }
                : undefined
            }
          />
        )}

        {tab === 'guia' && (
          <div className="space-y-4 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            <div className="space-y-1">
              <h3 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
                Como o Lumi protege sua atenção
              </h3>
              <p>
                1. <strong>Um passo por vez:</strong> o Bloco Agora exibe apenas a próxima ação, reduzindo paralisia de decisão.
              </p>
              <p>
                2. <strong>Modo Ciclotimia:</strong> seu check-in inicial ajusta automaticamente metas, visibilidade de tarefas opcionais e lembretes de pausa.
              </p>
              <p>
                3. <strong>Regra das 3 Prioridades:</strong> ao tentar definir uma quarta prioridade, você escolhe conscientemente qual sai.
              </p>
              <p>
                4. <strong>Zero punição:</strong> nenhuma sequência é perdida. Pausas e dias difíceis fazem parte do cuidado.
              </p>
            </div>
            <div className="space-y-1 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <h3 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
                Documentação Técnica Completa
              </h3>
              <p>
                A arquitetura completa do sistema, fluxograma de telas, design system, esquema Firestore, regras de segurança, guia de implantação e roadmap para Google Calendar, Apple Calendar e Apple Watch / Wear OS estão documentados em <code>docs/ARCHITECTURE.md</code> e <code>docs/USER_GUIDE.md</code> no projeto.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
