import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  appleProvider,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { clearCalendarAccessToken } from './googleCalendar';
import { sanitizeProfileAvatar } from './avatar';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_HABITS,
  DEFAULT_MOOD_METRICS,
  DEFAULT_SETTINGS,
  DEFAULT_SHIFT_CHECKLIST,
  XP_REWARDS,
  type BrainDumpItem,
  type DailyLog,
  type EnergyCheckIn,
  type FoodEntry,
  type GymWorkoutType,
  type HabitsMap,
  type MealType,
  type MedicationRepeatMode,
  type MoodMetricsMap,
  type PersonalMedication,
  type ReadingBook,
  type ShiftChecklistMap,
  type ShiftPatientSlot,
  type TaskEnergyLevel,
  type TaskItem,
  type UserProfile,
  type UserSettings,
} from '../types/app';

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDateKeyOffset(daysAgo: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysBetweenDateKeys(a: string, b: string): number {
  if (!a || !b) return 0;
  const t1 = new Date(`${a}T00:00:00`).getTime();
  const t2 = new Date(`${b}T00:00:00`).getTime();
  return Math.round(Math.abs(t2 - t1) / (1000 * 60 * 60 * 24));
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

const VALID_REPEAT_MODES: MedicationRepeatMode[] = ['daily', 'weekdays', 'interval', 'as_needed'];
const VALID_GYM_TYPES: GymWorkoutType[] = ['upper', 'lower', 'full', 'cardio', 'mobility', 'other', ''];

function sanitizeRepeatDays(days: unknown): number[] {
  if (!Array.isArray(days)) return [];
  return Array.from(
    new Set(
      days
        .map((d) => Math.round(Number(d)))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    )
  ).sort((a, b) => a - b);
}

export function isMedicationScheduledForDate(med: PersonalMedication, dateKey: string): boolean {
  const mode: MedicationRepeatMode = med.repeatMode || 'daily';
  if (mode === 'daily') return true;
  if (mode === 'as_needed') return false;
  if (mode === 'weekdays') {
    const days = sanitizeRepeatDays(med.repeatDays);
    if (days.length === 0) return true;
    const dt = new Date(`${dateKey}T00:00:00`);
    if (Number.isNaN(dt.getTime())) return true;
    return days.includes(dt.getDay());
  }
  if (mode === 'interval') {
    const interval = Math.max(
      BLUEPRINT_LIMITS.MED_INTERVAL_MIN,
      Math.min(BLUEPRINT_LIMITS.MED_INTERVAL_MAX, Math.round(Number(med.intervalDays) || 2))
    );
    const anchor = /^\d{4}-\d{2}-\d{2}$/.test(med.startDate || '') ? (med.startDate as string) : dateKey;
    const targetMs = new Date(`${dateKey}T00:00:00`).getTime();
    const anchorMs = new Date(`${anchor}T00:00:00`).getTime();
    if (Number.isNaN(targetMs) || Number.isNaN(anchorMs)) return true;
    const diffDays = Math.round((targetMs - anchorMs) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return false;
    return diffDays % interval === 0;
  }
  return true;
}

function getAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const msg = err instanceof Error ? err.message : '';
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  return match ? match[1] : '';
}

function formatAuthErrorMessage(err: unknown): string {
  const code = getAuthErrorCode(err);
  const raw = err instanceof Error ? err.message : '';
  const lower = raw.toLowerCase();
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  if (
    code === 'auth/unauthorized-domain' ||
    lower.includes('origin_mismatch') ||
    lower.includes('javascript') ||
    lower.includes('unauthorized-domain')
  ) {
    return `A origem (${origin || host || 'atual'}) não está autorizada para login Google neste projeto. Se estiver usando GitHub Pages ou outro link, adicione "${host}" em Firebase Authentication > Settings > Authorized domains e "${origin}" nas Origens JavaScript autorizadas no Google Cloud Console, ou use o link principal do app.`;
  }

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'A janela de login foi fechada antes de concluir. Se apareceu erro de origem JavaScript ou domínio não autorizado, confira o endereço abaixo ou tente novamente.';
    case 'auth/cancelled-popup-request':
      return 'Já existe uma tentativa de login em andamento. Aguarde um instante e tente novamente.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela do Google. Permita pop-ups para este site (no iPhone: Ajustes > Safari > Bloquear Pop-ups) e toque novamente, ou continue no modo local abaixo.';
    case 'auth/network-request-failed':
      return 'Sem conexão no momento para entrar com Google. Você pode continuar no modo local abaixo.';
    case 'auth/operation-not-allowed':
      return 'O login com Google precisa estar ativado em Authentication > Sign-in method no Console do Firebase.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Este ambiente não oferece suporte a pop-ups de login. Tente abrir no navegador ou use o modo local abaixo.';
    default:
      return raw || 'Falha ao entrar com Google. Tente novamente ou continue no modo local.';
  }
}

function hasAllRequiredSettingsKeys(s: unknown): boolean {
  if (!s || typeof s !== 'object') return false;
  const required = [
    'theme',
    'accentColor',
    'fontFamily',
    'fontScale',
    'highContrast',
    'reducedMotion',
    'workStartHour',
    'workEndHour',
    'focusMinutes',
    'showTimelineWidget',
    'showHabitsWidget',
    'shiftDays',
    'studyRoutineNote',
    'personalRoutineNote',
  ];
  return required.every((k) => k in s);
}

function sanitizeSettings(s: Partial<UserSettings> | undefined): UserSettings {
  const merged = { ...DEFAULT_SETTINGS, ...(s || {}) };
  return {
    theme: ['light', 'dark', 'system'].includes(merged.theme) ? merged.theme : 'system',
    accentColor: ['sage', 'ocean', 'amber', 'lavender'].includes(merged.accentColor)
      ? merged.accentColor
      : 'sage',
    fontFamily: ['jakarta', 'dm', 'hyperlegible'].includes(merged.fontFamily)
      ? merged.fontFamily
      : 'jakarta',
    fontScale: ['normal', 'large', 'xlarge'].includes(merged.fontScale)
      ? merged.fontScale
      : 'normal',
    highContrast: Boolean(merged.highContrast),
    reducedMotion: Boolean(merged.reducedMotion),
    workStartHour: Math.max(0, Math.min(22, Math.round(merged.workStartHour))),
    workEndHour: Math.max(1, Math.min(23, Math.round(merged.workEndHour))),
    focusMinutes: ([15, 25, 45, 60].includes(merged.focusMinutes) ? merged.focusMinutes : 25) as
      | 15
      | 25
      | 45
      | 60,
    showTimelineWidget: Boolean(merged.showTimelineWidget),
    showHabitsWidget: Boolean(merged.showHabitsWidget),
    shiftDays: Array.isArray(merged.shiftDays)
      ? merged.shiftDays.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6).slice(0, 7)
      : [2, 5],
    studyRoutineNote: clampString(merged.studyRoutineNote || '', BLUEPRINT_LIMITS.ROUTINE_NOTE_MAX),
    personalRoutineNote: clampString(
      merged.personalRoutineNote || '',
      BLUEPRINT_LIMITS.ROUTINE_NOTE_MAX
    ),
    gymWeeklyGoal: Math.max(
      BLUEPRINT_LIMITS.GYM_WEEKLY_GOAL_MIN,
      Math.min(BLUEPRINT_LIMITS.GYM_WEEKLY_GOAL_MAX, Math.round(Number(merged.gymWeeklyGoal ?? 3)))
    ),
    profileAvatar: sanitizeProfileAvatar(merged.profileAvatar),
  };
}

const LOCAL_STORAGE_KEY = 'lume_copilot_local_v1';

interface LocalWorkspaceData {
  profile: UserProfile;
  tasks: TaskItem[];
  brainDumps: BrainDumpItem[];
  dailyLogs: Record<string, DailyLog>;
  shiftPatients: ShiftPatientSlot[];
  books: ReadingBook[];
  medications: PersonalMedication[];
  foodEntries: FoodEntry[];
}

