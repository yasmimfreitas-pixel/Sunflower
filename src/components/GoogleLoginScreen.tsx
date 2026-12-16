import React, { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { useCopilot } from '../lib/store';
import { CuteGhostIcon } from './GhostIcons';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleLoginScreenProps {
  onContinueLocal?: () => void;
}

export const GoogleLoginScreen: React.FC<GoogleLoginScreenProps> = ({ onContinueLocal }) => {
  const { authError, signInWithGoogle } = useCopilot();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [copiedOrigin, setCopiedOrigin] = useState(false);

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const isEmbedded =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const handleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCopyOrigin = async () => {
    if (!currentOrigin) return;
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setCopiedOrigin(true);
      setTimeout(() => setCopiedOrigin(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <main
      className="min-h-screen flex items-center justify-center px-5 py-10"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <section
        className="w-full max-w-md rounded-3xl border p-8 sm:p-10 text-center space-y-6 shadow-sm"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
        aria-labelledby="login-title"
      >
        <CuteGhostIcon variant="daisy" className="w-16 h-16 mx-auto" />
        <div className="space-y-2">
          <p className="text-sm font-semibold tracking-[0.2em] uppercase" style={{ color: 'var(--accent-text)' }}>
            Lumi
          </p>
          <h1 id="login-title" className="text-2xl sm:text-3xl font-semibold font-display">
            Entre para começar
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Acesse sua conta Google para abrir seu espaço e sincronizar seus dados com segurança.
          </p>
        </div>
        <div className="flex flex-col items-center gap-3">
          <GoogleSignInButton
            onClick={() => void handleSignIn()}
            disabled={isSigningIn}
            label={isSigningIn ? 'Conectando...' : 'Continuar com Google'}
          />
          {authError && (
            <div
              className="w-full rounded-2xl border p-3.5 text-left space-y-2"
              style={{
                backgroundColor: 'var(--bg-pink-soft)',
                borderColor: 'var(--border-hairline)',
              }}
              role="alert"
            >
              <p className="text-xs sm:text-sm text-red-700 dark:text-red-300 leading-relaxed">
                {authError}
              </p>
              {currentOrigin && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <code className="text-[11px] font-mono truncate opacity-80">
                    {currentOrigin}
                  </code>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyOrigin()}
                      className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      {copiedOrigin ? (
                        <Check className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      )}
                      {copiedOrigin ? 'Copiado' : 'Copiar origem'}
                    </button>
                    {isEmbedded && (
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium shrink-0"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        Abrir em nova aba
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          {onContinueLocal && (
            <button
              type="button"
              onClick={onContinueLocal}
              className="mt-1 text-xs underline decoration-dotted underline-offset-4 min-h-[36px] px-3 rounded-lg hover:opacity-80"
              style={{ color: 'var(--text-secondary)' }}
            >
              Continuar neste dispositivo sem conta
            </button>
          )}
        </div>
      </section>
    </main>
  );
};
