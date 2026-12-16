import { getTodayDateKey, isMedicationScheduledForDate } from './store';
import type {
  DailyLog,
  EnergyCheckIn,
  PersonalMedication,
  TaskItem,
  UserSettings,
} from '../types/app';

const TOKEN_STORAGE_KEY = 'lumi_iphone_widget_token';
const ENABLED_STORAGE_KEY = 'lumi_iphone_widget_enabled';
const PALETTE_STORAGE_KEY = 'lumi_iphone_widget_palette';
const SIZE_STORAGE_KEY = 'lumi_iphone_widget_size';

export type WidgetPalette = 'pink' | 'blue' | 'dark';
export type WidgetSizePreset = 'medium' | 'small';

export interface WidgetSnapshotPriority {
  title: string;
  completed: boolean;
}

export interface WidgetSnapshotPayload {
  dateKey: string;
  energyCheckIn: string;
  energyLabel: string;
  priorities: WidgetSnapshotPriority[];
  waterCups: number;
  waterGoalCups: number;
  medsTaken: number;
  medsTotal: number;
  nextMed: { name: string; time: string } | null;
  gymDone: boolean;
  gymWeeklyDone: number;
  gymWeeklyGoal: number;
}

const ENERGY_LABELS: Record<Exclude<EnergyCheckIn, ''>, string> = {
  excellent: 'Excelente',
  good: 'Bem',
  normal: 'Normal',
  low: 'Baixa energia',
  overloaded: 'Sobrecarregada',
};

function generateSecureToken(length = 28): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function getOrCreateWidgetToken(): string {
  try {
    const existing = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{16,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSecureToken();
    localStorage.setItem(TOKEN_STORAGE_KEY, created);
    return created;
  } catch {
    return generateSecureToken();
  }
}

export function regenerateWidgetToken(): string {
  const created = generateSecureToken();
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, created);
  } catch {
    // Ignore storage error
  }
  return created;
}

export function isWidgetSyncEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setWidgetSyncEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(ENABLED_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage error
  }
}

export function getSavedWidgetPalette(): WidgetPalette {
  try {
    const val = localStorage.getItem(PALETTE_STORAGE_KEY);
    if (val === 'pink' || val === 'blue' || val === 'dark') return val;
  } catch {
    // Ignore
  }
  return 'pink';
}

export function saveWidgetPalette(palette: WidgetPalette): void {
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, palette);
  } catch {
    // Ignore
  }
}

export function getSavedWidgetSize(): WidgetSizePreset {
  try {
    const val = localStorage.getItem(SIZE_STORAGE_KEY);
    if (val === 'small' || val === 'medium') return val;
  } catch {
    // Ignore
  }
  return 'medium';
}

export function saveWidgetSize(size: WidgetSizePreset): void {
  try {
    localStorage.setItem(SIZE_STORAGE_KEY, size);
  } catch {
    // Ignore
  }
}

export function computeWeeklyGymDone(historyLogs: DailyLog[], todayLog: DailyLog, todayKey: string): number {
  const today = new Date(`${todayKey}T00:00:00`);
  if (Number.isNaN(today.getTime())) return todayLog.gymDone ? 1 : 0;
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(today);
  monday.setDate(today.getDate() - mondayOffset);

  const weekKeys = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    weekKeys.add(`${y}-${m}-${day}`);
  }

  const doneSet = new Set<string>();
  for (const log of historyLogs) {
    if (weekKeys.has(log.dateKey) && log.gymDone) {
      doneSet.add(log.dateKey);
    }
  }
  if (todayLog.gymDone && weekKeys.has(todayKey)) {
    doneSet.add(todayKey);
  } else if (!todayLog.gymDone) {
    doneSet.delete(todayKey);
  }
  return doneSet.size;
}

export function buildWidgetSnapshot(params: {
  todayLog: DailyLog;
  tasks: TaskItem[];
  medications: PersonalMedication[];
  historyLogs: DailyLog[];
  settings: UserSettings;
}): WidgetSnapshotPayload {
  const todayKey = getTodayDateKey();
  const { todayLog, tasks, medications, historyLogs, settings } = params;

  const priorities = tasks
    .filter((t) => t.isPriority && t.status !== 'archived')
    .sort((a, b) => a.priorityOrder - b.priorityOrder)
    .slice(0, 3)
    .map((t) => ({
      title: t.title.slice(0, 90),
      completed: t.status === 'completed',
    }));

  const scheduledMeds = medications
    .filter((m) => isMedicationScheduledForDate(m, todayKey))
    .sort((a, b) => a.time.localeCompare(b.time));
  const takenSet = new Set(todayLog.medicationsTaken || []);
  const medsTaken = scheduledMeds.filter((m) => takenSet.has(m.id)).length;
  const nextPendingMed = scheduledMeds.find((m) => !takenSet.has(m.id)) || null;

  const energyKey = todayLog.energyCheckIn;
  const energyLabel = energyKey ? ENERGY_LABELS[energyKey] : 'Check-in pendente';

  return {
    dateKey: todayKey,
    energyCheckIn: energyKey,
    energyLabel,
    priorities,
    waterCups: todayLog.waterCups || 0,
    waterGoalCups: todayLog.waterGoalCups || 8,
    medsTaken,
    medsTotal: scheduledMeds.length,
    nextMed: nextPendingMed ? { name: nextPendingMed.name, time: nextPendingMed.time } : null,
    gymDone: Boolean(todayLog.gymDone),
    gymWeeklyDone: computeWeeklyGymDone(historyLogs, todayLog, todayKey),
    gymWeeklyGoal: Math.max(1, Math.min(7, settings.gymWeeklyGoal || 3)),
  };
}

