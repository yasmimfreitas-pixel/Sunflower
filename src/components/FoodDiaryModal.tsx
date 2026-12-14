import React, { useEffect, useState } from 'react';
import { Clock, Plus, Trash2, Utensils, X } from 'lucide-react';
import { useCopilot } from '../lib/store';
import { BLUEPRINT_LIMITS, type MealType } from '../types/app';
import { CuteGhostIcon } from './GhostIcons';

interface FoodDiaryModalProps {
  open: boolean;
  onClose: () => void;
}

export const MEAL_TYPE_OPTIONS: Array<{ value: MealType; label: string }> = [
  { value: 'breakfast', label: 'Café da manhã' },
  { value: 'lunch', label: 'Almoço' },
  { value: 'snack', label: 'Lanche' },
  { value: 'dinner', label: 'Jantar' },
  { value: 'supper', label: 'Ceia' },
];

export function getMealTypeLabel(type: MealType): string {
  return MEAL_TYPE_OPTIONS.find((m) => m.value === type)?.label || 'Refeição';
}

function getDefaultTimeString(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function getDefaultMealType(): MealType {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 18) return 'snack';
  if (h < 22) return 'dinner';
  return 'supper';
}

export const FoodDiaryModal: React.FC<FoodDiaryModalProps> = ({ open, onClose }) => {
  const { foodEntries, todayLog, addFoodEntry, deleteFoodEntry, toggleHabit } = useCopilot();

  const [mealType, setMealType] = useState<MealType>(getDefaultMealType);
  const [time, setTime] = useState<string>(getDefaultTimeString);
  const [description, setDescription] = useState('');
  const [showForm, setShowForm] = useState(foodEntries.length === 0);

  useEffect(() => {
    if (open) {
      setShowForm(foodEntries.length === 0);
      setMealType(getDefaultMealType());
      setTime(getDefaultTimeString());
    }
  }, [open, foodEntries.length]);

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    await addFoodEntry({ mealType, description, time });
    setDescription('');
    setTime(getDefaultTimeString());
    setShowForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="food-modal-title"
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
              id="food-modal-title"
              className="text-xl font-semibold font-display inline-flex items-center gap-2.5"
            >
              <CuteGhostIcon variant="food" className="w-8 h-8 shrink-0" />
              Diário Alimentar
            </h2>
            <p className="text-sm tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              {foodEntries.length === 0
                ? 'Registre suas refeições de hoje sem pressão ou calorias.'
                : `${foodEntries.length} ${
                    foodEntries.length === 1 ? 'refeição registrada' : 'refeições registradas'
                  } hoje`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            aria-label="Fechar diário alimentar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Today's food diary entries */}
        {foodEntries.length > 0 && (
          <div className="space-y-2.5">
            {foodEntries.map((entry) => (
              <div
                key={entry.id}
                className="rounded-2xl border px-4 py-3 flex items-start justify-between gap-3"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div
                    className="flex items-center gap-2 text-xs font-medium"
                    style={{ color: 'var(--accent-text)' }}
                  >
                    <Utensils className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{getMealTypeLabel(entry.mealType)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {entry.time}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed break-words">{entry.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => void deleteFoodEntry(entry.id)}
                  className="p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                  aria-label={`Remover ${getMealTypeLabel(entry.mealType)} das ${entry.time}`}
                >
                  <Trash2 className="w-4 h-4 opacity-60" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add meal entry form */}
        {showForm ? (
          <form
            onSubmit={(e) => void handleAdd(e)}
            className="rounded-2xl border p-4 space-y-3.5"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="space-y-1.5">
              <span className="text-xs font-medium block" style={{ color: 'var(--text-secondary)' }}>
                Tipo de refeição
              </span>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo de refeição">
                {MEAL_TYPE_OPTIONS.map((opt) => {
                  const selected = mealType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMealType(opt.value)}
                      aria-pressed={selected}
                      className="px-3 py-2 min-h-[38px] rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                      style={{
                        borderColor: selected ? 'var(--accent)' : 'var(--border-hairline)',
                        backgroundColor: selected ? 'var(--accent)' : 'var(--bg-surface)',
                        color: selected ? 'var(--accent-fg)' : 'var(--text-primary)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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

              <label className="sm:col-span-2 block space-y-1">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Descrição
                </span>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.FOOD_DESC_MAX}
                  placeholder="Ex.: Pão integral, ovo mexido e café"
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                  autoFocus
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              {foodEntries.length > 0 && (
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
                Salvar refeição
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMealType(getDefaultMealType());
              setTime(getDefaultTimeString());
              setShowForm(true);
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 min-h-[44px] text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Registrar refeição
          </button>
        )}

        {/* Fallback quick toggle when no meals have been logged yet */}
        {foodEntries.length === 0 && (
          <div
            className="pt-2 flex justify-between items-center gap-3 border-t"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Ou marque apenas que se alimentou hoje:
            </span>
            <button
              type="button"
              onClick={() => void toggleHabit('food')}
              className="rounded-xl px-3.5 py-2 min-h-[40px] text-xs font-medium whitespace-nowrap"
              style={{
                backgroundColor: todayLog.habits.food ? 'var(--accent)' : 'var(--bg-subtle)',
                color: todayLog.habits.food ? 'var(--accent-fg)' : 'var(--text-primary)',
              }}
            >
              {todayLog.habits.food ? 'Alimentação marcada ✓' : 'Marcar como feito'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
