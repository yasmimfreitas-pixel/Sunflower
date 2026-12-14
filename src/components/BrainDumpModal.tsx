import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { useCopilot } from '../lib/store';
import type { TaskEnergyLevel } from '../types/app';
import { CuteGhostIcon } from './GhostIcons';

export const BrainDumpModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const {
    brainDumps,
    tasks,
    todayLog,
    addBrainDump,
    markBrainDumpsProcessed,
    deleteBrainDump,
    addTask,
    showNudge,
  } = useCopilot();

  const [input, setInput] = useState('');
  const [organizing, setOrganizing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  if (!open) return null;

  const unprocessed = brainDumps.filter((d) => !d.processed);

  const handleSaveThought = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    await addBrainDump(input);
    setInput('');
  };

  const handleOrganizeWithAi = async () => {
    if (unprocessed.length === 0) return;
    setOrganizing(true);
    setAiError(null);
    try {
      const priorityCount = tasks.filter((t) => t.status === 'pending' && t.isPriority).length;
      const res = await fetch('/api/ai/organize-dump', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dumps: unprocessed.map((d) => d.content),
          energyLevel: todayLog.energyCheckIn || 'normal',
          currentPriorityCount: priorityCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao organizar Brain Dump');

      const generated = Array.isArray(data.tasks) ? data.tasks : [];
      for (const item of generated as Array<{
        title: string;
        estimatedMinutes?: number;
        energyLevel?: TaskEnergyLevel;
        isOptional?: boolean;
        suggestPriority?: boolean;
      }>) {
        await addTask({
          title: item.title,
          estimatedMinutes: item.estimatedMinutes || 20,
          energyLevel: item.energyLevel || 'medium',
          isOptional: Boolean(item.isOptional),
          isPriority: Boolean(item.suggestPriority) && priorityCount < 3,
        });
      }

      await markBrainDumpsProcessed(unprocessed.map((d) => d.id));
      showNudge(data.supportiveMessage || 'Pensamentos organizados com calma.');
      onClose();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erro ao organizar com IA.');
    } finally {
      setOrganizing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="braindump-title"
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border p-6 space-y-5 max-h-[85vh] overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <CuteGhostIcon variant="brain" className="w-9 h-9 shrink-0" />
            <div>
              <h2 id="braindump-title" className="text-xl font-semibold font-display">
                Brain Dump
              </h2>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Esvazie a mente sem precisar categorizar nem definir data.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Fechar Brain Dump"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSaveThought(e)} className="space-y-3">
          <textarea
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="O que veio à cabeça agora? Digite e solte..."
            maxLength={500}
            className="w-full rounded-2xl border p-4 text-base resize-none focus:outline-none focus:ring-2"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-xl px-5 py-2.5 min-h-[44px] text-sm font-medium"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Guardar pensamento
            </button>
          </div>
        </form>

        <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">
              Notas soltas ({unprocessed.length})
            </span>
            {unprocessed.length > 0 && (
              <button
                type="button"
                disabled={organizing}
                onClick={() => void handleOrganizeWithAi()}
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 min-h-[44px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <CuteGhostIcon variant="sparkle" className="w-5 h-5" />
                {organizing ? 'Organizando...' : 'Organizar com Copiloto IA'}
              </button>
            )}
          </div>

          {aiError && (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {aiError}
            </p>
          )}

          {unprocessed.length === 0 ? (
            <p className="text-sm py-3" style={{ color: 'var(--text-secondary)' }}>
              Sua mente está livre no momento. Sempre que surgir algo, toque no + para soltar aqui.
            </p>
          ) : (
            <ul className="space-y-2">
              {unprocessed.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <span className="leading-relaxed">{item.content}</span>
                  <button
                    type="button"
                    onClick={() => void deleteBrainDump(item.id)}
                    className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
                    aria-label="Remover nota"
                  >
                    <Trash2 className="w-4 h-4 opacity-60" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
