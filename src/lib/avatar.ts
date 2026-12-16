import type { GhostVariant } from '../components/GhostIcons';
import { BLUEPRINT_LIMITS } from '../types/app';

export interface ProfileGhostPreset {
  id: string;
  variant: GhostVariant;
  label: string;
  backdrop: string;
}

export const PROFILE_GHOST_PRESETS: readonly ProfileGhostPreset[] = [
  { id: 'ghost:daisy', variant: 'daisy', label: 'Florzinha', backdrop: '#FAD4DF' },
  { id: 'ghost:sparkle', variant: 'sparkle', label: 'Brilho', backdrop: '#DCF0FA' },
  { id: 'ghost:mood', variant: 'mood', label: 'Carinho', backdrop: '#FDE6EE' },
  { id: 'ghost:reading', variant: 'reading', label: 'Leitura', backdrop: '#E6F2FA' },
  { id: 'ghost:study', variant: 'study', label: 'Estudos', backdrop: '#EAF6FA' },
  { id: 'ghost:shift', variant: 'shift', label: 'Plantão', backdrop: '#FAD4DF' },
  { id: 'ghost:gym', variant: 'gym', label: 'Treino', backdrop: '#DCF0FA' },
] as const;

const ALLOWED_GHOST_IDS = new Set(PROFILE_GHOST_PRESETS.map((p) => p.id));
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function sanitizeProfileAvatar(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > BLUEPRINT_LIMITS.PROFILE_AVATAR_MAX) return '';
  if (ALLOWED_GHOST_IDS.has(trimmed)) return trimmed;
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) return trimmed;
  return '';
}

export function getProfileGhostPreset(value: string): ProfileGhostPreset | null {
  return PROFILE_GHOST_PRESETS.find((p) => p.id === value) ?? null;
}

export async function processProfileImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Escolha um arquivo de imagem válido (JPG, PNG ou WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('A imagem é muito grande (máximo 15 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      el.src = objectUrl;
    });

    const targetSize = 192;
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Navegador sem suporte para processar imagem.');
    }

    // Center-crop square with soft light backdrop for transparent PNGs
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetSize, targetSize);

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const side = Math.min(srcW, srcH);
    const sx = Math.max(0, (srcW - side) / 2);
    const sy = Math.max(0, (srcH - side) / 2);

    ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

    const qualities = [0.85, 0.72, 0.58, 0.45];
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= BLUEPRINT_LIMITS.PROFILE_AVATAR_MAX - 1000 && SAFE_DATA_IMAGE_RE.test(dataUrl)) {
        return dataUrl;
      }
    }

    throw new Error('Não foi possível compactar a foto o suficiente. Tente outra imagem.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
