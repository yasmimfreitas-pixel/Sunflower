import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Share,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useCopilot } from '../lib/store';
import {
  buildWidgetSnapshot,
  generateScriptableWidgetCode,
  getOrCreateWidgetToken,
  getSavedWidgetPalette,
  getSavedWidgetSize,
  isWidgetSyncEnabled,
  pushWidgetSnapshot,
  regenerateWidgetToken,
  saveWidgetPalette,
  saveWidgetSize,
  setWidgetSyncEnabled,
  type WidgetPalette,
  type WidgetSizePreset,
} from '../lib/widgetSync';
import { CuteGhostIcon, type GhostVariant } from './GhostIcons';

const PALETTE_THEMES: Record<
  WidgetPalette,
  { label: string; bg: string; card: string; text: string; muted: string; accent: string; pink: string }
> = {
  pink: {
    label: 'Rosa Bebê',
    bg: 'linear-gradient(160deg, #FDF2F5 0%, #FCE3EB 100%)',
    card: '#FFFFFF',
    text: '#1F2430',
    muted: '#535F73',
    accent: '#3673A8',
    pink: '#C44C6B',
  },
  blue: {
    label: 'Azul Bebê',
    bg: 'linear-gradient(160deg, #E7F4FB 0%, #DCF0FA 100%)',
    card: '#FFFFFF',
    text: '#1F2430',
    muted: '#4A5A70',
    accent: '#2C6EA3',
    pink: '#C44C6B',
  },
  dark: {
    label: 'Noturno',
    bg: 'linear-gradient(160deg, #141722 0%, #1D2230 100%)',
    card: '#242C3E',
    text: '#F4F6FA',
    muted: '#B0B9CC',
    accent: '#8ECAF0',
    pink: '#F4A8BF',
  },
};

