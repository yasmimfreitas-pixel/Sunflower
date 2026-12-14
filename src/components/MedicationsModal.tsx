import React, { useEffect, useState } from 'react';
import { Check, Clock, Plus, Trash2, X } from 'lucide-react';
import { useCopilot } from '../lib/store';
import { BLUEPRINT_LIMITS } from '../types/app';
import { CuteGhostIcon } from './GhostIcons';

interface MedicationsModalProps {
  open: boolean;
  onClose: () => void;
}

export const MedicationsModal: React.FC<MedicationsModalProps> = ({ open, onClose }) => {
  const {
    medications,
    todayLog,
    addMedication,
    deleteMedication,
    toggleMedicationTakenToday,
    toggleHabit,
  } = useCopilot();

  const [name, setName] = useState('');
  const [time, setTime] = useState('08:00');
  const [note, setNote] = useState('');
  const [showForm, setShowForm] = useState(medications.length === 0);

  useEffect(() => {
    if (open) {
      setShowForm(medications.length === 0);
    }
  }, [open, medications.length]);

  if (!open) return null;

  const takenIds = todayLog.medicationsTaken || [];
  const takenCount = medications.filter((m) => takenIds.includes(m.id)).length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addMedication({ name, time, note });
    setName('');
    setNote('');
    setShowForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="meds-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-3xl border p-6 sm:p-7 shadow-2xl space-y-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="meds-modal-title"
              className="text-xl font-semibold font-display inline-flex items-center gap-2.5"
            >
              <CuteGhostIcon variant="pill" className="w-8 h-8 shrink-0" />
              Meus Remédios
            </h2>
            <p className="text-sm tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              {medications.length === 0
                ? 'Adicione seus horários pessoais para não esquecer.'
                : `${takenCount} de ${medications.length} marcados hoje`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            aria-label="Fechar lista de remédios"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Saved personal medications list */}
        {medications.length > 0 && (
          <div className="space-y-2.5">
            {medications.map((med) => {
              const taken = takenIds.includes(med.id);
              return (
                <div
                  key={med.id}
                  className="rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-3 transition-colors"
                  style={{
                    borderColor: taken ? 'var(--accent)' : 'var(--border-hairline)',
                    backgroundColor: taken ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => void toggleMedicationTakenToday(med.id)}
                    aria-pressed={taken}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[40px]"
                  >
                    <span
                      className="w-6 h-6 rounded-lg border flex items-center justify-center shrink-0"
                      style={{
                        borderColor: taken ? 'var(--accent)' : 'var(--border-hairline)',
                        backgroundColor: taken ? 'var(--accent)' : 'var(--bg-surface)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      {taken && <Check className="w-4 h-4" aria-hidden="true" />}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-base font-medium truncate ${
                            taken ? 'line-through opacity-75' : ''
                          }`}
                        >
                          {med.name}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 text-xs font-mono tabular-nums"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {med.time}
                        </span>
                      </div>
                      {med.note && (
                        <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                          {med.note}
                        </p>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => void deleteMedication(med.id)}
                    className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
                    aria-label={`Remover ${med.name}`}
                  >
                    <Trash2 className="w-4 h-4 opacity-60" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Add medication form */}
        {showForm ? (
          <form
            onSubmit={(e) => void handleAdd(e)}
            className="rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 block space-y-1">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Nome do remédio
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.MED_NAME_MAX}
                  placeholder="Ex.: Vitamina D"
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                  autoFocus
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Horário
                </span>
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2.5 text-sm font-mono tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Lembrete opcional
              </span>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.MED_NOTE_MAX}
                placeholder="Ex.: Tomar após o café da manhã"
                className="w-full rounded-xl border px-3.5 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>

            <div className="flex justify-end gap-2 pt-1">
              {medications.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-xl px-3.5 py-2 min-h-[40px] text-xs"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                className="rounded-xl px-4 py-2 min-h-[40px] text-xs font-medium"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
              >
                Salvar remédio
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 min-h-[44px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Adicionar remédio e horário
          </button>
        )}

        {/* Fallback quick toggle when no scheduled meds are saved */}
        {medications.length === 0 && (
          <div className="pt-1 flex justify-between items-center gap-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Ou marque apenas o hábito de hoje:
            </span>
            <button
              type="button"
              onClick={() => void toggleHabit('medication')}
              className="rounded-xl px-3.5 py-2 min-h-[40px] text-xs font-medium"
              style={{
                backgroundColor: todayLog.habits.medication ? 'var(--accent)' : 'var(--bg-subtle)',
                color: todayLog.habits.medication ? 'var(--accent-fg)' : 'var(--text-primary)',
              }}
            >
              {todayLog.habits.medication ? 'Remédios marcados ✓' : 'Marcar como tomado'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