function buildInitialLocalData(): LocalWorkspaceData {
  const today = getTodayDateKey();
  const sampleHistory: Record<string, DailyLog> = {};
  const sampleDays = [
    { offset: 6, energy: 4, anxiety: 2, focus: 4, productivity: 4, sleepQuality: 4, mins: 75, checkIn: 'good' as EnergyCheckIn },
    { offset: 5, energy: 2, anxiety: 3, focus: 2, productivity: 2, sleepQuality: 2, mins: 30, checkIn: 'low' as EnergyCheckIn },
    { offset: 4, energy: 3, anxiety: 2, focus: 3, productivity: 3, sleepQuality: 3, mins: 50, checkIn: 'normal' as EnergyCheckIn },
    { offset: 3, energy: 5, anxiety: 2, focus: 4, productivity: 5, sleepQuality: 5, mins: 100, checkIn: 'excellent' as EnergyCheckIn },
    { offset: 2, energy: 3, anxiety: 4, focus: 3, productivity: 3, sleepQuality: 3, mins: 45, checkIn: 'normal' as EnergyCheckIn },
    { offset: 1, energy: 4, anxiety: 2, focus: 4, productivity: 4, sleepQuality: 4, mins: 80, checkIn: 'good' as EnergyCheckIn },
  ];

  for (const s of sampleDays) {
    const k = getDateKeyOffset(s.offset);
    sampleHistory[k] = {
      ownerId: 'local',
      dateKey: k,
      energyCheckIn: s.checkIn,
      habits: { medication: true, water: true, food: true, sleep: s.sleepQuality >= 3, mood: true },
      routineXpAwarded: true,
      moodMetrics: {
        energy: s.energy,
        anxiety: s.anxiety,
        focus: s.focus,
        productivity: s.productivity,
        sleepQuality: s.sleepQuality,
      },
      focusMinutesTotal: s.mins,
      pomodoroCycles: Math.round(s.mins / 25),
      waterCups: 8,
      waterGoalCups: 8,
      medicationsTaken: [],
      sleepHours: s.sleepQuality >= 4 ? 8 : 6.5,
      sleepGoalHours: 8,
      quickMood: s.checkIn,
    };
  }

  sampleHistory[today] = {
    ownerId: 'local',
    dateKey: today,
    energyCheckIn: '',
    habits: { ...DEFAULT_HABITS },
    routineXpAwarded: false,
    moodMetrics: { ...DEFAULT_MOOD_METRICS },
    focusMinutesTotal: 0,
    pomodoroCycles: 0,
    waterCups: 0,
    waterGoalCups: 8,
    medicationsTaken: [],
    sleepHours: 0,
    sleepGoalHours: 8,
    quickMood: '',
  };

  return {
    profile: {
      uid: 'local',
      displayName: 'Yasmim',
      email: '',
      xp: 140,
      lastActiveDate: today,
      settings: DEFAULT_SETTINGS,
    },
    tasks: [
      {
        id: 't-evolucao',
        ownerId: 'local',
        title: 'Escrever evolução médica.',
        status: 'pending',
        isPriority: true,
        priorityOrder: 1,
        estimatedMinutes: 25,
        spentMinutes: 0,
        scheduledHour: 9,
        energyLevel: 'medium',
        isOptional: false,
        substeps: ['Abrir prontuário do primeiro leito', 'Registrar sinais vitais e exame físico', 'Revisar conduta do dia'],
        completedSubsteps: [],
        dueDate: today,
      },
      {
        id: 't-prescricoes',
        ownerId: 'local',
        title: 'Organizar rotina pessoal da manhã.',
        status: 'pending',
        isPriority: true,
        priorityOrder: 2,
        estimatedMinutes: 20,
        spentMinutes: 0,
        scheduledHour: 10,
        energyLevel: 'medium',
        isOptional: false,
        substeps: [],
        completedSubsteps: [],
        dueDate: today,
      },
      {
        id: 't-hidratacao',
        ownerId: 'local',
        title: 'Revisar pendências do dia.',
        status: 'pending',
        isPriority: true,
        priorityOrder: 3,
        estimatedMinutes: 15,
        spentMinutes: 0,
        scheduledHour: 11,
        energyLevel: 'low',
        isOptional: false,
        substeps: [],
        completedSubsteps: [],
        dueDate: today,
      },
      {
        id: 't-artigo',
        ownerId: 'local',
        title: 'Separar 20 minutos para leitura tranquila.',
        status: 'pending',
        isPriority: false,
        priorityOrder: 0,
        estimatedMinutes: 20,
        spentMinutes: 0,
        scheduledHour: 15,
        energyLevel: 'low',
        isOptional: true,
        substeps: [],
        completedSubsteps: [],
        dueDate: today,
      },
    ],
    brainDumps: [
      {
        id: 'bd-1',
        ownerId: 'local',
        content: 'Confirmar compromisso da semana e separar bolsa do plantão',
        processed: false,
      },
    ],
    dailyLogs: sampleHistory,
    shiftPatients: [
      {
        id: 'sp-1',
        ownerId: 'local',
        label: 'Leito 01',
        sector: 'Enfermaria',
        checklist: { ...DEFAULT_SHIFT_CHECKLIST, evolutions: true },
        pendingNotes: '',
        shiftCompleted: false,
      },
    ],
    books: [],
    medications: [],
    foodEntries: [],
  };
}

function loadLocalData(): LocalWorkspaceData {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return buildInitialLocalData();
    const parsed = JSON.parse(raw) as LocalWorkspaceData;
    const today = getTodayDateKey();
    if (!parsed.dailyLogs || typeof parsed.dailyLogs !== 'object') {
      parsed.dailyLogs = {};
    }
    if (!parsed.dailyLogs[today]) {
      parsed.dailyLogs[today] = {
        ownerId: 'local',
        dateKey: today,
        energyCheckIn: '',
        habits: { ...DEFAULT_HABITS },
        routineXpAwarded: false,
        moodMetrics: { ...DEFAULT_MOOD_METRICS },
        focusMinutesTotal: 0,
        pomodoroCycles: 0,
        waterCups: 0,
        waterGoalCups: 8,
        medicationsTaken: [],
        sleepHours: 0,
        sleepGoalHours: 8,
        quickMood: '',
      };
    }
    if (parsed.profile) {
      parsed.profile.settings = sanitizeSettings(parsed.profile.settings);
    }
    if (parsed.dailyLogs && typeof parsed.dailyLogs === 'object') {
      for (const k of Object.keys(parsed.dailyLogs)) {
        const log = parsed.dailyLogs[k];
        parsed.dailyLogs[k] = {
          ...log,
          waterCups: Number(log.waterCups || 0),
          waterGoalCups: Math.max(1, Math.min(20, Number(log.waterGoalCups || 8))),
          medicationsTaken: Array.isArray(log.medicationsTaken) ? log.medicationsTaken : [],
          sleepHours: Math.max(0, Math.min(16, Number(log.sleepHours || 0))),
          sleepGoalHours: Math.max(4, Math.min(12, Math.round(Number(log.sleepGoalHours || 8)))),
          quickMood: log.quickMood || '',
          gymDone: Boolean(log.gymDone),
          gymRestDay: Boolean(log.gymRestDay),
          gymType: VALID_GYM_TYPES.includes(log.gymType || '') ? log.gymType || '' : '',
          gymMinutes: Math.max(0, Math.min(BLUEPRINT_LIMITS.GYM_MINUTES_MAX, Math.round(Number(log.gymMinutes || 0)))),
          gymNote: typeof log.gymNote === 'string' ? log.gymNote.slice(0, BLUEPRINT_LIMITS.GYM_NOTE_MAX) : '',
          gymXpAwarded: Boolean(log.gymXpAwarded),
        };
      }
    }
    if (Array.isArray(parsed.shiftPatients)) {
      parsed.shiftPatients = parsed.shiftPatients.map((s) => ({
        ...s,
        pendingNotes: typeof s.pendingNotes === 'string' ? s.pendingNotes : '',
      }));
    } else {
      parsed.shiftPatients = [];
    }
    if (Array.isArray(parsed.books)) {
      parsed.books = parsed.books.map((b) => ({
        ...b,
        author: typeof b.author === 'string' ? b.author : '',
        rating: Math.max(1, Math.min(5, Math.round(Number(b.rating) || 5))),
        finishedDate: typeof b.finishedDate === 'string' ? b.finishedDate : '',
        notes: typeof b.notes === 'string' ? b.notes : '',
      }));
    } else {
      parsed.books = [];
    }
    if (Array.isArray(parsed.medications)) {
      parsed.medications = parsed.medications.map((m) => ({
        ...m,
        note: typeof m.note === 'string' ? m.note : '',
        repeatMode: VALID_REPEAT_MODES.includes(m.repeatMode || 'daily') ? m.repeatMode || 'daily' : 'daily',
        repeatDays: sanitizeRepeatDays(m.repeatDays),
        intervalDays: Math.max(
          BLUEPRINT_LIMITS.MED_INTERVAL_MIN,
          Math.min(BLUEPRINT_LIMITS.MED_INTERVAL_MAX, Math.round(Number(m.intervalDays || 2)))
        ),
        startDate: typeof m.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.startDate) ? m.startDate : today,
      }));
    } else {
      parsed.medications = [];
    }
    if (Array.isArray(parsed.foodEntries)) {
      parsed.foodEntries = parsed.foodEntries.map((f) => ({
        ...f,
        description: typeof f.description === 'string' ? f.description : '',
        time: typeof f.time === 'string' ? f.time : '12:00',
      }));
    } else {
      parsed.foodEntries = [];
    }
    return parsed;
  } catch {
    return buildInitialLocalData();
  }
}

