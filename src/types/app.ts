export type EnergyCheckIn = 'excellent' | 'good' | 'normal' | 'low' | 'overloaded' | '';
export type TaskStatus = 'pending' | 'completed' | 'archived';
export type TaskEnergyLevel = 'low' | 'medium' | 'high';
export type ThemePreference = 'light' | 'dark' | 'system';
export type AccentColor = 'sage' | 'ocean' | 'amber' | 'lavender';
export type FontFamilyOption = 'jakarta' | 'dm' | 'hyperlegible';
export type FontScaleOption = 'normal' | 'large' | 'xlarge';
export type AppView = 'agora' | 'timeline' | 'plantao' | 'estudos' | 'leitura' | 'humor';

export const BLUEPRINT_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  TASK_TITLE_MAX: 200,
  SUBSTEP_MAX: 160,
  SUBSTEPS_ARRAY_MAX: 10,
  DUMP_CONTENT_MAX: 500,
  SLOT_LABEL_MAX: 40,
  SLOT_SECTOR_MAX: 40,
  SLOT_NOTES_MAX: 500,
  BOOK_TITLE_MAX: 140,
  BOOK_AUTHOR_MAX: 100,
  BOOK_NOTES_MAX: 400,
  MED_NAME_MAX: 80,
  MED_NOTE_MAX: 120,
  MED_TAKEN_ARRAY_MAX: 25,
  MED_INTERVAL_MIN: 2,
  MED_INTERVAL_MAX: 90,
  WATER_GOAL_MIN: 1,
  WATER_GOAL_MAX: 20,
  WATER_CUPS_MAX: 30,
  FOOD_DESC_MAX: 200,
  SLEEP_HOURS_MIN: 0,
  SLEEP_HOURS_MAX: 16,
  SLEEP_GOAL_MIN: 4,
  SLEEP_GOAL_MAX: 12,
  GYM_WEEKLY_GOAL_MIN: 1,
  GYM_WEEKLY_GOAL_MAX: 7,
  GYM_MINUTES_MAX: 300,
  GYM_NOTE_MAX: 140,
  ROUTINE_NOTE_MAX: 160,
  TASK_ESTIMATE_MIN: 1,
  TASK_ESTIMATE_MAX: 480,
  PROFILE_AVATAR_MAX: 80000,
} as const;

export const XP_REWARDS = {
  TASK: 10,
  PRIORITY: 25,
  ROUTINE: 15,
  GYM: 20,
  SHIFT: 100,
} as const;

export interface UserSettings {
  theme: ThemePreference;
  accentColor: AccentColor;
  fontFamily: FontFamilyOption;
  fontScale: FontScaleOption;
  highContrast: boolean;
  reducedMotion: boolean;
  workStartHour: number;
  workEndHour: number;
  focusMinutes: 15 | 25 | 45 | 60;
  showTimelineWidget: boolean;
  showHabitsWidget: boolean;
  shiftDays: number[];
  studyRoutineNote: string;
  personalRoutineNote: string;
  gymWeeklyGoal?: number;
  profileAvatar?: string;
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'system',
  accentColor: 'sage',
  fontFamily: 'jakarta',
  fontScale: 'normal',
  highContrast: false,
  reducedMotion: false,
  workStartHour: 7,
  workEndHour: 19,
  focusMinutes: 25,
  showTimelineWidget: true,
  showHabitsWidget: true,
  shiftDays: [2, 5],
  studyRoutineNote: 'Revisão clínica gentil em blocos curtos.',
  personalRoutineNote: 'Água ao acordar e pausa sem telas antes de dormir.',
  gymWeeklyGoal: 3,
  profileAvatar: '',
};

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  xp: number;
  lastActiveDate: string;
  settings: UserSettings;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  status: TaskStatus;
  isPriority: boolean;
  priorityOrder: number;
  estimatedMinutes: number;
  spentMinutes: number;
  scheduledHour: number;
  energyLevel: TaskEnergyLevel;
  isOptional: boolean;
  substeps: string[];
  completedSubsteps: number[];
  dueDate: string;
}

export interface BrainDumpItem {
  id: string;
  ownerId: string;
  content: string;
  processed: boolean;
}

export interface HabitsMap {
  medication: boolean;
  water: boolean;
  food: boolean;
  sleep: boolean;
  mood: boolean;
}

export const DEFAULT_HABITS: HabitsMap = {
  medication: false,
  water: false,
  food: false,
  sleep: false,
  mood: false,
};

export interface MoodMetricsMap {
  energy: number;
  anxiety: number;
  focus: number;
  productivity: number;
  sleepQuality: number;
}

export const DEFAULT_MOOD_METRICS: MoodMetricsMap = {
  energy: 3,
  anxiety: 2,
  focus: 3,
  productivity: 3,
  sleepQuality: 3,
};

export type GymWorkoutType = 'upper' | 'lower' | 'full' | 'cardio' | 'mobility' | 'other' | '';

export interface DailyLog {
  ownerId: string;
  dateKey: string;
  energyCheckIn: EnergyCheckIn;
  habits: HabitsMap;
  routineXpAwarded: boolean;
  moodMetrics: MoodMetricsMap;
  focusMinutesTotal: number;
  pomodoroCycles: number;
  waterCups: number;
  waterGoalCups: number;
  medicationsTaken: string[];
  sleepHours: number;
  sleepGoalHours: number;
  quickMood: EnergyCheckIn;
  gymDone?: boolean;
  gymRestDay?: boolean;
  gymType?: GymWorkoutType;
  gymMinutes?: number;
  gymNote?: string;
  gymXpAwarded?: boolean;
}

export interface ShiftChecklistMap {
  evolutions: boolean;
  prescriptions: boolean;
  reevaluations: boolean;
  exams: boolean;
  discharges: boolean;
  pendings: boolean;
  transfers: boolean;
  recipes: boolean;
}

export const DEFAULT_SHIFT_CHECKLIST: ShiftChecklistMap = {
  evolutions: false,
  prescriptions: false,
  reevaluations: false,
  exams: false,
  discharges: false,
  pendings: false,
  transfers: false,
  recipes: false,
};

export interface ShiftPatientSlot {
  id: string;
  ownerId: string;
  label: string;
  sector: string;
  checklist: ShiftChecklistMap;
  pendingNotes: string;
  shiftCompleted: boolean;
}

export interface ReadingBook {
  id: string;
  ownerId: string;
  title: string;
  author: string;
  rating: number;
  finishedDate: string;
  notes: string;
}

export type MedicationRepeatMode = 'daily' | 'weekdays' | 'interval' | 'as_needed';

export interface PersonalMedication {
  id: string;
  ownerId: string;
  name: string;
  time: string;
  note: string;
  repeatMode?: MedicationRepeatMode;
  repeatDays?: number[];
  intervalDays?: number;
  startDate?: string;
}

export type MealType = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'supper';

export interface FoodEntry {
  id: string;
  ownerId: string;
  dateKey: string;
  mealType: MealType;
  description: string;
  time: string;
}
