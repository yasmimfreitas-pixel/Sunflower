import React, { useState } from 'react';
import { useCopilot } from '../lib/store';
import { CuteGhostIcon } from './GhostIcons';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleLoginScreenProps {
  onContinueLocal?: () => void;
}

export const GoogleLoginScreen: React.FC<GoogleLoginScreenProps> = ({ onContinueLocal }) => {
  const { authError, signInWithGoogle } = useCopilot();
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setIsSigningIn(false);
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
            Lume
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
            <p className="text-sm text-red-600 dark:text-red-400 leading-relaxed" role="alert">
              {authError}
            </p>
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
