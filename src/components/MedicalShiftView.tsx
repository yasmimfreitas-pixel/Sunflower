import React, { useEffect, useState } from 'react';
import { Check, Plus, Share2, Trash2 } from 'lucide-react';
import { useCopilot } from '../lib/store';
import { BLUEPRINT_LIMITS, type ShiftChecklistMap, type ShiftPatientSlot } from '../types/app';
import { CuteGhostIcon } from './GhostIcons';

const SHIFT_CHECKLIST_ITEMS: Array<{ key: keyof ShiftChecklistMap; label: string }> = [
  { key: 'evolutions', label: 'Evoluções' },
  { key: 'prescriptions', label: 'Prescrições' },
  { key: 'reevaluations', label: 'Reavaliações' },
  { key: 'exams', label: 'Exames' },
  { key: 'discharges', label: 'Altas' },
  { key: 'pendings', label: 'Pendências' },
  { key: 'transfers', label: 'Transferências' },
  { key: 'recipes', label: 'Receitas' },
];

interface ShiftBedCardProps {
  slot: ShiftPatientSlot;
  onToggleChecklist: (slotId: string, key: keyof ShiftChecklistMap) => Promise<void>;
  onSaveNotes: (slotId: string, pendingNotes: string) => Promise<void>;
  onCompleteShift: (slotId: string) => Promise<void>;
  onDelete: (slotId: string) => Promise<void>;
}

const ShiftBedCard: React.FC<ShiftBedCardProps> = ({
  slot,
  onToggleChecklist,
  onSaveNotes,
  onCompleteShift,
  onDelete,
}) => {
  const [draftNotes, setDraftNotes] = useState(slot.pendingNotes || '');
  const [isFocused, setIsFocused] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraftNotes(slot.pendingNotes || '');
    }
  }, [slot.pendingNotes, isFocused]);

  const savedValue = (slot.pendingNotes || '').trim();
  const isDirty = draftNotes.trim() !== savedValue;

  const handlePersistNotes = async () => {
    const trimmed = draftNotes.trim().slice(0, BLUEPRINT_LIMITS.SLOT_NOTES_MAX);
    if (trimmed === savedValue) return;
    await onSaveNotes(slot.id, trimmed);
    setDraftNotes(trimmed);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  };

  const doneCount = Object.values(slot.checklist).filter(Boolean).length;

  return (
    <article
      className="rounded-2xl border p-5 space-y-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold font-display">{slot.label}</h2>
          <p className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {slot.sector || 'Plantão'} · {doneCount}/8 itens
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onDelete(slot.id)}
          className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[40px] min-w-[40px] flex items-center justify-center"
          aria-label={`Remover ${slot.label}`}
        >
          <Trash2 className="w-4 h-4 opacity-60" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {SHIFT_CHECKLIST_ITEMS.map((item) => {
          const checked = slot.checklist[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => void onToggleChecklist(slot.id, item.key)}
              aria-pressed={checked}
              className="flex items-center gap-2.5 rounded-xl border px-3 py-2.5 min-h-[44px] text-left text-sm transition-colors"
              style={{
                borderColor: checked ? 'var(--accent)' : 'var(--border-hairline)',
                backgroundColor: checked ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              <span
                className="w-4 h-4 rounded border flex items-center justify-center shrink-0"
                style={{
                  borderColor: checked ? 'var(--accent)' : 'var(--border-hairline)',
                  backgroundColor: checked ? 'var(--accent)' : 'transparent',
                  color: 'var(--accent-fg)',
                }}
              >
                {checked && <Check className="w-3 h-3" aria-hidden="true" />}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Dedicated free-text pending notes per bed (zero PII) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`bed-notes-${slot.id}`}
            className="text-xs font-medium"
            style={{ color: 'var(--text-secondary)' }}
          >
            Pendências do leito (sem dados do paciente)
          </label>
          <div className="flex items-center gap-2">
            {justSaved && (
              <span className="text-[11px] font-medium" style={{ color: 'var(--accent-text)' }}>
                Salvo
              </span>
            )}
            {isDirty && (
              <button
                type="button"
                onClick={() => void handlePersistNotes()}
                className="text-xs font-medium px-2.5 py-1 rounded-lg transition-colors"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-text)',
                }}
              >
                Salvar nota
              </button>
            )}
          </div>
        </div>
        <textarea
          id={`bed-notes-${slot.id}`}
          rows={2}
          value={draftNotes}
          maxLength={BLUEPRINT_LIMITS.SLOT_NOTES_MAX}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            void handlePersistNotes();
          }}
          onChange={(e) => setDraftNotes(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              void handlePersistNotes();
            }
          }}
          placeholder="Ex.: Checar resultado de exames às 16h; confirmar alta..."
          className="w-full rounded-xl border px-3.5 py-2.5 text-sm resize-y min-h-[68px]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: isDirty ? 'var(--accent)' : 'var(--border-hairline)',
          }}
        />
      </div>

      <button
        type="button"
        disabled={slot.shiftCompleted}
        onClick={() => void onCompleteShift(slot.id)}
        className="w-full rounded-xl py-2.5 px-4 min-h-[44px] text-sm font-medium border transition-colors disabled:opacity-60"
        style={{
          backgroundColor: slot.shiftCompleted ? 'var(--bg-subtle)' : 'var(--accent)',
          color: slot.shiftCompleted ? 'var(--text-secondary)' : 'var(--accent-fg)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {slot.shiftCompleted ? 'Concluído neste plantão' : 'Concluir tudo (+100 XP)'}
      </button>
    </article>
  );
};

