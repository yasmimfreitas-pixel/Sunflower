import React, { useRef, useState } from 'react';
import { Camera, RotateCcw, Upload, X } from 'lucide-react';
import {
  PROFILE_GHOST_PRESETS,
  processProfileImageFile,
} from '../lib/avatar';
import { CuteGhostIcon } from './GhostIcons';
import { ProfileAvatar } from './ProfileAvatar';

interface ProfileAvatarPickerProps {
  value: string;
  onChange: (nextAvatar: string) => void;
  displayName?: string;
}

export const ProfileAvatarPicker: React.FC<ProfileAvatarPickerProps> = ({
  value,
  onChange,
  displayName,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCustomPhoto = value.startsWith('data:image/');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setProcessing(true);
    setError(null);
    try {
      const dataUrl = await processProfileImageFile(file);
      onChange(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar a imagem.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="rounded-2xl border p-4 space-y-4"
      style={{
        backgroundColor: 'var(--bg-subtle)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative shrink-0">
          <ProfileAvatar
            avatar={value}
            alt={`Imagem de perfil de ${displayName || 'usuária'}`}
            className="w-16 h-16"
            iconClassName="w-11 h-11"
            roundedClassName="rounded-2xl"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={processing}
            aria-label="Escolher foto do dispositivo"
            className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full border shadow-xs flex items-center justify-center transition-transform hover:scale-105"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
              borderColor: 'var(--bg-surface)',
            }}
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-sm font-semibold font-display">Imagem de perfil</p>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Envie uma foto sua ou escolha um fantasminha.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
              aria-label="Selecionar arquivo de imagem de perfil"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={processing}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 min-h-[40px] text-xs font-medium disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              {processing ? 'Preparando...' : isCustomPhoto ? 'Trocar foto' : 'Enviar foto'}
            </button>
            {value !== '' && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  onChange('');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 min-h-[40px] text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Ilustração padrão
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
          Ou escolha um fantasminha rápido
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setError(null);
              onChange('');
            }}
            aria-pressed={value === ''}
            title="Ilustração original"
            className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 min-h-[40px] text-xs font-medium transition-colors"
            style={{
              backgroundColor: value === '' ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: value === '' ? 'var(--accent)' : 'var(--border-hairline)',
              color: value === '' ? 'var(--accent-text)' : 'var(--text-primary)',
            }}
          >
            <img
              src={`${import.meta.env.BASE_URL}assets/aistudio/IMG_1641_1e065d04.png`}
              alt=""
              className="w-5 h-5 rounded-md object-cover shrink-0"
            />
            <span>Original</span>
          </button>

          {PROFILE_GHOST_PRESETS.map((preset) => {
            const active = value === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setError(null);
                  onChange(preset.id);
                }}
                aria-pressed={active}
                className="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 min-h-[40px] text-xs font-medium transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                  color: active ? 'var(--accent-text)' : 'var(--text-primary)',
                }}
              >
                <CuteGhostIcon variant={preset.variant} className="w-5 h-5 shrink-0" />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ProfileAvatarModalProps {
  open: boolean;
  onClose: () => void;
  value: string;
  displayName?: string;
  onSelectAndSave: (nextAvatar: string) => Promise<void>;
}

export const ProfileAvatarModal: React.FC<ProfileAvatarModalProps> = ({
  open,
  onClose,
  value,
  displayName,
  onSelectAndSave,
}) => {
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handlePick = async (nextAvatar: string) => {
    setSaving(true);
    try {
      await onSelectAndSave(nextAvatar);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-modal-title"
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border p-6 space-y-4 max-h-[90vh] overflow-y-auto"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="avatar-modal-title" className="text-lg font-semibold font-display">
            Trocar imagem de perfil
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <ProfileAvatarPicker
          value={value}
          displayName={displayName}
          onChange={(nextAvatar) => void handlePick(nextAvatar)}
        />
      </div>
    </div>
  );
};
