export type NavTab = 'today' | 'workout' | 'nutrition' | 'schedule' | 'progress';

export type WorkoutDayId = 'A' | 'B' | 'C';

export type ShiftCode =
  | 'WOL'
  | 'ODB'
  | 'WORK_11_5'
  | 'WORK_11'
  | 'WORK_8'
  | 'WORK_7'
  | 'SW_ZAMK'
  | 'URLOP'
  | 'CUSTOM_WORK';

export interface DaySchedule {
  date: string; // YYYY-MM-DD
  shiftCode: ShiftCode;
  startTime?: string; // e.g. '09:30'
  hours: number; // e.g. 11.5, 11, 8, 7, 0
  hasLive: boolean; // MR JOKER live stream
  plannedWorkout?: WorkoutDayId | 'NONE';
  note?: string;
}

export interface UserProfile {
  name: string;
  salonCode: string; // FA141
  startWeight: number; // 108.0
  currentWeight: number;
  targetWeight: number;
  heightCm: number; // 180
  waistCm: number;
  bmrKcal: number; // from Watch Ultra or Mifflin
  useDynamicCalorieTarget: boolean;
  manualCalorieTarget: number; // 2300
  proteinTargetG: number; // 190
  carbsTargetG: number;
  fatTargetG: number;
  waterTargetLiters: number; // 3.5
  baseSteps: number; // 5000
  stepsBonus: number; // 2500 -> 7500
  geminiApiKey: string;
  geminiModel: string; // 'gemini-4-hydrogen' (Top #1 Free Tier model in Google AI Studio)
  geminiThinkingLevel?: 'low' | 'medium' | 'high' | 'xhigh';
  geminiAutoFallbackFree?: boolean;
}

export type MuscleGroup =
  | 'Klatka'
  | 'Plecy'
  | 'Barki'
  | 'Czworogłowe'
  | 'Dwugłowe / Pośladki'
  | 'Biceps'
  | 'Triceps'
  | 'Łydki'
  | 'Brzuch / Core';

export interface ExerciseAlternative {
  id: string;
  name: string;
  equipmentNote: string;
}

export interface ExerciseTemplate {
  id: string;
  dayId: WorkoutDayId;
  order: number;
  name: string;
  setsCount: number;
  minReps: number;
  maxReps: number;
  repUnit?: 'powt.' | 'powt./str.' | 'm' | 'sek.';
  tempo?: string;
  restSeconds: number; // 90 for main, 60 for accessory
  isMainLift: boolean;
  muscleGroup: MuscleGroup;
  secondaryMuscles?: MuscleGroup[];
  supersetGroup?: string; // e.g. 'SS_A1'
  finisherType?: 'DROPSET_20_15_10' | 'HIIT_40_20_8' | 'PLANK_CORE';
  coachingTip: string;
  alternatives: ExerciseAlternative[];
}

export interface SetLogEntry {
  setNumber: number;
  weightKg: number;
  reps: number;
  rir?: number; // Reps in Reserve (0, 1, 2, 3)
  completed: boolean;
  isPR?: boolean;
}

export interface ExerciseSessionLog {
  exerciseId: string;
  exerciseName: string;
  swappedVariantName?: string;
  muscleGroup: MuscleGroup;
  sets: SetLogEntry[];
  note?: string;
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  timestamp: string; // ISO
  dayId: WorkoutDayId;
  dayTitle: string;
  durationMinutes: number;
  totalTonnageKg: number;
  completedSets: number;
  prCount: number;
  hiitCompleted?: boolean;
  dropsetCompleted?: boolean;
  isBaselineSeed?: boolean;
  note?: string;
  exercises: ExerciseSessionLog[];
}

export type MealPlanMode = 'WORK_11_5' | 'FREE_TRAINING';

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  slotId: string; // e.g. 'w_0800', 'w_1330', 'f_post', etc.
  slotLabel: string;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  source: 'manual' | 'barcode' | 'ai_vision' | 'rescue_11_5' | 'ai_recipe';
  createdAt: string;
}

export interface CustomSavedFood {
  id: string;
  barcode?: string;
  name: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  defaultGrams: number;
}

export interface DailyMetricsLog {
  date: string; // YYYY-MM-DD
  waterBottles: number; // 0..7+ (each = 0.5L)
  steps: number;
  mealModeOverride?: MealPlanMode;
}

export interface MealPrepChecklistState {
  [marathonKey: string]: {
    checkedIds: string[];
    customItems: { id: string; text: string; done: boolean }[];
  };
}

export interface BiaEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  skeletalMuscleKg?: number;
  bodyFatPercent?: number;
  bodyFatMassKg?: number;
  bodyWaterKg?: number;
  bmrKcal?: number;
  waistCm?: number;
  source: 'manual' | 'ai_ocr' | 'samsung_csv' | 'watch_url_sync' | 'initial';
  note?: string;
}

export interface PhysiquePhotoRecord {
  id: string;
  date: string; // YYYY-MM-DD
  pose: 'Przód' | 'Bok' | 'Tył';
  weightKg: number;
  waistCm?: number;
  bodyFatPercent?: number;
  dataUrl: string; // compressed JPEG stored in IndexedDB
  createdAt: string;
}

export interface AppPersistedState {
  version: number;
  profile: UserProfile;
  schedule: Record<string, DaySchedule>;
  workoutSessions: WorkoutSession[];
  meals: MealEntry[];
  customFoods: CustomSavedFood[];
  dailyLogs: Record<string, DailyMetricsLog>;
  mealPrepChecklists: MealPrepChecklistState;
  biaEntries: BiaEntry[];
}