export const MedicalShiftView: React.FC = () => {
  const {
    shiftPatients,
    addShiftPatient,
    updateShiftPatientNotes,
    toggleShiftChecklistItem,
    completePatientShift,
    deleteShiftPatient,
  } = useCopilot();

  const [showAddForm, setShowAddForm] = useState(false);
  const [slotLabel, setSlotLabel] = useState('');
  const [slotSector, setSlotSector] = useState('Enfermaria');
  const [slotNotes, setSlotNotes] = useState('');
  const [shareMessage, setShareMessage] = useState('');
  const [shareError, setShareError] = useState('');

  const handleShare = async () => {
    const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date());
    const slotsText = shiftPatients.length
      ? shiftPatients
          .map((slot) => {
            const checklist = SHIFT_CHECKLIST_ITEMS.map(
              (item) => `${item.label}: ${slot.checklist[item.key] ? 'concluído' : 'pendente'}`
            ).join(' · ');
            const notes = slot.pendingNotes?.trim();
            return [
              `${slot.label} — ${slot.sector || 'Plantão'}`,
              checklist,
              ...(notes ? [`Pendências: ${notes}`] : []),
            ].join('\n');
          })
          .join('\n\n')
      : 'Nenhum leito adicionado neste plantão.';
    const text = `Resumo do plantão — ${date}\n\n${slotsText}`;

    setShareMessage('');
    setShareError('');
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Resumo do plantão', text });
        setShareMessage('Resumo compartilhado.');
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setShareMessage('Resumo copiado para a área de transferência.');
      } else {
        throw new Error('Este navegador não oferece compartilhamento nem acesso à área de transferência.');
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setShareError(error instanceof Error ? error.message : 'Não foi possível compartilhar o resumo.');
    }
  };

  const handleAddPatientSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = slotLabel.trim() || `Leito ${String(shiftPatients.length + 1).padStart(2, '0')}`;
    await addShiftPatient(label, slotSector, slotNotes);
    setSlotLabel('');
    setSlotNotes('');
    setShowAddForm(false);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-8 py-6 sm:py-10 space-y-6 pb-28 md:pb-12">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold font-display inline-flex items-center gap-2.5">
            <CuteGhostIcon variant="shift" className="w-8 h-8 shrink-0" />
            Modo Plantão Médico
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Organização anônima de tarefas do plantão (sem dados identificáveis de pacientes · LGPD).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 min-h-[44px] text-sm font-medium whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            Compartilhar texto
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 min-h-[44px] text-sm font-medium whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Adicionar paciente
          </button>
        </div>
      </header>

      {shareMessage && (
        <p className="text-sm" style={{ color: 'var(--accent-text)' }} role="status">
          {shareMessage}
        </p>
      )}
      {shareError && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {shareError}
        </p>
      )}

      {showAddForm && (
        <form
          onSubmit={(e) => void handleAddPatientSlot(e)}
          className="rounded-2xl border p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Identificador anônimo (sem nome)
              </span>
              <input
                type="text"
                value={slotLabel}
                onChange={(e) => setSlotLabel(e.target.value)}
                placeholder={`Leito ${String(shiftPatients.length + 1).padStart(2, '0')}`}
                maxLength={BLUEPRINT_LIMITS.SLOT_LABEL_MAX}
                className="w-full rounded-xl border px-4 py-2.5 text-base"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Setor
              </span>
              <input
                type="text"
                value={slotSector}
                onChange={(e) => setSlotSector(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.SLOT_SECTOR_MAX}
                className="w-full rounded-xl border px-4 py-2.5 text-base"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Pendências iniciais (opcional, sem dados do paciente)
            </span>
            <textarea
              rows={2}
              value={slotNotes}
              onChange={(e) => setSlotNotes(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.SLOT_NOTES_MAX}
              placeholder="Ex.: Reavaliar dor às 15h; acompanhar parecer..."
              className="w-full rounded-xl border px-4 py-2.5 text-sm resize-y"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl px-4 py-2 min-h-[40px] text-sm"
              style={{ color: 'var(--text-secondary)' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl px-5 py-2 min-h-[40px] text-sm font-medium"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              Adicionar leito
            </button>
          </div>
        </form>
      )}

      {shiftPatients.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <CuteGhostIcon variant="shift" className="w-12 h-12 mx-auto" />
          <p className="text-base font-medium">Nenhum leito adicionado neste plantão.</p>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Toque em "Adicionar paciente" para acompanhar evoluções, prescrições e pendências sem esquecer nada.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {shiftPatients.map((slot) => (
            <ShiftBedCard
              key={slot.id}
              slot={slot}
              onToggleChecklist={toggleShiftChecklistItem}
              onSaveNotes={updateShiftPatientNotes}
              onCompleteShift={completePatientShift}
              onDelete={deleteShiftPatient}
            />
          ))}
        </div>
      )}
    </div>
  );
};
