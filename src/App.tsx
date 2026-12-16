import React, { useEffect, useState } from 'react';
import {
  Monitor,
  Moon,
  Settings,
  Smartphone,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AgendaView } from './components/AgendaView';
import { BrainDumpModal } from './components/BrainDumpModal';
import { DailyCheckInScreen } from './components/DailyCheckInScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CuteGhostIcon, type GhostVariant } from './components/GhostIcons';
import { GoogleLoginScreen } from './components/GoogleLoginScreen';
import { IPhoneWidgetView } from './components/IPhoneWidgetView';
import { MedicalShiftView } from './components/MedicalShiftView';
import { MoodAnalyticsView } from './components/MoodAnalyticsView';
import { NowDashboardView } from './components/NowDashboardView';
import { PrioritySwapModal } from './components/PrioritySwapModal';
import { ProfileAvatar } from './components/ProfileAvatar';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReadingView } from './components/ReadingView';
import { SettingsAndDocsModal, type SettingsTab } from './components/SettingsAndDocsModal';
import { StudyFocusView } from './components/StudyFocusView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { CopilotProvider, useCopilot } from './lib/store';
import {
  buildWidgetSnapshot,
  getOrCreateWidgetToken,
  isWidgetSyncEnabled,
  pushWidgetSnapshot,
} from './lib/widgetSync';
import type { AppView } from './types/app';

const SMOOTH_EASE = [0.16, 1, 0.3, 1] as const;

