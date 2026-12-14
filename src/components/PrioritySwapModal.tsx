import React from 'react';
import { useCopilot } from '../lib/store';

export const PrioritySwapModal: React.FC = () => {
  const { prioritySwapCandidate, tasks, cancelPrioritySwap, confirmPrioritySwap } = useCopilot();

  if (!prioritySwapCandidate) return null;

  const currentPriorities = tasks.filter((t) => t.status === 'pending' && t.isPriority).slice(0, 3);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="priority-swap-title"
    >
      <div
        className="w-full max-w-md rounded-3xl border p-6 space-y-5 shadow-xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="space-y-1.5">
          <h2 id="priority-swap-title" className="text-xl font-semibold font-display">
            Qual das três deixa de ser prioridade?
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Para proteger seu foco contra sobrecarga, hoje mantemos no máximo 3 prioridades. Escolha qual sai para dar lugar a "{prioritySwapCandidate.title}".
          </p>
        </div>

        <div className="space-y-2.5">
          {currentPriorities.map((task) => (
            <button
              key={task.id}
              type="button"
              onClick={() => void confirmPrioritySwap(task.id)}
              className="w-full text-left rounded-xl border px-4 py-3.5 min-h-[48px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              Substituir: {task.title}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={cancelPrioritySwap}
          className="w-full rounded-xl py-2.5 min-h-[44px] text-sm font-medium border"
          style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
        >
          Manter as 3 atuais
        </button>
      </div>
    </div>
  );
};
