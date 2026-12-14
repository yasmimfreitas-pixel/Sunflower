import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useCopilot } from '../lib/store';
import { CuteGhostIcon } from './GhostIcons';

const STUDY_DURATIONS = [15, 25, 45, 60] as const;

export const StudyFocusView: React.FC = () => {
  const { profile, recordFocusSession } = useCopilot();
  const [selectedMinutes, setSelectedMinutes] = useState<15 | 25 | 45 | 60>(
    profile.settings.focusMinutes || 25
  );
  const [topic, setTopic] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(selectedMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setFinished(true);
          void recordFocusSession(selectedMinutes, false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, selectedMinutes, recordFocusSession]);

  const chooseDuration = (mins: 15 | 25 | 45 | 60) => {
    setIsRunning(false);
    setFinished(false);
    setSelectedMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const progressRatio = 1 - secondsLeft / (selectedMinutes * 60);
  const minsStr = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsStr = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-8 py-8 sm:py-12 pb-28 md:pb-12">
      <section
        aria-labelledby="study-title"
        className="rounded-3xl border p-6 sm:p-10 space-y-8 text-center"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-sm" style={{ color: 'var(--accent-text)' }}>
            <CuteGhostIcon variant="study" className="w-7 h-7" />
            <span>Modo Foco de Estudos</span>
          </div>
          <h1 id="study-title" className="text-2xl sm:text-3xl font-semibold font-display">
            Um bloco calmo de estudo
          </h1>
          <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
            {profile.settings.studyRoutineNote || 'Escolha uma duração confortável e foque apenas nela.'}
          </p>
        </div>

        {/* Duration selector */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {STUDY_DURATIONS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => chooseDuration(mins)}
              className="rounded-xl border px-4 py-2.5 min-h-[44px] text-sm font-medium tabular-nums transition-colors"
              style={{
                backgroundColor: selectedMinutes === mins ? 'var(--accent)' : 'var(--bg-canvas)',
                color: selectedMinutes === mins ? 'var(--accent-fg)' : 'var(--text-primary)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {mins} min
            </button>
          ))}
        </div>

        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Tema opcional (ex.: Protocolo de sepse neonatal)"
          maxLength={120}
          className="w-full max-w-md mx-auto block rounded-xl border px-4 py-3 text-center text-base"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        />

        {finished ? (
          <div
            className="rounded-2xl border p-6 space-y-3 max-w-md mx-auto"
            style={{
              backgroundColor: 'var(--pink-soft)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <CuteGhostIcon variant="excellent" className="w-12 h-12 mx-auto" />
            <h2 className="text-xl font-semibold font-display">
              Parabéns! Bloco concluído.
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Você dedicou {selectedMinutes} minutos com presença{topic ? ` em "${topic}"` : ''}. Feche o livro por agora e permita-se descansar.
            </p>
            <button
              type="button"
              onClick={() => chooseDuration(selectedMinutes)}
              className="mt-2 rounded-xl border px-4 py-2 min-h-[44px] text-sm font-medium"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              Voltar ao relógio
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Simple visual countdown */}
            <div className="space-y-3">
              <div className="text-5xl sm:text-6xl font-semibold font-mono tabular-nums tracking-tight">
                {minsStr}:{secsStr}
              </div>
              <div
                className="h-2 max-w-xs mx-auto rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round(progressRatio * 100)}%`,
                    backgroundColor: 'var(--accent)',
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsRunning((r) => !r)}
                className="inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 min-h-[48px] text-base font-medium"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                {isRunning ? 'Pausar' : 'Iniciar bloco'}
              </button>
              <button
                type="button"
                onClick={() => chooseDuration(selectedMinutes)}
                className="inline-flex items-center justify-center rounded-2xl border p-3.5 min-h-[48px] min-w-[48px]"
                style={{ borderColor: 'var(--border-hairline)' }}
                aria-label="Reiniciar tempo"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