export interface CopilotContextValue {
  authReady: boolean;
  user: User | null;
  authError: string | null;
  profile: UserProfile;
  tasks: TaskItem[];
  brainDumps: BrainDumpItem[];
  todayLog: DailyLog;
  historyLogs: DailyLog[];
  shiftPatients: ShiftPatientSlot[];
  books: ReadingBook[];
  medications: PersonalMedication[];
  foodEntries: FoodEntry[];
  welcomeBackBanner: boolean;
  dismissWelcomeBackBanner: () => void;
  nudgeToast: string | null;
  showNudge: (msg: string) => void;
  prioritySwapCandidate: TaskItem | null;
  cancelPrioritySwap: () => void;
  confirmPrioritySwap: (taskIdToRemove: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signOutUser: () => Promise<void>;
  setEnergyCheckIn: (energy: EnergyCheckIn) => Promise<void>;
  addTask: (input: {
    title: string;
    estimatedMinutes?: number;
    isPriority?: boolean;
    energyLevel?: TaskEnergyLevel;
    isOptional?: boolean;
    scheduledHour?: number;
    substeps?: string[];
    dueDate?: string;
  }) => Promise<{ blockedByHighEnergy?: boolean }>;
  completeTask: (taskId: string, additionalSpentMinutes?: number) => Promise<void>;
  toggleTaskPriority: (taskId: string) => Promise<void>;
  updateTaskSchedule: (taskId: string, scheduledHour: number, isOptional?: boolean) => Promise<void>;
  updateTaskSubsteps: (taskId: string, substeps: string[], estimatedMinutes?: number) => Promise<void>;
  toggleTaskSubstepDone: (taskId: string, index: number) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  addBrainDump: (content: string) => Promise<void>;
  markBrainDumpsProcessed: (ids: string[]) => Promise<void>;
  deleteBrainDump: (id: string) => Promise<void>;
  toggleHabit: (habitKey: keyof HabitsMap) => Promise<void>;
  updateMoodMetrics: (metrics: MoodMetricsMap) => Promise<void>;
  recordFocusSession: (minutes: number, isPomodoroCycle: boolean) => Promise<void>;
  addShiftPatient: (label: string, sector: string, pendingNotes?: string) => Promise<void>;
  updateShiftPatientNotes: (slotId: string, pendingNotes: string) => Promise<void>;
  toggleShiftChecklistItem: (slotId: string, key: keyof ShiftChecklistMap) => Promise<void>;
  completePatientShift: (slotId: string) => Promise<void>;
  deleteShiftPatient: (slotId: string) => Promise<void>;
  addBook: (input: {
    title: string;
    author?: string;
    rating: number;
    finishedDate?: string;
    notes?: string;
  }) => Promise<void>;
  updateBookRating: (bookId: string, rating: number) => Promise<void>;
  updateBookNotes: (bookId: string, notes: string) => Promise<void>;
  deleteBook: (bookId: string) => Promise<void>;
  updateWaterIntake: (cups: number, goalCups?: number) => Promise<void>;
  addMedication: (input: {
    name: string;
    time: string;
    note?: string;
    repeatMode?: MedicationRepeatMode;
    repeatDays?: number[];
    intervalDays?: number;
    startDate?: string;
  }) => Promise<void>;
  updateMedication: (
    medId: string,
    input: {
      name: string;
      time: string;
      note?: string;
      repeatMode?: MedicationRepeatMode;
      repeatDays?: number[];
      intervalDays?: number;
      startDate?: string;
    }
  ) => Promise<void>;
  deleteMedication: (medId: string) => Promise<void>;
  toggleMedicationTakenToday: (medId: string) => Promise<void>;
  addFoodEntry: (input: { mealType: MealType; description: string; time: string }) => Promise<void>;
  deleteFoodEntry: (entryId: string) => Promise<void>;
  updateSleepHours: (hours: number, goalHours?: number) => Promise<void>;
  setQuickMood: (mood: Exclude<EnergyCheckIn, ''>) => Promise<void>;
  logGymDay: (input: {
    dateKey?: string;
    gymDone?: boolean;
    gymRestDay?: boolean;
    gymType?: GymWorkoutType;
    gymMinutes?: number;
    gymNote?: string;
  }) => Promise<void>;
  updateGymWeeklyGoal: (goal: number) => Promise<void>;
  updateProfileAvatar: (avatar: string) => Promise<void>;
  updateProfileAndSettings: (displayName: string, settings: UserSettings) => Promise<void>;
}

const CopilotContext = createContext<CopilotContextValue | null>(null);

export const CopilotProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileReady, setProfileReady] = useState(false);

  const [localData, setLocalData] = useState<LocalWorkspaceData>(() => loadLocalData());
  const [remoteProfile, setRemoteProfile] = useState<UserProfile | null>(null);
  const [remoteTasks, setRemoteTasks] = useState<TaskItem[]>([]);
  const [remoteBrainDumps, setRemoteBrainDumps] = useState<BrainDumpItem[]>([]);
  const [remoteLogs, setRemoteLogs] = useState<DailyLog[]>([]);
  const [remoteShiftPatients, setRemoteShiftPatients] = useState<ShiftPatientSlot[]>([]);
  const [remoteBooks, setRemoteBooks] = useState<ReadingBook[]>([]);
  const [remoteMedications, setRemoteMedications] = useState<PersonalMedication[]>([]);
  const [remoteFoodEntries, setRemoteFoodEntries] = useState<FoodEntry[]>([]);

  const [welcomeBackBanner, setWelcomeBackBanner] = useState(false);
  const [nudgeToast, setNudgeToast] = useState<string | null>(null);
  const [prioritySwapCandidate, setPrioritySwapCandidate] = useState<TaskItem | null>(null);

  const todayKey = getTodayDateKey();

  const showNudge = useCallback((msg: string) => {
    setNudgeToast(msg);
  }, []);

  useEffect(() => {
    if (!nudgeToast) return;
    const t = window.setTimeout(() => setNudgeToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [nudgeToast]);

  // Save local workspace when unauthenticated
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localData));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [localData, user]);

  const reportFirestoreError = useCallback(
    (err: unknown, op: OperationType, path: string | null) => {
      try {
        handleFirestoreError(err, op, path);
      } catch {
        // Diagnostic JSON already logged by handleFirestoreError; avoid crashing UI listeners/handlers
      }
      showNudge('Não foi possível sincronizar agora. Suas alterações serão tentadas novamente.');
    },
    [showNudge]
  );

  // Auth readiness & profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setProfileReady(false);
      setAuthReady(true);

      try {
        if (nextUser) {
          setAuthError(null);
          const userRef = doc(db, 'users', nextUser.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const initialName = clampString(
              nextUser.displayName?.split(' ')[0] || 'Yasmim',
              BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
            );
            const initialProfile = {
              uid: nextUser.uid,
              displayName: initialName || 'Yasmim',
              email: clampString(nextUser.email || '', BLUEPRINT_LIMITS.EMAIL_MAX),
              xp: 0,
              lastActiveDate: todayKey,
              settings: sanitizeSettings(DEFAULT_SETTINGS),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(userRef, initialProfile);
          } else {
            const data = snap.data() as UserProfile;
            if (!hasAllRequiredSettingsKeys(data.settings)) {
              await updateDoc(userRef, {
                displayName: clampString(data.displayName || 'Yasmim', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Yasmim',
                settings: sanitizeSettings(data.settings),
                updatedAt: serverTimestamp(),
              });
            }
            if (data.lastActiveDate && daysBetweenDateKeys(data.lastActiveDate, todayKey) >= 2) {
              setWelcomeBackBanner(true);
            }
          }
          setProfileReady(true);
        } else {
          clearCalendarAccessToken();
          setLocalData((prev) => {
            const lastLocal = prev.profile.lastActiveDate;
            if (lastLocal && daysBetweenDateKeys(lastLocal, todayKey) >= 2) {
              setWelcomeBackBanner(true);
              return {
                ...prev,
                profile: { ...prev.profile, lastActiveDate: todayKey },
              };
            }
            return prev;
          });
        }
      } catch (err) {
        const message = formatAuthErrorMessage(err);
        console.error('Erro ao inicializar sessão:', err);
        setAuthError(message);
      }
    });
    return unsub;
  }, [todayKey]);

  // Firestore real-time listeners (strictly gated on authReady && uid && profileReady)
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;

    const userPath = `users/${uid}`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as UserProfile;
          setRemoteProfile({
            uid: d.uid,
            displayName: d.displayName,
            email: d.email,
            xp: d.xp,
            lastActiveDate: d.lastActiveDate,
            settings: sanitizeSettings(d.settings),
          });
        }
      },
      (error) => reportFirestoreError(error, OperationType.GET, userPath)
    );

    const tasksPath = `users/${uid}/tasks`;
    const tasksQuery = query(
      collection(db, 'users', uid, 'tasks'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubTasks = onSnapshot(
      tasksQuery,
      (snap) => {
        const list: TaskItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId,
            title: data.title,
            status: data.status,
            isPriority: Boolean(data.isPriority),
            priorityOrder: Number(data.priorityOrder || 0),
            estimatedMinutes: Number(data.estimatedMinutes || 20),
            spentMinutes: Number(data.spentMinutes || 0),
            scheduledHour: Number(data.scheduledHour ?? -1),
            energyLevel: data.energyLevel || 'medium',
            isOptional: Boolean(data.isOptional),
            substeps: Array.isArray(data.substeps) ? data.substeps : [],
            completedSubsteps: Array.isArray(data.completedSubsteps) ? data.completedSubsteps : [],
            dueDate: data.dueDate || '',
          };
        });
        setRemoteTasks(list);
      },
      (error) => reportFirestoreError(error, OperationType.LIST, tasksPath)
    );

    const dumpsPath = `users/${uid}/brainDumps`;
    const dumpsQuery = query(
      collection(db, 'users', uid, 'brainDumps'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const unsubDumps = onSnapshot(
      dumpsQuery,
      (snap) => {
        setRemoteBrainDumps(
          snap.docs.map((d) => ({
            id: d.id,
            ownerId: d.data().ownerId,
            content: d.data().content,
            processed: Boolean(d.data().processed),
          }))
        );
      },
      (error) => reportFirestoreError(error, OperationType.LIST, dumpsPath)
    );

    const logsPath = `users/${uid}/dailyLogs`;
    const logsQuery = query(
      collection(db, 'users', uid, 'dailyLogs'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        setRemoteLogs(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              ownerId: data.ownerId,
              dateKey: data.dateKey,
              energyCheckIn: data.energyCheckIn || '',
              habits: { ...DEFAULT_HABITS, ...(data.habits || {}) },
              routineXpAwarded: Boolean(data.routineXpAwarded),
              moodMetrics: { ...DEFAULT_MOOD_METRICS, ...(data.moodMetrics || {}) },
              focusMinutesTotal: Number(data.focusMinutesTotal || 0),
              pomodoroCycles: Number(data.pomodoroCycles || 0),
              waterCups: Math.max(0, Math.min(BLUEPRINT_LIMITS.WATER_CUPS_MAX, Number(data.waterCups || 0))),
              waterGoalCups: Math.max(
                BLUEPRINT_LIMITS.WATER_GOAL_MIN,
                Math.min(BLUEPRINT_LIMITS.WATER_GOAL_MAX, Number(data.waterGoalCups || 8))
              ),
              medicationsTaken: Array.isArray(data.medicationsTaken) ? data.medicationsTaken : [],
              sleepHours: Math.max(0, Math.min(BLUEPRINT_LIMITS.SLEEP_HOURS_MAX, Number(data.sleepHours || 0))),
              sleepGoalHours: Math.max(
                BLUEPRINT_LIMITS.SLEEP_GOAL_MIN,
                Math.min(BLUEPRINT_LIMITS.SLEEP_GOAL_MAX, Math.round(Number(data.sleepGoalHours || 8)))
              ),
              quickMood: data.quickMood || '',
              gymDone: Boolean(data.gymDone),
              gymRestDay: Boolean(data.gymRestDay),
              gymType: VALID_GYM_TYPES.includes(data.gymType || '') ? data.gymType || '' : '',
              gymMinutes: Math.max(
                0,
                Math.min(BLUEPRINT_LIMITS.GYM_MINUTES_MAX, Math.round(Number(data.gymMinutes || 0)))
              ),
              gymNote: typeof data.gymNote === 'string' ? data.gymNote : '',
              gymXpAwarded: Boolean(data.gymXpAwarded),
            };
          })
        );
      },
      (error) => reportFirestoreError(error, OperationType.LIST, logsPath)
    );

    const shiftPath = `users/${uid}/shiftPatients`;
    const shiftQuery = query(
      collection(db, 'users', uid, 'shiftPatients'),
      where('ownerId', '==', uid),
      limit(40)
    );
    const unsubShift = onSnapshot(
      shiftQuery,
      (snap) => {
        setRemoteShiftPatients(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              label: data.label,
              sector: data.sector || '',
              checklist: { ...DEFAULT_SHIFT_CHECKLIST, ...(data.checklist || {}) },
              pendingNotes: typeof data.pendingNotes === 'string' ? data.pendingNotes : '',
              shiftCompleted: Boolean(data.shiftCompleted),
            };
          })
        );
      },
      (error) => reportFirestoreError(error, OperationType.LIST, shiftPath)
    );

    const booksPath = `users/${uid}/books`;
    const booksQuery = query(
      collection(db, 'users', uid, 'books'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubBooks = onSnapshot(
      booksQuery,
      (snap) => {
        setRemoteBooks(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              title: data.title,
              author: typeof data.author === 'string' ? data.author : '',
              rating: Math.max(1, Math.min(5, Math.round(Number(data.rating) || 5))),
              finishedDate: typeof data.finishedDate === 'string' ? data.finishedDate : '',
              notes: typeof data.notes === 'string' ? data.notes : '',
            };
          })
        );
      },
      (error) => reportFirestoreError(error, OperationType.LIST, booksPath)
    );

    const medsPath = `users/${uid}/medications`;
    const medsQuery = query(
      collection(db, 'users', uid, 'medications'),
      where('ownerId', '==', uid),
      limit(40)
    );
    const unsubMeds = onSnapshot(
      medsQuery,
      (snap) => {
        setRemoteMedications(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              name: data.name,
              time: data.time || '08:00',
              note: typeof data.note === 'string' ? data.note : '',
              repeatMode: VALID_REPEAT_MODES.includes(data.repeatMode || 'daily')
                ? (data.repeatMode as MedicationRepeatMode)
                : 'daily',
              repeatDays: sanitizeRepeatDays(data.repeatDays),
              intervalDays: Math.max(
                BLUEPRINT_LIMITS.MED_INTERVAL_MIN,
                Math.min(BLUEPRINT_LIMITS.MED_INTERVAL_MAX, Math.round(Number(data.intervalDays || 2)))
              ),
              startDate:
                typeof data.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.startDate)
                  ? data.startDate
                  : todayKey,
            };
          })
        );
      },
      (error) => reportFirestoreError(error, OperationType.LIST, medsPath)
    );

    const foodPath = `users/${uid}/foodEntries`;
    const foodQuery = query(
      collection(db, 'users', uid, 'foodEntries'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubFood = onSnapshot(
      foodQuery,
      (snap) => {
        setRemoteFoodEntries(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              dateKey: data.dateKey || todayKey,
              mealType: (data.mealType || 'snack') as MealType,
              description: data.description || '',
              time: data.time || '12:00',
            };
          })
        );
      },
      (error) => reportFirestoreError(error, OperationType.LIST, foodPath)
    );

    return () => {
      unsubProfile();
      unsubTasks();
      unsubDumps();
      unsubLogs();
      unsubShift();
      unsubBooks();
      unsubMeds();
      unsubFood();
    };
  }, [authReady, uid, profileReady, todayKey, reportFirestoreError]);

  const profile: UserProfile = useMemo(() => {
    if (uid && remoteProfile) return remoteProfile;
    return localData.profile;
  }, [uid, remoteProfile, localData.profile]);

  const tasks: TaskItem[] = useMemo(() => {
    return uid ? remoteTasks : localData.tasks;
  }, [uid, remoteTasks, localData.tasks]);

  const brainDumps: BrainDumpItem[] = useMemo(() => {
    return uid ? remoteBrainDumps : localData.brainDumps;
  }, [uid, remoteBrainDumps, localData.brainDumps]);

  const historyLogs: DailyLog[] = useMemo(() => {
    const raw = uid ? remoteLogs : Object.values(localData.dailyLogs);
    return [...raw].sort((a, b) => (b.dateKey || '').localeCompare(a.dateKey || ''));
  }, [uid, remoteLogs, localData.dailyLogs]);

  const todayLog: DailyLog = useMemo(() => {
    const found = historyLogs.find((l) => l.dateKey === todayKey);
    if (found) return found;
    return {
      ownerId: uid || 'local',
      dateKey: todayKey,
      energyCheckIn: '',
      habits: { ...DEFAULT_HABITS },
      routineXpAwarded: false,
      moodMetrics: { ...DEFAULT_MOOD_METRICS },
      focusMinutesTotal: 0,
      pomodoroCycles: 0,
      waterCups: 0,
      waterGoalCups: 8,
      medicationsTaken: [],
      sleepHours: 0,
      sleepGoalHours: 8,
      quickMood: '',
    };
  }, [historyLogs, todayKey, uid]);

  const shiftPatients: ShiftPatientSlot[] = useMemo(() => {
    return uid ? remoteShiftPatients : localData.shiftPatients;
  }, [uid, remoteShiftPatients, localData.shiftPatients]);

  const books: ReadingBook[] = useMemo(() => {
    const raw = uid ? remoteBooks : localData.books;
    return [...raw].sort((a, b) => (b.finishedDate || '').localeCompare(a.finishedDate || ''));
  }, [uid, remoteBooks, localData.books]);

  const medications: PersonalMedication[] = useMemo(() => {
    const raw = uid ? remoteMedications : localData.medications;
    return [...raw].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }, [uid, remoteMedications, localData.medications]);

  const foodEntries: FoodEntry[] = useMemo(() => {
    const raw = uid ? remoteFoodEntries : localData.foodEntries;
    return [...raw]
      .filter((f) => f.dateKey === todayKey)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }, [uid, remoteFoodEntries, localData.foodEntries, todayKey]);

  // Apply theme, accent, font, scale, contrast, reduced motion to <html>
  useEffect(() => {
    const root = document.documentElement;
    const { theme, accentColor, fontFamily, fontScale, highContrast, reducedMotion } = profile.settings;

    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
    root.classList.toggle('dark', isDark);
    root.classList.toggle('high-contrast', highContrast);
    root.classList.toggle('reduced-motion', reducedMotion);
    root.setAttribute('data-accent', accentColor);
    root.setAttribute('data-font', fontFamily);
    root.setAttribute('data-scale', fontScale);
  }, [profile.settings]);

  const ensureRemoteLogForDate = useCallback(
    async (targetDateKey: string) => {
      if (!uid || !/^\d{4}-\d{2}-\d{2}$/.test(targetDateKey)) return;
      const logRef = doc(db, 'users', uid, 'dailyLogs', targetDateKey);
      const snap = await getDoc(logRef);
      if (!snap.exists()) {
        await setDoc(logRef, {
          ownerId: uid,
          dateKey: targetDateKey,
          energyCheckIn: '',
          habits: { ...DEFAULT_HABITS },
          routineXpAwarded: false,
          moodMetrics: { ...DEFAULT_MOOD_METRICS },
          focusMinutesTotal: 0,
          pomodoroCycles: 0,
          waterCups: 0,
          waterGoalCups: 8,
          medicationsTaken: [],
          sleepHours: 0,
          sleepGoalHours: 8,
          quickMood: '',
          gymDone: false,
          gymRestDay: false,
          gymType: '',
          gymMinutes: 0,
          gymNote: '',
          gymXpAwarded: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    },
    [uid]
  );

  const ensureRemoteTodayLog = useCallback(async () => {
    await ensureRemoteLogForDate(todayKey);
  }, [ensureRemoteLogForDate, todayKey]);

  const awardXp = useCallback(
    async (points: number) => {
      if (points <= 0) return;
      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            xp: prev.profile.xp + points,
            lastActiveDate: todayKey,
          },
        }));
        return;
      }
      try {
        await updateDoc(doc(db, 'users', uid), {
          xp: profile.xp + points,
          lastActiveDate: todayKey,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [uid, profile.xp, todayKey]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showNudge('Conta Google conectada. Seus dados estão sincronizados.');
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    }
  }, [showNudge]);

  const signInWithApple = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, appleProvider);
      showNudge('Conta Apple conectada.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('operation-not-allowed') || msg.includes('configuration-not-found')) {
        setAuthError(
          'O login Apple precisa ser habilitado em Authentication > Sign-in method no Console do Firebase.'
        );
      } else {
        setAuthError(formatAuthErrorMessage(err));
      }
    }
  }, [showNudge]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    clearCalendarAccessToken();
    await signOut(auth);
    showNudge('Você saiu da conta sincronizada.');
  }, [showNudge]);

  const setEnergyCheckIn = useCallback(
    async (energy: EnergyCheckIn) => {
      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...(prev.dailyLogs[todayKey] || todayLog),
              energyCheckIn: energy,
            },
          },
        }));
        return;
      }
      try {
        await ensureRemoteTodayLog();
        await updateDoc(doc(db, 'users', uid, 'dailyLogs', todayKey), {
          energyCheckIn: energy,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/dailyLogs/${todayKey}`);
      }
    },
    [uid, todayKey, todayLog, ensureRemoteTodayLog]
  );

  const addTask = useCallback(
    async (input: {
      title: string;
      estimatedMinutes?: number;
      isPriority?: boolean;
      energyLevel?: TaskEnergyLevel;
      isOptional?: boolean;
      scheduledHour?: number;
      substeps?: string[];
      dueDate?: string;
    }): Promise<{ blockedByHighEnergy?: boolean }> => {
      const cleanTitle = clampString(input.title, BLUEPRINT_LIMITS.TASK_TITLE_MAX);
      if (!cleanTitle) return {};

      const pendingCount = tasks.filter((t) => t.status === 'pending').length;
      if (
        (todayLog.energyCheckIn === 'excellent' || todayLog.energyCheckIn === 'good') &&
        pendingCount >= 6 &&
        !input.isPriority
      ) {
        showNudge('Sua energia está alta — protegemos sua agenda para evitar sobrecarga impulsiva.');
        return { blockedByHighEnergy: true };
      }

      const activePriorities = tasks.filter((t) => t.status === 'pending' && t.isPriority);
      const wantPriority = Boolean(input.isPriority);
      const validDueDate =
        input.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate) ? input.dueDate : todayKey;

      const newTaskBase: Omit<TaskItem, 'id'> = {
        ownerId: uid || 'local',
        title: cleanTitle,
        status: 'pending',
        isPriority: wantPriority && activePriorities.length < 3,
        priorityOrder: wantPriority && activePriorities.length < 3 ? activePriorities.length + 1 : 0,
        estimatedMinutes: Math.max(
          BLUEPRINT_LIMITS.TASK_ESTIMATE_MIN,
          Math.min(BLUEPRINT_LIMITS.TASK_ESTIMATE_MAX, Math.round(input.estimatedMinutes || 20))
        ),
        spentMinutes: 0,
        scheduledHour: input.scheduledHour ?? -1,
        energyLevel: input.energyLevel || 'medium',
        isOptional: Boolean(input.isOptional),
        substeps: (input.substeps || [])
          .map((s) => clampString(s, BLUEPRINT_LIMITS.SUBSTEP_MAX))
          .filter(Boolean)
          .slice(0, BLUEPRINT_LIMITS.SUBSTEPS_ARRAY_MAX),
        completedSubsteps: [],
        dueDate: validDueDate,
      };

      let createdId = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      if (!uid) {
        const item: TaskItem = { id: createdId, ...newTaskBase };
        setLocalData((prev) => ({ ...prev, tasks: [item, ...prev.tasks] }));
        if (wantPriority && activePriorities.length >= 3) {
          setPrioritySwapCandidate(item);
        }
        return {};
      }

      try {
        const ref = doc(collection(db, 'users', uid, 'tasks'));
        createdId = ref.id;
        await setDoc(ref, {
          ...newTaskBase,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (wantPriority && activePriorities.length >= 3) {
          setPrioritySwapCandidate({ id: createdId, ...newTaskBase });
        }
      } catch (err) {
        reportFirestoreError(err, OperationType.CREATE, `users/${uid}/tasks/${createdId}`);
      }
      return {};
    },
    [tasks, todayLog.energyCheckIn, uid, todayKey, showNudge]
  );

  const completeTask = useCallback(
    async (taskId: string, additionalSpentMinutes = 0) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextSpent = Math.min(1440, target.spentMinutes + Math.max(0, Math.round(additionalSpentMinutes)));
      const xpGain = target.isPriority ? XP_REWARDS.PRIORITY : XP_REWARDS.TASK;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, status: 'completed', spentMinutes: nextSpent } : t
          ),
        }));
        await awardXp(xpGain);
        showNudge(`Você já fez bastante hoje. +${xpGain} XP!`);
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
          status: 'completed',
          spentMinutes: nextSpent,
          updatedAt: serverTimestamp(),
        });
        await awardXp(xpGain);
        showNudge(`Você já fez bastante hoje. +${xpGain} XP!`);
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [tasks, uid, awardXp, showNudge]
  );

  const toggleTaskPriority = useCallback(
    async (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;

      if (!target.isPriority) {
        const activePriorities = tasks.filter((t) => t.status === 'pending' && t.isPriority);
        if (activePriorities.length >= 3) {
          setPrioritySwapCandidate(target);
          return;
        }
      }

      const nextIsPriority = !target.isPriority;
      const nextOrder = nextIsPriority
        ? Math.min(3, tasks.filter((t) => t.status === 'pending' && t.isPriority).length + 1)
        : 0;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, isPriority: nextIsPriority, priorityOrder: nextOrder } : t
          ),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
          isPriority: nextIsPriority,
          priorityOrder: nextOrder,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [tasks, uid]
  );

  const confirmPrioritySwap = useCallback(
    async (taskIdToRemove: string) => {
      if (!prioritySwapCandidate) return;
      const incomingTask = prioritySwapCandidate;
      setPrioritySwapCandidate(null);

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => {
            if (t.id === taskIdToRemove) return { ...t, isPriority: false, priorityOrder: 0 };
            if (t.id === incomingTask.id) return { ...t, isPriority: true, priorityOrder: 3 };
            return t;
          }),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskIdToRemove), {
          isPriority: false,
          priorityOrder: 0,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', uid, 'tasks', incomingTask.id), {
          isPriority: true,
          priorityOrder: 3,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/tasks/${incomingTask.id}`);
      }
    },
    [prioritySwapCandidate, uid]
  );

  const updateTaskSchedule = useCallback(
    async (taskId: string, scheduledHour: number, isOptional?: boolean) => {
      const hour = Math.max(-1, Math.min(23, Math.round(scheduledHour)));
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextOptional = isOptional !== undefined ? isOptional : target.isOptional;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, scheduledHour: hour, isOptional: nextOptional } : t
          ),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
          scheduledHour: hour,
          isOptional: nextOptional,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [tasks, uid]
  );

  const updateTaskSubsteps = useCallback(
    async (taskId: string, substeps: string[], estimatedMinutes?: number) => {
      const cleanSteps = substeps
        .map((s) => clampString(s, BLUEPRINT_LIMITS.SUBSTEP_MAX))
        .filter(Boolean)
        .slice(0, BLUEPRINT_LIMITS.SUBSTEPS_ARRAY_MAX);
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nextEst = Math.max(
        BLUEPRINT_LIMITS.TASK_ESTIMATE_MIN,
        Math.min(BLUEPRINT_LIMITS.TASK_ESTIMATE_MAX, Math.round(estimatedMinutes ?? target.estimatedMinutes))
      );

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? { ...t, substeps: cleanSteps, completedSubsteps: [], estimatedMinutes: nextEst }
              : t
          ),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
          substeps: cleanSteps,
          completedSubsteps: [],
          estimatedMinutes: nextEst,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [tasks, uid]
  );

  const toggleTaskSubstepDone = useCallback(
    async (taskId: string, index: number) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const exists = target.completedSubsteps.includes(index);
      const nextDone = exists
        ? target.completedSubsteps.filter((i) => i !== index)
        : [...target.completedSubsteps, index].slice(0, BLUEPRINT_LIMITS.SUBSTEPS_ARRAY_MAX);

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, completedSubsteps: nextDone } : t
          ),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
          substeps: target.substeps,
          completedSubsteps: nextDone,
          estimatedMinutes: target.estimatedMinutes,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [tasks, uid]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== taskId),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
      } catch (err) {
        reportFirestoreError(err, OperationType.DELETE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [uid]
  );

  const addBrainDump = useCallback(
    async (content: string) => {
      const clean = clampString(content, BLUEPRINT_LIMITS.DUMP_CONTENT_MAX);
      if (!clean) return;

      if (!uid) {
        const item: BrainDumpItem = {
          id: `bd-${Date.now()}`,
          ownerId: 'local',
          content: clean,
          processed: false,
        };
        setLocalData((prev) => ({ ...prev, brainDumps: [item, ...prev.brainDumps] }));
        return;
      }

      const ref = doc(collection(db, 'users', uid, 'brainDumps'));
      try {
        await setDoc(ref, {
          ownerId: uid,
          content: clean,
          processed: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.CREATE, `users/${uid}/brainDumps/${ref.id}`);
      }
    },
    [uid]
  );

  const markBrainDumpsProcessed = useCallback(
    async (ids: string[]) => {
      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          brainDumps: prev.brainDumps.map((d) => (ids.includes(d.id) ? { ...d, processed: true } : d)),
        }));
        return;
      }
      for (const id of ids) {
        try {
          await updateDoc(doc(db, 'users', uid, 'brainDumps', id), {
            processed: true,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/brainDumps/${id}`);
        }
      }
    },
    [uid]
  );

  const deleteBrainDump = useCallback(
    async (id: string) => {
      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          brainDumps: prev.brainDumps.filter((d) => d.id !== id),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'users', uid, 'brainDumps', id));
      } catch (err) {
        reportFirestoreError(err, OperationType.DELETE, `users/${uid}/brainDumps/${id}`);
      }
    },
    [uid]
  );

  const toggleHabit = useCallback(
    async (habitKey: keyof HabitsMap) => {
      const nextHabits: HabitsMap = {
        ...todayLog.habits,
        [habitKey]: !todayLog.habits[habitKey],
      };
      const allCompleted = Object.values(nextHabits).every(Boolean);
      const shouldAward = allCompleted && !todayLog.routineXpAwarded;
      const nextRoutineXpAwarded = todayLog.routineXpAwarded || shouldAward;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...todayLog,
              habits: nextHabits,
              routineXpAwarded: nextRoutineXpAwarded,
            },
          },
        }));
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
        return;
      }

      try {
        await ensureRemoteTodayLog();
        await updateDoc(doc(db, 'users', uid, 'dailyLogs', todayKey), {
          habits: nextHabits,
          routineXpAwarded: nextRoutineXpAwarded,
          updatedAt: serverTimestamp(),
        });
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/dailyLogs/${todayKey}`);
      }
    },
    [todayLog, uid, todayKey, awardXp, showNudge, ensureRemoteTodayLog]
  );

  const updateMoodMetrics = useCallback(
    async (metrics: MoodMetricsMap) => {
      const sanitized: MoodMetricsMap = {
        energy: Math.max(1, Math.min(5, Math.round(metrics.energy))),
        anxiety: Math.max(1, Math.min(5, Math.round(metrics.anxiety))),
        focus: Math.max(1, Math.min(5, Math.round(metrics.focus))),
        productivity: Math.max(1, Math.min(5, Math.round(metrics.productivity))),
        sleepQuality: Math.max(1, Math.min(5, Math.round(metrics.sleepQuality))),
      };

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...todayLog,
              moodMetrics: sanitized,
            },
          },
        }));
        return;
      }

      try {
        await ensureRemoteTodayLog();
        await updateDoc(doc(db, 'users', uid, 'dailyLogs', todayKey), {
          moodMetrics: sanitized,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/dailyLogs/${todayKey}`);
      }
    },
    [uid, todayKey, todayLog, ensureRemoteTodayLog]
  );

  const recordFocusSession = useCallback(
    async (minutes: number, isPomodoroCycle: boolean) => {
      const nextMinutes = Math.min(1440, todayLog.focusMinutesTotal + Math.max(1, Math.round(minutes)));
      const nextCycles = Math.min(50, todayLog.pomodoroCycles + (isPomodoroCycle ? 1 : 0));

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...todayLog,
              focusMinutesTotal: nextMinutes,
              pomodoroCycles: nextCycles,
            },
          },
        }));
        return;
      }

      try {
        await ensureRemoteTodayLog();
        await updateDoc(doc(db, 'users', uid, 'dailyLogs', todayKey), {
          focusMinutesTotal: nextMinutes,
          pomodoroCycles: nextCycles,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/dailyLogs/${todayKey}`);
      }
    },
    [todayLog, uid, todayKey, ensureRemoteTodayLog]
  );

  const addShiftPatient = useCallback(
    async (label: string, sector: string, pendingNotes = '') => {
      const cleanLabel = clampString(label, BLUEPRINT_LIMITS.SLOT_LABEL_MAX) || `Leito ${shiftPatients.length + 1}`;
      const cleanSector = clampString(sector, BLUEPRINT_LIMITS.SLOT_SECTOR_MAX);
      const cleanNotes = clampString(pendingNotes, BLUEPRINT_LIMITS.SLOT_NOTES_MAX);

      if (!uid) {
        const slot: ShiftPatientSlot = {
          id: `sp-${Date.now()}`,
          ownerId: 'local',
          label: cleanLabel,
          sector: cleanSector,
          checklist: { ...DEFAULT_SHIFT_CHECKLIST },
          pendingNotes: cleanNotes,
          shiftCompleted: false,
        };
        setLocalData((prev) => ({ ...prev, shiftPatients: [...prev.shiftPatients, slot] }));
        return;
      }

      const ref = doc(collection(db, 'users', uid, 'shiftPatients'));
      try {
        await setDoc(ref, {
          ownerId: uid,
          label: cleanLabel,
          sector: cleanSector,
          checklist: { ...DEFAULT_SHIFT_CHECKLIST },
          pendingNotes: cleanNotes,
          shiftCompleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.CREATE, `users/${uid}/shiftPatients/${ref.id}`);
      }
    },
    [shiftPatients.length, uid]
  );

  const updateShiftPatientNotes = useCallback(
    async (slotId: string, pendingNotes: string) => {
      const slot = shiftPatients.find((s) => s.id === slotId);
      if (!slot) return;
      const cleanNotes = clampString(pendingNotes, BLUEPRINT_LIMITS.SLOT_NOTES_MAX);
      if (cleanNotes === (slot.pendingNotes || '')) return;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          shiftPatients: prev.shiftPatients.map((s) =>
            s.id === slotId ? { ...s, pendingNotes: cleanNotes } : s
          ),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'shiftPatients', slotId), {
          pendingNotes: cleanNotes,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/shiftPatients/${slotId}`);
      }
    },
    [shiftPatients, uid]
  );

  const toggleShiftChecklistItem = useCallback(
    async (slotId: string, key: keyof ShiftChecklistMap) => {
      const slot = shiftPatients.find((s) => s.id === slotId);
      if (!slot) return;
      const nextChecklist = { ...slot.checklist, [key]: !slot.checklist[key] };

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          shiftPatients: prev.shiftPatients.map((s) =>
            s.id === slotId ? { ...s, checklist: nextChecklist } : s
          ),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'shiftPatients', slotId), {
          checklist: nextChecklist,
          shiftCompleted: slot.shiftCompleted,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/shiftPatients/${slotId}`);
      }
    },
    [shiftPatients, uid]
  );

  const completePatientShift = useCallback(
    async (slotId: string) => {
      const slot = shiftPatients.find((s) => s.id === slotId);
      if (!slot || slot.shiftCompleted) return;
      const allChecked: ShiftChecklistMap = {
        evolutions: true,
        prescriptions: true,
        reevaluations: true,
        exams: true,
        discharges: true,
        pendings: true,
        transfers: true,
        recipes: true,
      };

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          shiftPatients: prev.shiftPatients.map((s) =>
            s.id === slotId ? { ...s, checklist: allChecked, shiftCompleted: true } : s
          ),
        }));
        await awardXp(XP_REWARDS.SHIFT);
        showNudge(`Plantão concluído com cuidado! +${XP_REWARDS.SHIFT} XP`);
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'shiftPatients', slotId), {
          checklist: allChecked,
          shiftCompleted: true,
          updatedAt: serverTimestamp(),
        });
        await awardXp(XP_REWARDS.SHIFT);
        showNudge(`Plantão concluído com cuidado! +${XP_REWARDS.SHIFT} XP`);
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/shiftPatients/${slotId}`);
      }
    },
    [shiftPatients, uid, awardXp, showNudge]
  );

  const deleteShiftPatient = useCallback(
    async (slotId: string) => {
      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          shiftPatients: prev.shiftPatients.filter((s) => s.id !== slotId),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'users', uid, 'shiftPatients', slotId));
      } catch (err) {
        reportFirestoreError(err, OperationType.DELETE, `users/${uid}/shiftPatients/${slotId}`);
      }
    },
    [uid]
  );

  const addBook = useCallback(
    async (input: {
      title: string;
      author?: string;
      rating: number;
      finishedDate?: string;
      notes?: string;
    }) => {
      const cleanTitle = clampString(input.title, BLUEPRINT_LIMITS.BOOK_TITLE_MAX);
      if (!cleanTitle) return;
      const cleanAuthor = clampString(input.author || '', BLUEPRINT_LIMITS.BOOK_AUTHOR_MAX);
      const cleanRating = Math.max(1, Math.min(5, Math.round(input.rating)));
      const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(input.finishedDate || '')
        ? (input.finishedDate as string)
        : todayKey;
      const cleanNotes = clampString(input.notes || '', BLUEPRINT_LIMITS.BOOK_NOTES_MAX);

      if (!uid) {
        const book: ReadingBook = {
          id: `bk-${Date.now()}`,
          ownerId: 'local',
          title: cleanTitle,
          author: cleanAuthor,
          rating: cleanRating,
          finishedDate: cleanDate,
          notes: cleanNotes,
        };
        setLocalData((prev) => ({ ...prev, books: [book, ...prev.books] }));
        return;
      }

      const ref = doc(collection(db, 'users', uid, 'books'));
      try {
        await setDoc(ref, {
          ownerId: uid,
          title: cleanTitle,
          author: cleanAuthor,
          rating: cleanRating,
          finishedDate: cleanDate,
          notes: cleanNotes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.CREATE, `users/${uid}/books/${ref.id}`);
      }
    },
    [todayKey, uid]
  );

  const updateBookRating = useCallback(
    async (bookId: string, rating: number) => {
      const book = books.find((b) => b.id === bookId);
      if (!book) return;
      const cleanRating = Math.max(1, Math.min(5, Math.round(rating)));
      if (cleanRating === book.rating) return;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          books: prev.books.map((b) => (b.id === bookId ? { ...b, rating: cleanRating } : b)),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'books', bookId), {
          rating: cleanRating,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/books/${bookId}`);
      }
    },
    [books, uid]
  );

  const updateBookNotes = useCallback(
    async (bookId: string, notes: string) => {
      const book = books.find((b) => b.id === bookId);
      if (!book) return;
      const cleanNotes = clampString(notes, BLUEPRINT_LIMITS.BOOK_NOTES_MAX);
      if (cleanNotes === (book.notes || '')) return;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          books: prev.books.map((b) => (b.id === bookId ? { ...b, notes: cleanNotes } : b)),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'books', bookId), {
          notes: cleanNotes,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/books/${bookId}`);
      }
    },
    [books, uid]
  );

  const deleteBook = useCallback(
    async (bookId: string) => {
      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          books: prev.books.filter((b) => b.id !== bookId),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'users', uid, 'books', bookId));
      } catch (err) {
        reportFirestoreError(err, OperationType.DELETE, `users/${uid}/books/${bookId}`);
      }
    },
    [uid]
  );

  const updateWaterIntake = useCallback(
    async (cups: number, goalCups?: number) => {
      const nextCups = Math.max(0, Math.min(BLUEPRINT_LIMITS.WATER_CUPS_MAX, Math.round(cups)));
      const nextGoal = Math.max(
        BLUEPRINT_LIMITS.WATER_GOAL_MIN,
        Math.min(
          BLUEPRINT_LIMITS.WATER_GOAL_MAX,
          Math.round(goalCups ?? (todayLog.waterGoalCups || 8))
        )
      );
      if (nextCups === todayLog.waterCups && nextGoal === todayLog.waterGoalCups) return;

      const waterDone = nextCups >= nextGoal;
      const nextHabits: HabitsMap = {
        ...todayLog.habits,
        water: waterDone,
      };
      const allCompleted = Object.values(nextHabits).every(Boolean);
      const shouldAward = allCompleted && !todayLog.routineXpAwarded;
      const nextRoutineXpAwarded = todayLog.routineXpAwarded || shouldAward;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...todayLog,
              waterCups: nextCups,
              waterGoalCups: nextGoal,
              habits: nextHabits,
              routineXpAwarded: nextRoutineXpAwarded,
            },
          },
        }));
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
        return;
      }

      try {
        await ensureRemoteTodayLog();
        await updateDoc(doc(db, 'users', uid, 'dailyLogs', todayKey), {
          waterCups: nextCups,
          waterGoalCups: nextGoal,
          habits: nextHabits,
          routineXpAwarded: nextRoutineXpAwarded,
          updatedAt: serverTimestamp(),
        });
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/dailyLogs/${todayKey}`);
      }
    },
    [todayLog, uid, todayKey, awardXp, showNudge, ensureRemoteTodayLog]
  );

  const addMedication = useCallback(
    async (input: {
      name: string;
      time: string;
      note?: string;
      repeatMode?: MedicationRepeatMode;
      repeatDays?: number[];
      intervalDays?: number;
      startDate?: string;
    }) => {
      const cleanName = clampString(input.name, BLUEPRINT_LIMITS.MED_NAME_MAX);
      if (!cleanName) return;
      const cleanTime = /^\d{2}:\d{2}$/.test(input.time) ? input.time : '08:00';
      const cleanNote = clampString(input.note || '', BLUEPRINT_LIMITS.MED_NOTE_MAX);
      const repeatMode: MedicationRepeatMode = VALID_REPEAT_MODES.includes(
        input.repeatMode || 'daily'
      )
        ? (input.repeatMode as MedicationRepeatMode) || 'daily'
        : 'daily';
      const repeatDays = repeatMode === 'weekdays' ? sanitizeRepeatDays(input.repeatDays) : [];
      const intervalDays = Math.max(
        BLUEPRINT_LIMITS.MED_INTERVAL_MIN,
        Math.min(BLUEPRINT_LIMITS.MED_INTERVAL_MAX, Math.round(Number(input.intervalDays || 2)))
      );
      const startDate =
        typeof input.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.startDate)
          ? input.startDate
          : todayKey;

      if (!uid) {
        const med: PersonalMedication = {
          id: `med-${Date.now()}`,
          ownerId: 'local',
          name: cleanName,
          time: cleanTime,
          note: cleanNote,
          repeatMode,
          repeatDays,
          intervalDays,
          startDate,
        };
        setLocalData((prev) => ({ ...prev, medications: [...prev.medications, med] }));
        return;
      }

      const ref = doc(collection(db, 'users', uid, 'medications'));
      try {
        await setDoc(ref, {
          ownerId: uid,
          name: cleanName,
          time: cleanTime,
          note: cleanNote,
          repeatMode,
          repeatDays,
          intervalDays,
          startDate,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.CREATE, `users/${uid}/medications/${ref.id}`);
      }
    },
    [uid, todayKey]
  );

  const updateMedication = useCallback(
    async (
      medId: string,
      input: {
        name: string;
        time: string;
        note?: string;
        repeatMode?: MedicationRepeatMode;
        repeatDays?: number[];
        intervalDays?: number;
        startDate?: string;
      }
    ) => {
      const cleanName = clampString(input.name, BLUEPRINT_LIMITS.MED_NAME_MAX);
      if (!cleanName) return;
      const cleanTime = /^\d{2}:\d{2}$/.test(input.time) ? input.time : '08:00';
      const cleanNote = clampString(input.note || '', BLUEPRINT_LIMITS.MED_NOTE_MAX);
      const repeatMode: MedicationRepeatMode = VALID_REPEAT_MODES.includes(
        input.repeatMode || 'daily'
      )
        ? (input.repeatMode as MedicationRepeatMode) || 'daily'
        : 'daily';
      const repeatDays = repeatMode === 'weekdays' ? sanitizeRepeatDays(input.repeatDays) : [];
      const intervalDays = Math.max(
        BLUEPRINT_LIMITS.MED_INTERVAL_MIN,
        Math.min(BLUEPRINT_LIMITS.MED_INTERVAL_MAX, Math.round(Number(input.intervalDays || 2)))
      );
      const startDate =
        typeof input.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.startDate)
          ? input.startDate
          : todayKey;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          medications: prev.medications.map((m) =>
            m.id === medId
              ? {
                  ...m,
                  name: cleanName,
                  time: cleanTime,
                  note: cleanNote,
                  repeatMode,
                  repeatDays,
                  intervalDays,
                  startDate,
                }
              : m
          ),
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid, 'medications', medId), {
          name: cleanName,
          time: cleanTime,
          note: cleanNote,
          repeatMode,
          repeatDays,
          intervalDays,
          startDate,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/medications/${medId}`);
      }
    },
    [uid, todayKey]
  );

  const deleteMedication = useCallback(
    async (medId: string) => {
      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          medications: prev.medications.filter((m) => m.id !== medId),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'users', uid, 'medications', medId));
      } catch (err) {
        reportFirestoreError(err, OperationType.DELETE, `users/${uid}/medications/${medId}`);
      }
    },
    [uid]
  );

  const toggleMedicationTakenToday = useCallback(
    async (medId: string) => {
      const currentTaken = todayLog.medicationsTaken || [];
      const exists = currentTaken.includes(medId);
      const nextTaken = (
        exists ? currentTaken.filter((id) => id !== medId) : [...currentTaken, medId]
      ).slice(0, BLUEPRINT_LIMITS.MED_TAKEN_ARRAY_MAX);

      const scheduledToday = medications.filter((m) => isMedicationScheduledForDate(m, todayKey));
      const allMedsDone =
        scheduledToday.length > 0
          ? scheduledToday.every((m) => nextTaken.includes(m.id))
          : nextTaken.length > 0;
      const nextHabits: HabitsMap = {
        ...todayLog.habits,
        medication: allMedsDone,
      };
      const allCompleted = Object.values(nextHabits).every(Boolean);
      const shouldAward = allCompleted && !todayLog.routineXpAwarded;
      const nextRoutineXpAwarded = todayLog.routineXpAwarded || shouldAward;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...todayLog,
              medicationsTaken: nextTaken,
              habits: nextHabits,
              routineXpAwarded: nextRoutineXpAwarded,
            },
          },
        }));
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
        return;
      }

      try {
        await ensureRemoteTodayLog();
        await updateDoc(doc(db, 'users', uid, 'dailyLogs', todayKey), {
          medicationsTaken: nextTaken,
          habits: nextHabits,
          routineXpAwarded: nextRoutineXpAwarded,
          updatedAt: serverTimestamp(),
        });
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/dailyLogs/${todayKey}`);
      }
    },
    [todayLog, medications, uid, todayKey, awardXp, showNudge, ensureRemoteTodayLog]
  );

  const addFoodEntry = useCallback(
    async (input: { mealType: MealType; description: string; time: string }) => {
      const cleanDesc = clampString(input.description, BLUEPRINT_LIMITS.FOOD_DESC_MAX);
      if (!cleanDesc) return;
      const validMealTypes: MealType[] = ['breakfast', 'lunch', 'snack', 'dinner', 'supper'];
      const mealType: MealType = validMealTypes.includes(input.mealType) ? input.mealType : 'snack';
      const cleanTime = /^\d{2}:\d{2}$/.test(input.time) ? input.time : '12:00';

      const nextHabits: HabitsMap = {
        ...todayLog.habits,
        food: true,
      };
      const allCompleted = Object.values(nextHabits).every(Boolean);
      const shouldAward = allCompleted && !todayLog.routineXpAwarded;
      const nextRoutineXpAwarded = todayLog.routineXpAwarded || shouldAward;

      if (!uid) {
        const entry: FoodEntry = {
          id: `fd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          ownerId: 'local',
          dateKey: todayKey,
          mealType,
          description: cleanDesc,
          time: cleanTime,
        };
        setLocalData((prev) => ({
          ...prev,
          foodEntries: [...prev.foodEntries, entry],
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...todayLog,
              habits: nextHabits,
              routineXpAwarded: nextRoutineXpAwarded,
            },
          },
        }));
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
        return;
      }

      const ref = doc(collection(db, 'users', uid, 'foodEntries'));
      try {
        await setDoc(ref, {
          ownerId: uid,
          dateKey: todayKey,
          mealType,
          description: cleanDesc,
          time: cleanTime,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (!todayLog.habits.food) {
          await ensureRemoteTodayLog();
          await updateDoc(doc(db, 'users', uid, 'dailyLogs', todayKey), {
            habits: nextHabits,
            routineXpAwarded: nextRoutineXpAwarded,
            updatedAt: serverTimestamp(),
          });
          if (shouldAward) {
            await awardXp(XP_REWARDS.ROUTINE);
            showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
          }
        }
      } catch (err) {
        reportFirestoreError(err, OperationType.CREATE, `users/${uid}/foodEntries/${ref.id}`);
      }
    },
    [uid, todayKey, todayLog, ensureRemoteTodayLog, awardXp, showNudge]
  );

  const deleteFoodEntry = useCallback(
    async (entryId: string) => {
      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          foodEntries: prev.foodEntries.filter((f) => f.id !== entryId),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'users', uid, 'foodEntries', entryId));
      } catch (err) {
        reportFirestoreError(err, OperationType.DELETE, `users/${uid}/foodEntries/${entryId}`);
      }
    },
    [uid]
  );

  const updateSleepHours = useCallback(
    async (hours: number, goalHours?: number) => {
      const rounded = Math.round(hours * 2) / 2;
      const nextHours = Math.max(
        BLUEPRINT_LIMITS.SLEEP_HOURS_MIN,
        Math.min(BLUEPRINT_LIMITS.SLEEP_HOURS_MAX, rounded)
      );
      const nextGoal = Math.max(
        BLUEPRINT_LIMITS.SLEEP_GOAL_MIN,
        Math.min(
          BLUEPRINT_LIMITS.SLEEP_GOAL_MAX,
          Math.round(goalHours ?? (todayLog.sleepGoalHours || 8))
        )
      );
      if (nextHours === todayLog.sleepHours && nextGoal === todayLog.sleepGoalHours) return;

      const sleepDone = nextHours >= nextGoal;
      const nextHabits: HabitsMap = {
        ...todayLog.habits,
        sleep: sleepDone,
      };
      const allCompleted = Object.values(nextHabits).every(Boolean);
      const shouldAward = allCompleted && !todayLog.routineXpAwarded;
      const nextRoutineXpAwarded = todayLog.routineXpAwarded || shouldAward;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...todayLog,
              sleepHours: nextHours,
              sleepGoalHours: nextGoal,
              habits: nextHabits,
              routineXpAwarded: nextRoutineXpAwarded,
            },
          },
        }));
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
        return;
      }

      try {
        await ensureRemoteTodayLog();
        await updateDoc(doc(db, 'users', uid, 'dailyLogs', todayKey), {
          sleepHours: nextHours,
          sleepGoalHours: nextGoal,
          habits: nextHabits,
          routineXpAwarded: nextRoutineXpAwarded,
          updatedAt: serverTimestamp(),
        });
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/dailyLogs/${todayKey}`);
      }
    },
    [todayLog, uid, todayKey, awardXp, showNudge, ensureRemoteTodayLog]
  );

  const setQuickMood = useCallback(
    async (mood: Exclude<EnergyCheckIn, ''>) => {
      const nextHabits: HabitsMap = {
        ...todayLog.habits,
        mood: true,
      };
      const allCompleted = Object.values(nextHabits).every(Boolean);
      const shouldAward = allCompleted && !todayLog.routineXpAwarded;
      const nextRoutineXpAwarded = todayLog.routineXpAwarded || shouldAward;

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...todayLog,
              quickMood: mood,
              habits: nextHabits,
              routineXpAwarded: nextRoutineXpAwarded,
            },
          },
        }));
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
        return;
      }

      try {
        await ensureRemoteTodayLog();
        await updateDoc(doc(db, 'users', uid, 'dailyLogs', todayKey), {
          quickMood: mood,
          habits: nextHabits,
          routineXpAwarded: nextRoutineXpAwarded,
          updatedAt: serverTimestamp(),
        });
        if (shouldAward) {
          await awardXp(XP_REWARDS.ROUTINE);
          showNudge(`Cuidado essencial concluído! +${XP_REWARDS.ROUTINE} XP`);
        }
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/dailyLogs/${todayKey}`);
      }
    },
    [todayLog, uid, todayKey, awardXp, showNudge, ensureRemoteTodayLog]
  );

  const logGymDay = useCallback(
    async (input: {
      dateKey?: string;
      gymDone?: boolean;
      gymRestDay?: boolean;
      gymType?: GymWorkoutType;
      gymMinutes?: number;
      gymNote?: string;
    }) => {
      const targetKey =
        input.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(input.dateKey) ? input.dateKey : todayKey;
      const existing = historyLogs.find((l) => l.dateKey === targetKey);

      let nextGymDone = Boolean(existing?.gymDone);
      let nextGymRestDay = Boolean(existing?.gymRestDay);

      if (input.gymDone === true) {
        nextGymDone = true;
        nextGymRestDay = false;
      } else if (input.gymRestDay === true) {
        nextGymRestDay = true;
        nextGymDone = false;
      } else {
        if (input.gymDone === false) nextGymDone = false;
        if (input.gymRestDay === false) nextGymRestDay = false;
      }

      const rawType = input.gymType !== undefined ? input.gymType : existing?.gymType || '';
      const nextGymType: GymWorkoutType = VALID_GYM_TYPES.includes(rawType) ? rawType : '';
      const nextGymMinutes = Math.max(
        0,
        Math.min(
          BLUEPRINT_LIMITS.GYM_MINUTES_MAX,
          Math.round(Number(input.gymMinutes ?? (existing?.gymMinutes || 0)))
        )
      );
      const nextGymNote = clampString(
        input.gymNote !== undefined ? input.gymNote : existing?.gymNote || '',
        BLUEPRINT_LIMITS.GYM_NOTE_MAX
      );

      const shouldAward = nextGymDone && !existing?.gymXpAwarded;
      const nextGymXpAwarded = Boolean(existing?.gymXpAwarded) || shouldAward;

      if (!uid) {
        setLocalData((prev) => {
          const prevLog: DailyLog = prev.dailyLogs[targetKey] || {
            ownerId: 'local',
            dateKey: targetKey,
            energyCheckIn: '',
            habits: { ...DEFAULT_HABITS },
            routineXpAwarded: false,
            moodMetrics: { ...DEFAULT_MOOD_METRICS },
            focusMinutesTotal: 0,
            pomodoroCycles: 0,
            waterCups: 0,
            waterGoalCups: 8,
            medicationsTaken: [],
            sleepHours: 0,
            sleepGoalHours: 8,
            quickMood: '',
          };
          return {
            ...prev,
            dailyLogs: {
              ...prev.dailyLogs,
              [targetKey]: {
                ...prevLog,
                gymDone: nextGymDone,
                gymRestDay: nextGymRestDay,
                gymType: nextGymType,
                gymMinutes: nextGymMinutes,
                gymNote: nextGymNote,
                gymXpAwarded: nextGymXpAwarded,
              },
            },
          };
        });
        if (shouldAward) {
          await awardXp(XP_REWARDS.GYM);
          showNudge(`Treino registrado! +${XP_REWARDS.GYM} XP`);
        } else if (nextGymDone) {
          showNudge('Treino atualizado com carinho.');
        } else if (nextGymRestDay) {
          showNudge('Dia de descanso registrado — recuperar também faz parte.');
        }
        return;
      }

      try {
        await ensureRemoteLogForDate(targetKey);
        await updateDoc(doc(db, 'users', uid, 'dailyLogs', targetKey), {
          gymDone: nextGymDone,
          gymRestDay: nextGymRestDay,
          gymType: nextGymType,
          gymMinutes: nextGymMinutes,
          gymNote: nextGymNote,
          gymXpAwarded: nextGymXpAwarded,
          updatedAt: serverTimestamp(),
        });
        if (shouldAward) {
          await awardXp(XP_REWARDS.GYM);
          showNudge(`Treino registrado! +${XP_REWARDS.GYM} XP`);
        } else if (nextGymDone) {
          showNudge('Treino atualizado com carinho.');
        } else if (nextGymRestDay) {
          showNudge('Dia de descanso registrado — recuperar também faz parte.');
        }
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}/dailyLogs/${targetKey}`);
      }
    },
    [todayKey, historyLogs, uid, awardXp, showNudge, ensureRemoteLogForDate]
  );

  const updateProfileAndSettings = useCallback(
    async (displayName: string, settings: UserSettings) => {
      const cleanName = clampString(displayName, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Yasmim';
      const cleanSettings = sanitizeSettings(settings);

      if (!uid) {
        setLocalData((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            displayName: cleanName,
            settings: cleanSettings,
          },
        }));
        return;
      }

      try {
        await updateDoc(doc(db, 'users', uid), {
          displayName: cleanName,
          settings: cleanSettings,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        reportFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [uid]
  );

  const updateGymWeeklyGoal = useCallback(
    async (goal: number) => {
      const clamped = Math.max(
        BLUEPRINT_LIMITS.GYM_WEEKLY_GOAL_MIN,
        Math.min(BLUEPRINT_LIMITS.GYM_WEEKLY_GOAL_MAX, Math.round(goal))
      );
      await updateProfileAndSettings(profile.displayName, {
        ...profile.settings,
        gymWeeklyGoal: clamped,
      });
    },
    [profile.displayName, profile.settings, updateProfileAndSettings]
  );

  const updateProfileAvatar = useCallback(
    async (avatar: string) => {
      const sanitized = sanitizeProfileAvatar(avatar);
      await updateProfileAndSettings(profile.displayName, {
        ...profile.settings,
        profileAvatar: sanitized,
      });
    },
    [profile.displayName, profile.settings, updateProfileAndSettings]
  );

  const value: CopilotContextValue = {
    authReady,
    user,
    authError,
    profile,
    tasks,
    brainDumps,
    todayLog,
    historyLogs,
    shiftPatients,
    books,
    medications,
    foodEntries,
    welcomeBackBanner,
    dismissWelcomeBackBanner: () => setWelcomeBackBanner(false),
    nudgeToast,
    showNudge,
    prioritySwapCandidate,
    cancelPrioritySwap: () => setPrioritySwapCandidate(null),
    confirmPrioritySwap,
    signInWithGoogle,
    signInWithApple,
    signOutUser,
    setEnergyCheckIn,
    addTask,
    completeTask,
    toggleTaskPriority,
    updateTaskSchedule,
    updateTaskSubsteps,
    toggleTaskSubstepDone,
    deleteTask,
    addBrainDump,
    markBrainDumpsProcessed,
    deleteBrainDump,
    toggleHabit,
    updateMoodMetrics,
    recordFocusSession,
    addShiftPatient,
    updateShiftPatientNotes,
    toggleShiftChecklistItem,
    completePatientShift,
    deleteShiftPatient,
    addBook,
    updateBookRating,
    updateBookNotes,
    deleteBook,
    updateWaterIntake,
    addMedication,
    updateMedication,
    deleteMedication,
    toggleMedicationTakenToday,
    addFoodEntry,
    deleteFoodEntry,
    updateSleepHours,
    setQuickMood,
    logGymDay,
    updateGymWeeklyGoal,
    updateProfileAvatar,
    updateProfileAndSettings,
  };

  return <CopilotContext.Provider value={value}>{children}</CopilotContext.Provider>;
};

export function useCopilot() {
  const ctx = useContext(CopilotContext);
  if (!ctx) throw new Error('useCopilot must be used within CopilotProvider');
  return ctx;
}
