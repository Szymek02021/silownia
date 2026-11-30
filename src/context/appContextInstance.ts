import { createContext, useContext } from 'react';
import type {
  AppPersistedState,
  BiaEntry,
  CustomSavedFood,
  DailyMetricsLog,
  DaySchedule,
  MealEntry,
  MealPlanMode,
  NavTab,
  UserProfile,
  WorkoutDayId,
  WorkoutSession,
} from '../types/app';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'emerald' | 'orange' | 'violet' | 'red';
}

export interface ActiveRestTimer {
  active: boolean;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  endTimeMs: number;
}

export interface AppContextValue {
  state: AppPersistedState;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  selectedDate: string;
  setSelectedDate: (dateStr: string) => void;
  selectedWorkoutDay: WorkoutDayId;
  setSelectedWorkoutDay: (day: WorkoutDayId) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;

  effectiveCalorieTarget: number;
  effectiveStepsTarget: number;
  todaySchedule: DaySchedule;
  todayMetrics: DailyMetricsLog;
  todayMeals: MealEntry[];

  updateProfile: (patch: Partial<UserProfile>) => void;
  upsertDaySchedule: (day: DaySchedule) => void;
  batchUpsertSchedule: (days: DaySchedule[]) => void;
  setWaterBottles: (date: string, count: number) => void;
  setDailySteps: (date: string, steps: number) => void;
  setMealModeForDate: (date: string, mode: MealPlanMode) => void;
  addMealEntry: (entry: Omit<MealEntry, 'id' | 'createdAt'>) => void;
  deleteMealEntry: (id: string) => void;
  addCustomFood: (food: Omit<CustomSavedFood, 'id'>) => void;
  toggleMealPrepItem: (marathonKey: string, itemId: string) => void;
  addCustomMealPrepItem: (marathonKey: string, text: string) => void;
  saveWorkoutSession: (session: WorkoutSession) => void;
  deleteWorkoutSession: (id: string) => void;
  addBiaEntry: (entry: Omit<BiaEntry, 'id'>) => void;
  importSamsungData: (biaList: BiaEntry[], stepsMap: Record<string, number>) => void;
  deleteBiaEntry: (id: string) => void;

  restTimer: ActiveRestTimer | null;
  startRestTimer: (seconds: number, label?: string) => void;
  adjustRestTimer: (deltaSeconds: number) => void;
  stopRestTimer: () => void;

  exportFullBackupJson: () => Promise<void>;
  importFullBackupJson: (file: File) => Promise<void>;
  resetAllData: () => Promise<void>;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