export async function pushWidgetSnapshot(
  token: string,
  payload: WidgetSnapshotPayload
): Promise<{ ok: boolean; updatedAt?: string }> {
  const res = await fetch(`/api/widget/${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error('Falha ao sincronizar snapshot do widget.');
  }
  return (await res.json()) as { ok: boolean; updatedAt?: string };
}

export function generateScriptableWidgetCode(options: {
  origin: string;
  token: string;
  palette: WidgetPalette;
  size: WidgetSizePreset;
}): string {
  const { origin, token, palette, size } = options;
  const cleanOrigin = origin.replace(/\/+$/, '');
  const feedUrl = `${cleanOrigin}/api/widget/${token}`;
  const openUrl = `${cleanOrigin}/?view=widget`;

  const themeMap: Record<
    WidgetPalette,
    { bgTop: string; bgBottom: string; card: string; text: string; muted: string; accent: string; pink: string }
  > = {
    pink: {
      bgTop: '#FDF2F5',
      bgBottom: '#FCE3EB',
      card: '#FFFFFF',
      text: '#1F2430',
      muted: '#535F73',
      accent: '#3673A8',
      pink: '#C44C6B',
    },
    blue: {
      bgTop: '#E7F4FB',
      bgBottom: '#DCF0FA',
      card: '#FFFFFF',
      text: '#1F2430',
      muted: '#4A5A70',
      accent: '#2C6EA3',
      pink: '#C44C6B',
    },
    dark: {
      bgTop: '#141722',
      bgBottom: '#1D2230',
      card: '#242C3E',
      text: '#F4F6FA',
      muted: '#B0B9CC',
      accent: '#8ECAF0',
      pink: '#F4A8BF',
    },
  };

  const c = themeMap[palette];

  return `// Lumi — Widget para iPhone (Scriptable)
// 1. Abra o app gratuito "Scriptable" no iPhone
// 2. Toque em "+" e cole este código inteiro
// 3. Na Tela de Início do iPhone, adicione o widget do Scriptable (${size === 'small' ? 'Pequeno' : 'Médio'}) e escolha este script

const FEED_URL = "${feedUrl}";
const OPEN_URL = "${openUrl}";
const CACHE_FILE = "lumi_widget_cache.json";

const COLORS = {
  bgTop: new Color("${c.bgTop}"),
  bgBottom: new Color("${c.bgBottom}"),
  card: new Color("${c.card}"),
  text: new Color("${c.text}"),
  muted: new Color("${c.muted}"),
  accent: new Color("${c.accent}"),
  pink: new Color("${c.pink}")
};

async function loadData() {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.documentsDirectory(), CACHE_FILE);
  try {
    const req = new Request(FEED_URL);
    req.timeoutInterval = 8;
    const json = await req.loadJSON();
    if (json && json.ready) {
      fm.writeString(cachePath, JSON.stringify(json));
      return json;
    }
  } catch (e) {}
  if (fm.fileExists(cachePath)) {
    try {
      return JSON.parse(fm.readString(cachePath));
    } catch (e) {}
  }
  return null;
}

function drawGhostImage(size) {
  const ctx = new DrawContext();
  ctx.size = new Size(size, size);
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  // Soft blue cloud base
  ctx.setFillColor(new Color("#9ED5F0", 0.85));
  ctx.fillEllipse(new Rect(size * 0.14, size * 0.78, size * 0.72, size * 0.16));

  // White ghost silhouette
  const path = new Path();
  path.addRoundedRect(new Rect(size * 0.24, size * 0.20, size * 0.52, size * 0.62), size * 0.24, size * 0.24);
  ctx.addPath(path);
  ctx.setFillColor(Color.white());
  ctx.fillPath();
  ctx.addPath(path);
  ctx.setStrokeColor(new Color("#1F2430"));
  ctx.setLineWidth(Math.max(1.5, size * 0.05));
  ctx.strokePath();

  // Rosy cheeks
  ctx.setFillColor(new Color("#F6B8CA"));
  ctx.fillEllipse(new Rect(size * 0.31, size * 0.53, size * 0.10, size * 0.10));
  ctx.fillEllipse(new Rect(size * 0.59, size * 0.53, size * 0.10, size * 0.10));

  // Right eye
  ctx.setFillColor(new Color("#1F2430"));
  ctx.fillEllipse(new Rect(size * 0.57, size * 0.43, size * 0.08, size * 0.08));

  // Signature yellow daisy over left eye
  ctx.setFillColor(new Color("#F3D26B"));
  ctx.fillEllipse(new Rect(size * 0.32, size * 0.39, size * 0.14, size * 0.14));
  ctx.setFillColor(new Color("#8C6239"));
  ctx.fillEllipse(new Rect(size * 0.365, size * 0.435, size * 0.05, size * 0.05));

  return ctx.getImage();
}

const data = await loadData();
const widget = new ListWidget();
widget.url = OPEN_URL;
widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
widget.setPadding(14, 15, 14, 15);

const gradient = new LinearGradient();
gradient.colors = [COLORS.bgTop, COLORS.bgBottom];
gradient.locations = [0, 1];
widget.backgroundGradient = gradient;

const family = config.widgetFamily || "${size}";

// Header
const header = widget.addStack();
header.layoutHorizontally();
header.centerAlignContent();

const ghostImg = header.addImage(drawGhostImage(26));
ghostImg.imageSize = new Size(22, 22);
header.addSpacer(6);

const titleText = header.addText("Lumi");
titleText.font = Font.boldSystemFont(15);
titleText.textColor = COLORS.text;

header.addSpacer();

const energyPill = header.addText(data ? data.energyLabel : "Toque p/ abrir");
energyPill.font = Font.mediumSystemFont(11);
energyPill.textColor = COLORS.pink;
energyPill.lineLimit = 1;

widget.addSpacer(8);

if (!data) {
  const emptyMsg = widget.addText("Abra o Lumi para sincronizar suas prioridades e cuidados de hoje.");
  emptyMsg.font = Font.systemFont(12);
  emptyMsg.textColor = COLORS.muted;
} else if (family === "small") {
  const firstPriority = (data.priorities || []).find((p) => !p.completed) || (data.priorities || [])[0];
  const pLabel = widget.addText(firstPriority ? (firstPriority.completed ? "✓ " : "○ ") + firstPriority.title : "Sem prioridades ainda");
  pLabel.font = Font.semiboldSystemFont(13);
  pLabel.textColor = COLORS.text;
  pLabel.lineLimit = 2;

  widget.addSpacer();

  const statsRow = widget.addStack();
  statsRow.layoutHorizontally();
  const waterTxt = statsRow.addText("💧 " + data.waterCups + "/" + data.waterGoalCups);
  waterTxt.font = Font.mediumSystemFont(11);
  waterTxt.textColor = COLORS.accent;
  statsRow.addSpacer();
  const gymTxt = statsRow.addText("🏋️ " + data.gymWeeklyDone + "/" + data.gymWeeklyGoal);
  gymTxt.font = Font.mediumSystemFont(11);
  gymTxt.textColor = COLORS.pink;
} else {
  const body = widget.addStack();
  body.layoutHorizontally();

  // Left: Priorities
  const leftCol = body.addStack();
  leftCol.layoutVertically();
  leftCol.size = new Size(0, 0);

  const pHeader = leftCol.addText("PRIORIDADES");
  pHeader.font = Font.boldSystemFont(9);
  pHeader.textColor = COLORS.muted;
  leftCol.addSpacer(4);

  const items = (data.priorities || []).slice(0, 3);
  if (items.length === 0) {
    const none = leftCol.addText("Toque para definir prioridades");
    none.font = Font.systemFont(12);
    none.textColor = COLORS.muted;
  } else {
    for (const item of items) {
      const line = leftCol.addText((item.completed ? "✓ " : "○ ") + item.title);
      line.font = Font.mediumSystemFont(12);
      line.textColor = item.completed ? COLORS.muted : COLORS.text;
      line.lineLimit = 1;
      leftCol.addSpacer(3);
    }
  }

  body.addSpacer(12);

  // Right: Care Metrics Card
  const rightCard = body.addStack();
  rightCard.layoutVertically();
  rightCard.backgroundColor = COLORS.card;
  rightCard.cornerRadius = 12;
  rightCard.setPadding(8, 10, 8, 10);

  const waterLine = rightCard.addText("💧 " + data.waterCups + "/" + data.waterGoalCups + " copos");
  waterLine.font = Font.mediumSystemFont(11);
  waterLine.textColor = COLORS.accent;
  rightCard.addSpacer(3);

  const medText = data.nextMed ? "💊 " + data.nextMed.time + " " + data.nextMed.name : "💊 " + data.medsTaken + "/" + data.medsTotal + " remédios";
  const medLine = rightCard.addText(medText);
  medLine.font = Font.mediumSystemFont(11);
  medLine.textColor = COLORS.text;
  medLine.lineLimit = 1;
  rightCard.addSpacer(3);

  const gymLine = rightCard.addText((data.gymDone ? "✅ " : "🏋️ ") + data.gymWeeklyDone + "/" + data.gymWeeklyGoal + " semana");
  gymLine.font = Font.mediumSystemFont(11);
  gymLine.textColor = COLORS.pink;
}

if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  ${size === 'small' ? 'await widget.presentSmall();' : 'await widget.presentMedium();'}
}
Script.complete();
`;
}