export const IPhoneWidgetStudio: React.FC<{
  onOpenWidgetMode?: () => void;
}> = ({ onOpenWidgetMode }) => {
  const { profile, tasks, todayLog, medications, historyLogs, showNudge } = useCopilot();

  const [syncEnabled, setSyncEnabled] = useState(() => isWidgetSyncEnabled());
  const [token, setToken] = useState(() => getOrCreateWidgetToken());
  const [palette, setPalette] = useState<WidgetPalette>(() => getSavedWidgetPalette());
  const [size, setSize] = useState<WidgetSizePreset>(() => getSavedWidgetSize());
  const [copiedType, setCopiedType] = useState<'script' | 'url' | null>(null);
  const [syncing, setSyncing] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://lumi.app';

  const snapshot = useMemo(
    () =>
      buildWidgetSnapshot({
        todayLog,
        tasks,
        medications,
        historyLogs,
        settings: profile.settings,
      }),
    [todayLog, tasks, medications, historyLogs, profile.settings]
  );

  const scriptableCode = useMemo(
    () =>
      generateScriptableWidgetCode({
        origin,
        token,
        palette,
        size,
      }),
    [origin, token, palette, size]
  );

  const widgetUrl = `${origin}/?view=widget`;

  useEffect(() => {
    if (!syncEnabled) return;
    let active = true;
    void pushWidgetSnapshot(token, snapshot).catch(() => {
      // Silent retry next update
    });
    return () => {
      active = false;
      void active;
    };
  }, [syncEnabled, token, snapshot]);

  const handleToggleSync = async (next: boolean) => {
    setSyncEnabled(next);
    setWidgetSyncEnabled(next);
    if (next) {
      setSyncing(true);
      try {
        await pushWidgetSnapshot(token, snapshot);
        showNudge('Feed do widget no iPhone ativado e sincronizado.');
      } catch {
        showNudge('Feed ativado. Será sincronizado assim que houver conexão.');
      } finally {
        setSyncing(false);
      }
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      setWidgetSyncEnabled(true);
      setSyncEnabled(true);
      await pushWidgetSnapshot(token, snapshot);
      showNudge('Dados de hoje enviados para o seu widget!');
    } catch {
      showNudge('Não foi possível sincronizar agora.');
    } finally {
      setSyncing(false);
    }
  };

  const handleRegenerateToken = async () => {
    const nextToken = regenerateWidgetToken();
    setToken(nextToken);
    if (syncEnabled) {
      try {
        await pushWidgetSnapshot(nextToken, snapshot);
      } catch {
        // Ignore
      }
    }
    showNudge('Nova chave privada do widget gerada. Atualize o código no Scriptable.');
  };

  const handleCopy = async (text: string, kind: 'script' | 'url') => {
    if (kind === 'script' && !syncEnabled) {
      await handleToggleSync(true);
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2200);
      showNudge(kind === 'script' ? 'Código do widget copiado!' : 'Link do modo widget copiado!');
    } catch {
      showNudge('Não foi possível copiar automaticamente.');
    }
  };

  const handleDownloadScript = async () => {
    if (!syncEnabled) {
      await handleToggleSync(true);
    }
    const blob = new Blob([scriptableCode], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'LumiWidget.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showNudge('Arquivo LumiWidget.js baixado!');
  };

  const previewTheme = PALETTE_THEMES[palette];
  const ghostVariant: GhostVariant =
    (snapshot.energyCheckIn as GhostVariant) || 'daisy';

  return (
    <div className="space-y-5">
      {/* Interactive iPhone Home Screen Live Preview */}
      <div
        className="rounded-2xl border p-4 sm:p-5 space-y-4"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <h3 className="text-base font-semibold font-display">
              Prévia do Widget para iPhone
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                ['medium', 'Médio (4x2)'],
                ['small', 'Pequeno (2x2)'],
              ] as const
            ).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setSize(preset);
                  saveWidgetSize(preset);
                }}
                className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor: size === preset ? 'var(--accent)' : 'var(--bg-surface)',
                  color: size === preset ? 'var(--accent-fg)' : 'var(--text-primary)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Visual iOS Widget Mockup using Live App Data */}
        <div className="flex justify-center py-1">
          <div
            className={`rounded-[26px] border p-4 shadow-md transition-all ${
              size === 'small' ? 'w-[172px] h-[172px]' : 'w-full max-w-[348px] min-h-[164px]'
            } flex flex-col justify-between`}
            style={{
              background: previewTheme.bg,
              borderColor: 'rgba(31, 36, 48, 0.12)',
              color: previewTheme.text,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <CuteGhostIcon variant={ghostVariant} className="w-6 h-6 shrink-0" />
                <span className="text-sm font-bold tracking-tight">Lumi</span>
              </div>
              <span
                className="text-[11px] font-medium truncate"
                style={{ color: previewTheme.pink }}
              >
                {snapshot.energyLabel}
              </span>
            </div>

            {size === 'small' ? (
              <>
                <p className="text-xs font-semibold leading-snug line-clamp-2">
                  {snapshot.priorities[0]
                    ? `${snapshot.priorities[0].completed ? '✓' : '○'} ${snapshot.priorities[0].title}`
                    : 'Sem prioridades hoje'}
                </p>
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span style={{ color: previewTheme.accent }}>
                    💧 {snapshot.waterCups}/{snapshot.waterGoalCups}
                  </span>
                  <span style={{ color: previewTheme.pink }}>
                    🏋️ {snapshot.gymWeeklyDone}/{snapshot.gymWeeklyGoal}
                  </span>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-12 gap-2.5 items-stretch">
                <div className="col-span-7 space-y-1">
                  <div
                    className="text-[9px] font-bold uppercase tracking-wider"
                    style={{ color: previewTheme.muted }}
                  >
                    Prioridades
                  </div>
                  {snapshot.priorities.length === 0 ? (
                    <p className="text-xs" style={{ color: previewTheme.muted }}>
                      Toque para escolher prioridades
                    </p>
                  ) : (
                    snapshot.priorities.slice(0, 3).map((p, idx) => (
                      <p
                        key={idx}
                        className={`text-xs font-medium truncate ${
                          p.completed ? 'line-through opacity-60' : ''
                        }`}
                      >
                        {p.completed ? '✓' : '○'} {p.title}
                      </p>
                    ))
                  )}
                </div>

                <div
                  className="col-span-5 rounded-2xl p-2.5 flex flex-col justify-center gap-1 text-[11px] font-medium"
                  style={{ backgroundColor: previewTheme.card }}
                >
                  <span style={{ color: previewTheme.accent }}>
                    💧 {snapshot.waterCups}/{snapshot.waterGoalCups} copos
                  </span>
                  <span className="truncate">
                    💊{' '}
                    {snapshot.nextMed
                      ? `${snapshot.nextMed.time} ${snapshot.nextMed.name}`
                      : `${snapshot.medsTaken}/${snapshot.medsTotal} meds`}
                  </span>
                  <span style={{ color: previewTheme.pink }}>
                    {snapshot.gymDone ? '✅' : '🏋️'} {snapshot.gymWeeklyDone}/{snapshot.gymWeeklyGoal} sem.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Palette choices */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {(Object.keys(PALETTE_THEMES) as WidgetPalette[]).map((pKey) => (
            <button
              key={pKey}
              type="button"
              onClick={() => {
                setPalette(pKey);
                saveWidgetPalette(pKey);
              }}
              className="rounded-xl border px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: palette === pKey ? 'var(--bg-surface)' : 'transparent',
                borderColor: palette === pKey ? 'var(--accent)' : 'var(--border-hairline)',
              }}
            >
              {PALETTE_THEMES[pKey].label}
            </button>
          ))}
        </div>
      </div>

      {/* Option 1: Real iOS Home Screen Widget via Scriptable */}
      <div
        className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold font-display flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--pink-accent)' }} aria-hidden="true" />
              1. Widget Real na Tela Inicial (via Scriptable)
            </h4>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              A Apple não permite que sites instalem widgets nativos direto do Safari, mas com o app gratuito <strong>Scriptable</strong> você coloca este widget ao vivo na Tela Inicial do iPhone em 1 minuto — sem enviar e-mail nem dados sensíveis.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={syncEnabled}
              onChange={(e) => void handleToggleSync(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            Ativar feed ao vivo
          </label>
        </div>

        <ol className="text-xs space-y-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          <li>1. Baixe o app gratuito <strong>Scriptable</strong> na App Store do iPhone.</li>
          <li>2. Toque em <strong>Copiar código do widget</strong> abaixo, abra o Scriptable, toque em <strong>+</strong> e cole.</li>
          <li>3. Segure na Tela Inicial do iPhone &rarr; <strong>+</strong> &rarr; escolha <strong>Scriptable</strong> e selecione o script do Lumi.</li>
        </ol>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopy(scriptableCode, 'script')}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 min-h-[42px] text-xs font-medium"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            {copiedType === 'script' ? (
              <Check className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4" aria-hidden="true" />
            )}
            {copiedType === 'script' ? 'Código copiado!' : 'Copiar código do widget'}
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadScript()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 min-h-[42px] text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Baixar .js
          </button>

          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSyncNow()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 min-h-[42px] text-xs font-medium disabled:opacity-60"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            Atualizar agora
          </button>

          <button
            type="button"
            onClick={() => void handleRegenerateToken()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 min-h-[42px] text-xs"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            Nova chave
          </button>
        </div>
      </div>

      {/* Option 2: Native Safari Home Screen Widget Mode + Apple Shortcuts */}
      <div
        className="rounded-2xl border p-4 sm:p-5 space-y-3"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <h4 className="text-sm font-semibold font-display flex items-center gap-1.5">
          <Share className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          2. Painel Rápido na Tela de Início (sem apps extras)
        </h4>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Abra o modo compacto de widget no Safari e toque em <strong>Compartilhar &rarr; Adicionar à Tela de Início</strong>, ou use este link no app <strong>Atalhos (Shortcuts)</strong> da Apple para abrir direto da Tela de Bloqueio:
        </p>
        <div className="flex flex-wrap gap-2">
          {onOpenWidgetMode && (
            <button
              type="button"
              onClick={onOpenWidgetMode}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 min-h-[42px] text-xs font-medium"
              style={{ backgroundColor: 'var(--pink-soft)', color: 'var(--pink-text)' }}
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              Abrir modo widget agora
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy(widgetUrl, 'url')}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 min-h-[42px] text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {copiedType === 'url' ? (
              <Check className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4" aria-hidden="true" />
            )}
            {copiedType === 'url' ? 'Link copiado!' : 'Copiar link do widget'}
          </button>
        </div>
      </div>
    </div>
  );
};