function LumeShell() {
  const {
    profile,
    tasks,
    todayLog,
    medications,
    historyLogs,
    welcomeBackBanner,
    dismissWelcomeBackBanner,
    nudgeToast,
    updateProfileAndSettings,
  } = useCopilot();

  const isOnline = useOnlineStatus();
  const [activeView, setActiveView] = useState<AppView>('agora');
  const [forceCheckIn, setForceCheckIn] = useState(false);
  const [widgetMode, setWidgetMode] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('view') === 'widget';
    } catch {
      return false;
    }
  });
  const [brainDumpOpen, setBrainDumpOpen] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('action') === 'braindump';
    } catch {
      return false;
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('prefs');
  const [isScrolled, setIsScrolled] = useState(false);

  const toggleWidgetMode = (enabled: boolean) => {
    setWidgetMode(enabled);
    try {
      const url = new URL(window.location.href);
      if (enabled) {
        url.searchParams.set('view', 'widget');
      } else {
        url.searchParams.delete('view');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore URL update errors
    }
  };

  useEffect(() => {
    if (!isWidgetSyncEnabled() || !isOnline) return;
    const timer = setTimeout(() => {
      const token = getOrCreateWidgetToken();
      const snapshot = buildWidgetSnapshot({
        todayLog,
        tasks,
        medications,
        historyLogs,
        settings: profile.settings,
      });
      void pushWidgetSnapshot(token, snapshot).catch(() => {
        // Silent retry on next state update
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [isOnline, todayLog, tasks, medications, historyLogs, profile.settings]);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const needsCheckIn = !todayLog.energyCheckIn || forceCheckIn;

  const navItems: Array<{ id: AppView; label: string; ghost: GhostVariant }> = [
    { id: 'agora', label: 'Agora', ghost: 'agora' },
    ...(profile.settings.showTimelineWidget
      ? [{ id: 'timeline' as AppView, label: 'Calendário', ghost: 'calendar' as GhostVariant }]
      : []),
    { id: 'plantao', label: 'Plantão', ghost: 'shift' },
    { id: 'estudos', label: 'Estudos', ghost: 'study' },
    { id: 'leitura', label: 'Leitura', ghost: 'reading' },
    { id: 'humor', label: 'Humor', ghost: 'mood' },
  ];

  const currentNavItem = navItems.find((item) => item.id === activeView) ?? navItems[0];
  const headerGhost: GhostVariant = needsCheckIn ? 'daisy' : currentNavItem.ghost;

  const cycleTheme = () => {
    const order = ['light', 'dark', 'system'] as const;
    const idx = order.indexOf(profile.settings.theme);
    const nextTheme = order[(idx + 1) % order.length];
    void updateProfileAndSettings(profile.displayName, {
      ...profile.settings,
      theme: nextTheme,
    });
  };

  const themeLabel =
    profile.settings.theme === 'light'
      ? 'Claro'
      : profile.settings.theme === 'dark'
      ? 'Escuro'
      : 'Sistema';

  if (widgetMode) {
    return (
      <MotionConfig reducedMotion={profile.settings.reducedMotion ? 'always' : 'user'}>
        <IPhoneWidgetView
          onOpenFullApp={() => toggleWidgetMode(false)}
          onOpenBrainDump={() => setBrainDumpOpen(true)}
        />
        {nudgeToast && (
          <div
            className="fixed top-4 right-4 z-50 max-w-sm rounded-2xl border px-4 py-3 shadow-lg text-sm font-medium flex items-center gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent)',
            }}
            role="status"
            aria-live="polite"
          >
            <CuteGhostIcon variant="sparkle" className="w-6 h-6 shrink-0" />
            <span>{nudgeToast}</span>
          </div>
        )}
        <BrainDumpModal open={brainDumpOpen} onClose={() => setBrainDumpOpen(false)} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion={profile.settings.reducedMotion ? 'always' : 'user'}>
      <div
        className="min-h-screen transition-colors"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Dynamic Scroll-Reactive 3-Zone Top Bar */}
        <header
          className="sticky top-0 z-30 h-14 sm:h-16 border-b backdrop-blur-lg transition-all duration-200"
          style={{
            backgroundColor: isScrolled
              ? 'color-mix(in srgb, var(--bg-surface) 92%, transparent)'
              : 'color-mix(in srgb, var(--bg-surface) 72%, transparent)',
            borderColor: 'var(--border-hairline)',
            boxShadow: isScrolled ? '0 6px 24px -12px rgba(31, 36, 48, 0.14)' : 'none',
          }}
        >
          <div className="mx-auto max-w-6xl h-full px-4 sm:px-8 grid grid-cols-[1fr_auto_1fr] items-center gap-2 md:gap-8">
            {/* Zone 1: Brand Wordmark + Animated Cute Ghost */}
            <button
              type="button"
              onClick={() => {
                setForceCheckIn(false);
                setActiveView('agora');
              }}
              className="group col-start-1 inline-flex items-center gap-2 text-xl font-semibold tracking-tight font-display whitespace-nowrap shrink-0 text-left min-h-[40px] rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={headerGhost}
                  initial={{ opacity: 0, y: 3, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -3, scale: 0.9 }}
                  transition={{ duration: 0.16, ease: SMOOTH_EASE }}
                  className="inline-flex shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5"
                >
                  <CuteGhostIcon variant={headerGhost} className="w-7 h-7" />
                </motion.span>
              </AnimatePresence>
              <span>Lumi</span>
            </button>

            {/* Mobile Dynamic Active Section Title */}
            {!needsCheckIn && (
              <div className="col-start-2 md:hidden min-w-0 flex-1 flex justify-center">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={currentNavItem.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: SMOOTH_EASE }}
                    className="text-sm font-medium truncate"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {currentNavItem.label}
                  </motion.span>
                </AnimatePresence>
              </div>
            )}

            {/* Zone 2: 4-5 Concise Single-Line Nav Links with Sliding Active Indicator (Desktop) */}
            <nav
              className="hidden md:col-start-2 md:flex items-center gap-7 justify-self-center"
              aria-label="Navegação principal"
            >
              {navItems.map((item) => {
                const active = !needsCheckIn && activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setForceCheckIn(false);
                      setActiveView(item.id);
                    }}
                    aria-current={active ? 'page' : undefined}
                    className="group relative py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 rounded-sm"
                    style={{
                      color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                    }}
                  >
                    <span className="transition-opacity group-hover:opacity-100">
                      {item.label}
                    </span>
                    {active ? (
                      <motion.span
                        layoutId="lume-nav-underline"
                        transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                        className="absolute left-0 right-0 -bottom-[1px] h-[2.5px] rounded-full"
                        style={{
                          background: 'linear-gradient(90deg, var(--pink-accent), var(--accent))',
                        }}
                      />
                    ) : (
                      <span
                        className="absolute left-0 right-0 -bottom-[1px] h-[2px] rounded-full opacity-0 group-hover:opacity-35 transition-opacity duration-150"
                        style={{ backgroundColor: 'var(--accent)' }}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Quick Theme Symbol + Primary Action (+ conditional PWA install) */}
            <div className="col-start-3 flex items-center justify-self-end gap-2 shrink-0">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={cycleTheme}
                aria-label={`Alternar tema (atual: ${themeLabel})`}
                title={`Tema: ${themeLabel}`}
                className="inline-flex items-center justify-center rounded-xl border w-10 h-10 min-h-[40px] hover:bg-black/5 dark:hover:bg-white/5 shrink-0 transition-colors duration-150"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {profile.settings.theme === 'light' ? (
                  <Sun className="w-4 h-4" aria-hidden="true" />
                ) : profile.settings.theme === 'dark' ? (
                  <Moon className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Monitor className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSettingsInitialTab('widget');
                  setSettingsOpen(true);
                }}
                aria-label="Criar widget para iPhone"
                title="Widget para iPhone"
                className="inline-flex items-center justify-center rounded-xl border w-10 h-10 min-h-[40px] hover:bg-black/5 dark:hover:bg-white/5 shrink-0 transition-colors duration-150"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <Smartphone className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSettingsInitialTab('prefs');
                  setSettingsOpen(true);
                }}
                aria-label="Abrir ajustes e perfil"
                className="group inline-flex items-center gap-2 rounded-xl border pl-2 pr-2.5 sm:pr-3.5 py-1.5 min-h-[40px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap shrink-0 transition-colors duration-150"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <ProfileAvatar
                  avatar={profile.settings.profileAvatar || ''}
                  alt={`Perfil de ${profile.displayName}`}
                  className="w-6 h-6"
                  iconClassName="w-4 h-4"
                />
                <span className="hidden sm:inline">Ajustes</span>
                <Settings
                  className="w-3.5 h-3.5 opacity-70 transition-transform duration-200 group-hover:rotate-45"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </header>

        {/* Non-punitive Welcome-Back Banner */}
        {welcomeBackBanner && (
          <div
            className="mx-auto max-w-5xl px-4 sm:px-8 pt-4"
            role="status"
          >
            <div
              className="rounded-2xl border px-5 py-3.5 flex items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--pink-soft)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-center gap-3">
                <CuteGhostIcon variant="daisy" className="w-7 h-7 shrink-0" />
                <p className="text-sm font-medium" style={{ color: 'var(--pink-text)' }}>
                  Que bom que você voltou. Vamos retomar com gentileza, exatamente de onde fizer sentido hoje.
                </p>
              </div>
              <button
                type="button"
                onClick={dismissWelcomeBackBanner}
                className="p-2 rounded-lg min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
                aria-label="Dispensar mensagem de boas-vindas"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main Content with Smooth View Transitions */}
        <AnimatePresence mode="wait" initial={false}>
          {needsCheckIn ? (
            <motion.div
              key="checkin"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: SMOOTH_EASE }}
            >
              <DailyCheckInScreen onSelected={() => setForceCheckIn(false)} />
            </motion.div>
          ) : (
            <motion.main
              key={activeView}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            >
              {activeView === 'agora' && (
                <NowDashboardView onChangeEnergy={() => setForceCheckIn(true)} />
              )}
              {activeView === 'timeline' && <AgendaView />}
              {activeView === 'plantao' && <MedicalShiftView />}
              {activeView === 'estudos' && <StudyFocusView />}
              {activeView === 'leitura' && <ReadingView />}
              {activeView === 'humor' && <MoodAnalyticsView />}
            </motion.main>
          )}
        </AnimatePresence>

        {/* Floating Brain Dump + Cute Ghost Button */}
        <button
          type="button"
          onClick={() => setBrainDumpOpen(true)}
          aria-label="Abrir Brain Dump"
          title="Brain Dump"
          className="fixed bottom-20 md:bottom-8 right-5 md:right-8 z-40 w-14 h-14 rounded-full border shadow-lg flex items-center justify-center transition-transform active:scale-95 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{
            backgroundColor: 'var(--bg-blue-soft)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <CuteGhostIcon variant="brain" className="w-9 h-9" />
        </button>

        {/* Mobile Bottom Navigation Bar with Sliding Active Pill (<= 15% viewport height) */}
        <nav
          aria-label="Navegação móvel"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md pb-safe"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div
            className="grid h-16 items-center px-1"
            style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
          >
            {navItems.map((item) => {
              const active = !needsCheckIn && activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setForceCheckIn(false);
                    setActiveView(item.id);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className="relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-0.5 rounded-xl transition-colors"
                  style={{
                    color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="lume-mobile-nav-bg"
                      transition={{ duration: 0.2, ease: SMOOTH_EASE }}
                      className="absolute inset-0.5 rounded-xl -z-10"
                      style={{ backgroundColor: 'var(--bg-pink-soft)' }}
                    />
                  )}
                  <CuteGhostIcon variant={item.ghost} className="w-6 h-6" />
                  <span className="text-[10px] sm:text-[11px] font-medium truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Offline Status Toast */}
        {!isOnline && (
          <div
            className="fixed bottom-20 md:bottom-6 left-4 z-40 inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium shadow-md"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
            role="status"
          >
            <WifiOff className="w-4 h-4" aria-hidden="true" />
            <span>Modo offline — alterações sincronizam ao reconectar</span>
          </div>
        )}

        {/* Humanized Nudge Toast */}
        {nudgeToast && (
          <div
            className="fixed top-20 right-4 sm:right-8 z-50 max-w-sm rounded-2xl border px-4 py-3 shadow-lg text-sm font-medium flex items-center gap-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent)',
            }}
            role="status"
            aria-live="polite"
          >
            <CuteGhostIcon variant="sparkle" className="w-6 h-6 shrink-0" />
            <span>{nudgeToast}</span>
          </div>
        )}

        {/* Modals */}
        <BrainDumpModal open={brainDumpOpen} onClose={() => setBrainDumpOpen(false)} />
        <PrioritySwapModal />
        <SettingsAndDocsModal
          open={settingsOpen}
          initialTab={settingsInitialTab}
          onClose={() => setSettingsOpen(false)}
          onOpenWidgetMode={() => toggleWidgetMode(true)}
        />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CopilotProvider>
        <AuthenticatedApp />
      </CopilotProvider>
    </ErrorBoundary>
  );
}

function AuthenticatedApp() {
  const { authReady, user } = useCopilot();
  const [localGuestMode, setLocalGuestMode] = useState(() => {
    try {
      return sessionStorage.getItem('lume_local_guest') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (user) {
      setLocalGuestMode(false);
      try {
        sessionStorage.removeItem('lume_local_guest');
      } catch {
        // Ignore storage errors
      }
    }
  }, [user]);

  const handleContinueLocal = () => {
    setLocalGuestMode(true);
    try {
      sessionStorage.setItem('lume_local_guest', '1');
    } catch {
      // Ignore storage errors
    }
  };

  if (!authReady) {
    return (
      <main
        className="min-h-screen flex items-center justify-center"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-secondary)' }}
        role="status"
      >
        Verificando sua sessão...
      </main>
    );
  }

  return user || localGuestMode ? (
    <LumeShell />
  ) : (
    <GoogleLoginScreen onContinueLocal={handleContinueLocal} />
  );
}
