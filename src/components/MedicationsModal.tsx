import React, { useEffect, useMemo, useState } from 'react';
import { Check, Clock, Pencil, Plus, Repeat, Trash2, X } from 'lucide-react';
import { getTodayDateKey, isMedicationScheduledForDate, useCopilot } from '../lib/store';
import {
  BLUEPRINT_LIMITS,
  type MedicationRepeatMode,
  type PersonalMedication,
} from '../types/app';
import { CuteGhostIcon } from './GhostIcons';

interface MedicationsModalProps {
  open: boolean;
  onClose: () => void;
}

const WEEKDAY_OPTIONS: Array<{ value: number; short: string }> = [
  { value: 0, short: 'Dom' },
  { value: 1, short: 'Seg' },
  { value: 2, short: 'Ter' },
  { value: 3, short: 'Qua' },
  { value: 4, short: 'Qui' },
  { value: 5, short: 'Sex' },
  { value: 6, short: 'Sáb' },
];

const REPEAT_MODES: Array<{ value: MedicationRepeatMode; label: string; hint: string }> = [
  { value: 'daily', label: 'Todos os dias', hint: 'Aparece todo dia' },
  { value: 'weekdays', label: 'Dias da semana', hint: 'Escolha os dias' },
  { value: 'interval', label: 'A cada X dias', hint: 'Ciclo automático' },
  { value: 'as_needed', label: 'Se necessário (SOS)', hint: 'Sem cobrança diária' },
];

const INTERVAL_PRESETS = [2, 3, 7, 14, 30];

export function formatMedicationRepeatLabel(med: PersonalMedication): string {
  const mode = med.repeatMode || 'daily';
  if (mode === 'daily') return 'Todos os dias';
  if (mode === 'as_needed') return 'Se necessário (SOS)';
  if (mode === 'weekdays') {
    const days = med.repeatDays || [];
    if (days.length === 0 || days.length === 7) return 'Todos os dias';
    return days
      .map((d) => WEEKDAY_OPTIONS.find((w) => w.value === d)?.short)
      .filter(Boolean)
      .join(', ');
  }
  if (mode === 'interval') {
    const n = Math.max(2, med.intervalDays || 2);
    return `A cada ${n} dias`;
  }
  return 'Todos os dias';
}

export const MedicationsModal: React.FC<MedicationsModalProps> = ({ open, onClose }) => {
  const {
    medications,
    todayLog,
    addMedication,
    updateMedication,
    deleteMedication,
    toggleMedicationTakenToday,
    toggleHabit,
  } = useCopilot();

  const todayKey = getTodayDateKey();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [time, setTime] = useState('08:00');
  const [note, setNote] = useState('');
  const [repeatMode, setRepeatMode] = useState<MedicationRepeatMode>('daily');
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 3, 5]);
  const [intervalDays, setIntervalDays] = useState<number>(2);
  const [startDate, setStartDate] = useState<string>(todayKey);
  const [showForm, setShowForm] = useState(medications.length === 0);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setTime('08:00');
    setNote('');
    setRepeatMode('daily');
    setRepeatDays([1, 3, 5]);
    setIntervalDays(2);
    setStartDate(todayKey);
  };

  useEffect(() => {
    if (open) {
      setShowForm(medications.length === 0);
      if (medications.length === 0) {
        resetForm();
      }
    }
  }, [open, medications.length]);

  const { scheduledToday, otherDays, asNeeded } = useMemo(() => {
    const todayList: PersonalMedication[] = [];
    const otherList: PersonalMedication[] = [];
    const sosList: PersonalMedication[] = [];
    for (const med of medications) {
      if (med.repeatMode === 'as_needed') {
        sosList.push(med);
      } else if (isMedicationScheduledForDate(med, todayKey)) {
        todayList.push(med);
      } else {
        otherList.push(med);
      }
    }
    return { scheduledToday: todayList, otherDays: otherList, asNeeded: sosList };
  }, [medications, todayKey]);

  if (!open) return null;

  const takenIds = todayLog.medicationsTaken || [];
  const takenScheduledCount = scheduledToday.filter((m) => takenIds.includes(m.id)).length;

  const startEdit = (med: PersonalMedication) => {
    setEditingId(med.id);
    setName(med.name);
    setTime(med.time || '08:00');
    setNote(med.note || '');
    setRepeatMode(med.repeatMode || 'daily');
    setRepeatDays(
      Array.isArray(med.repeatDays) && med.repeatDays.length > 0 ? med.repeatDays : [1, 3, 5]
    );
    setIntervalDays(med.intervalDays || 2);
    setStartDate(med.startDate || todayKey);
    setShowForm(true);
  };

  const toggleWeekday = (day: number) => {
    setRepeatDays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev;
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name,
      time,
      note,
      repeatMode,
      repeatDays: repeatMode === 'weekdays' ? repeatDays : [],
      intervalDays,
      startDate,
    };
    if (editingId) {
      await updateMedication(editingId, payload);
    } else {
      await addMedication(payload);
    }
    resetForm();
    setShowForm(false);
  };

  const renderMedRow = (med: PersonalMedication, dimmed = false) => {
    const taken = takenIds.includes(med.id);
    const repeatLabel = formatMedicationRepeatLabel(med);
    return (
      <div
        key={med.id}
        className="rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-2.5 transition-colors"
        style={{
          borderColor: taken ? 'var(--accent)' : 'var(--border-hairline)',
          backgroundColor: taken ? 'var(--accent-soft)' : 'var(--bg-canvas)',
          opacity: dimmed && !taken ? 0.8 : 1,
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

          <div className="min-w-0 flex-1 space-y-0.5">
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
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="inline-flex items-center gap-1 text-[11px] rounded-md border px-1.5 py-0.5"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Repeat className="w-2.5 h-2.5" aria-hidden="true" />
                {repeatLabel}
              </span>
              {med.note && (
                <span className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                  {med.note}
                </span>
              )}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => startEdit(med)}
            className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[38px] min-w-[38px] flex items-center justify-center"
            aria-label={`Editar ${med.name}`}
          >
            <Pencil className="w-4 h-4 opacity-60" />
          </button>
          <button
            type="button"
            onClick={() => void deleteMedication(med.id)}
            className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[38px] min-w-[38px] flex items-center justify-center"
            aria-label={`Remover ${med.name}`}
          >
            <Trash2 className="w-4 h-4 opacity-60" />
          </button>
        </div>
      </div>
    );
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
                ? 'Adicione seus horários e repetições automáticas.'
                : scheduledToday.length > 0
                ? `${takenScheduledCount} de ${scheduledToday.length} programados para hoje`
                : 'Nenhum remédio obrigatório para hoje.'}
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

        {/* Saved personal medications grouped by today's schedule */}
        {medications.length > 0 && (
          <div className="space-y-4">
            {scheduledToday.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-text)' }}>
                  Para hoje
                </h3>
                <div className="space-y-2">{scheduledToday.map((m) => renderMedRow(m))}</div>
              </div>
            )}

            {asNeeded.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  Se necessário (SOS)
                </h3>
                <div className="space-y-2">{asNeeded.map((m) => renderMedRow(m))}</div>
              </div>
            )}

            {otherDays.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  Programados para outros dias
                </h3>
                <div className="space-y-2">{otherDays.map((m) => renderMedRow(m, true))}</div>
              </div>
            )}
          </div>
        )}

        {/* Add / Edit medication form */}
        {showForm ? (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="rounded-2xl border p-4 space-y-3.5"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">
                {editingId ? 'Editar remédio e repetição' : 'Novo remédio'}
              </span>
            </div>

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

            {/* Repeat options */}
            <div className="space-y-2">
              <span className="text-xs font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                Repetir automaticamente
              </span>
              <div className="grid grid-cols-2 gap-2">
                {REPEAT_MODES.map((opt) => {
                  const active = repeatMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRepeatMode(opt.value)}
                      className="rounded-xl border px-3 py-2 text-left transition-colors"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                        backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      }}
                    >
                      <div
                        className="text-xs font-medium"
                        style={{ color: active ? 'var(--accent-text)' : 'var(--text-primary)' }}
                      >
                        {opt.label}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {opt.hint}
                      </div>
                    </button>
                  );
                })}
              </div>

              {repeatMode === 'weekdays' && (
                <div className="pt-1 space-y-1.5">
                  <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Selecione os dias da semana:
                  </span>
                  <div className="grid grid-cols-7 gap-1">
                    {WEEKDAY_OPTIONS.map((w) => {
                      const active = repeatDays.includes(w.value);
                      return (
                        <button
                          key={w.value}
                          type="button"
                          onClick={() => toggleWeekday(w.value)}
                          aria-pressed={active}
                          className="rounded-lg border py-2 text-xs font-medium transition-colors"
                          style={{
                            borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                            backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                            color: active ? 'var(--accent-fg)' : 'var(--text-secondary)',
                          }}
                        >
                          {w.short}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {repeatMode === 'interval' && (
                <div className="pt-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {INTERVAL_PRESETS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setIntervalDays(n)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={{
                          borderColor: intervalDays === n ? 'var(--accent)' : 'var(--border-hairline)',
                          backgroundColor: intervalDays === n ? 'var(--accent)' : 'var(--bg-surface)',
                          color: intervalDays === n ? 'var(--accent-fg)' : 'var(--text-primary)',
                        }}
                      >
                        {n} dias
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        Intervalo (dias)
                      </span>
                      <input
                        type="number"
                        min={BLUEPRINT_LIMITS.MED_INTERVAL_MIN}
                        max={BLUEPRINT_LIMITS.MED_INTERVAL_MAX}
                        value={intervalDays}
                        onChange={(e) =>
                          setIntervalDays(
                            Math.max(
                              BLUEPRINT_LIMITS.MED_INTERVAL_MIN,
                              Math.min(
                                BLUEPRINT_LIMITS.MED_INTERVAL_MAX,
                                Math.round(Number(e.target.value) || 2)
                              )
                            )
                          )
                        }
                        className="w-full rounded-xl border px-3 py-2 text-xs font-mono tabular-nums"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        A partir de
                      </span>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value || todayKey)}
                        className="w-full rounded-xl border px-3 py-2 text-xs font-mono"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      />
                    </label>
                  </div>
                </div>
              )}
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
              {(medications.length > 0 || editingId) && (
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowForm(false);
                  }}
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
                {editingId ? 'Salvar alterações' : 'Salvar remédio'}
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 min-h-[44px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Adicionar remédio e repetição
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

