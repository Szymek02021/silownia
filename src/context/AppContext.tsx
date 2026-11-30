import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppPersistedState,
  BiaEntry,
  CustomSavedFood,
  DailyMetricsLog,
  DaySchedule,
  MealEntry,
  MealPlanMode,
  NavTab,
  PhysiquePhotoRecord,
  UserProfile,
  WorkoutDayId,
  WorkoutSession,
} from '../types/app';
import {
  createInitialSchedule,
  getOrFallbackDaySchedule,
  isWorkShift,
  toLocalDateString,
} from '../data/scheduleData';
import { createSeedBaselineSessions } from '../data/workoutPlan';
import { DEFAULT_CUSTOM_FOODS } from '../data/nutritionPresets';
import { parseWatchSyncFromUrl } from '../utils/samsungParser';
import { playRestFinishedBell } from '../utils/audioHaptics';
import { getAllPhysiquePhotos, replaceAllPhysiquePhotos } from '../utils/indexedDbPhotos';
import {
  AppContext,
  type ActiveRestTimer,
  type AppContextValue,
  type ToastMessage,
} from './appContextInstance';

const STORAGE_KEY = 'redukcja_rzezba_pro_state_v1';

function createDefaultState(): AppPersistedState {
  const defaultProfile: UserProfile = {
    name: 'Zawodnik PRO',
    salonCode: 'FA141',
    startWeight: 108.0,
    currentWeight: 108.0,
    targetWeight: 92.0,
    heightCm: 180,
    waistCm: 106.0,
    bmrKcal: 2180,
    useDynamicCalorieTarget: false,
    manualCalorieTarget: 2300,
    proteinTargetG: 190,
    carbsTargetG: 215,
    fatTargetG: 74,
    waterTargetLiters: 3.5,
    baseSteps: 5000,
    stepsBonus: 2500,
    geminiApiKey: '',
    geminiModel: 'gemini-4-hydrogen',
    geminiThinkingLevel: 'high',
    geminiAutoFallbackFree: true,
  };

  const initialBia: BiaEntry[] = [
    {
      id: 'bia_init_start',
      date: '2026-11-15',
      weightKg: 108.0,
      skeletalMuscleKg: 43.8,
      bodyFatPercent: 28.6,
      bodyFatMassKg: 30.9,
      bodyWaterKg: 56.8,
      bmrKcal: 2180,
      waistCm: 106.0,
      source: 'initial',
      note: 'Profil startowy redukcji i rzeźby',
    },
  ];

  return {
    version: 1,
    profile: defaultProfile,
    schedule: createInitialSchedule(),
    workoutSessions: createSeedBaselineSessions(),
    meals: [],
    customFoods: DEFAULT_CUSTOM_FOODS,
    dailyLogs: {},
    mealPrepChecklists: {},
    biaEntries: initialBia,
  };
}

function loadInitialBootData(): { state: AppPersistedState; syncBanner: string | null } {
  let base: AppPersistedState;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      base = createDefaultState();
    } else {
      const parsed = JSON.parse(raw) as Partial<AppPersistedState>;
      const fallback = createDefaultState();
      const mergedProfile = { ...fallback.profile, ...(parsed.profile || {}) };
      if (
        !mergedProfile.geminiModel ||
        mergedProfile.geminiModel === 'gemini-2.5-flash' ||
        mergedProfile.geminiModel === 'gemini-3.8-flash'
      ) {
        mergedProfile.geminiModel = 'gemini-4-hydrogen';
        mergedProfile.geminiThinkingLevel = 'high';
      }
      if (mergedProfile.geminiAutoFallbackFree === undefined) {
        mergedProfile.geminiAutoFallbackFree = true;
      }
      base = {
        version: 1,
        profile: mergedProfile,
        schedule: { ...fallback.schedule, ...(parsed.schedule || {}) },
        workoutSessions: Array.isArray(parsed.workoutSessions)
          ? parsed.workoutSessions
          : fallback.workoutSessions,
        meals: Array.isArray(parsed.meals) ? parsed.meals : [],
        customFoods: Array.isArray(parsed.customFoods) ? parsed.customFoods : fallback.customFoods,
        dailyLogs: parsed.dailyLogs || {},
        mealPrepChecklists: parsed.mealPrepChecklists || {},
        biaEntries:
          Array.isArray(parsed.biaEntries) && parsed.biaEntries.length > 0
            ? parsed.biaEntries
            : fallback.biaEntries,
      };
    }
  } catch {
    base = createDefaultState();
  }

  // Check Galaxy Watch Ultra URL Auto-Sync (?sync=1&...) synchronously on boot
  const syncPayload =
    typeof window !== 'undefined' ? parseWatchSyncFromUrl(window.location.search) : null;
  if (!syncPayload) {
    return { state: base, syncBanner: null };
  }

  const updatedProfile = { ...base.profile };
  if (syncPayload.weightKg) updatedProfile.currentWeight = syncPayload.weightKg;
  if (syncPayload.bmrKcal) updatedProfile.bmrKcal = syncPayload.bmrKcal;
  if (syncPayload.waistCm) updatedProfile.waistCm = syncPayload.waistCm;

  const updatedLogs = { ...base.dailyLogs };
  if (syncPayload.steps !== undefined) {
    const prevDayLog = updatedLogs[syncPayload.date] || {
      date: syncPayload.date,
      waterBottles: 0,
      steps: 0,
    };
    updatedLogs[syncPayload.date] = {
      ...prevDayLog,
      steps: syncPayload.steps,
    };
  }

  const updatedBia = [...base.biaEntries];
  if (
    syncPayload.weightKg ||
    syncPayload.skeletalMuscleKg ||
    syncPayload.bodyFatPercent ||
    syncPayload.bmrKcal
  ) {
    updatedBia.push({
      id: `watch_sync_${Date.now()}`,
      date: syncPayload.date,
      weightKg: syncPayload.weightKg || updatedProfile.currentWeight,
      skeletalMuscleKg: syncPayload.skeletalMuscleKg,
      bodyFatPercent: syncPayload.bodyFatPercent,
      bodyFatMassKg: syncPayload.bodyFatMassKg,
      bodyWaterKg: syncPayload.bodyWaterKg,
      bmrKcal: syncPayload.bmrKcal,
      waistCm: syncPayload.waistCm,
      source: 'watch_url_sync',
      note: 'Auto-Sync URL z Galaxy Watch Ultra',
    });
  }

  const parts: string[] = [];
  if (syncPayload.weightKg) parts.push(`${syncPayload.weightKg}kg`);
  if (syncPayload.skeletalMuscleKg) parts.push(`mięśnie ${syncPayload.skeletalMuscleKg}kg`);
  if (syncPayload.steps) parts.push(`${syncPayload.steps} kroków`);

  return {
    state: {
      ...base,
      profile: updatedProfile,
      dailyLogs: updatedLogs,
      biaEntries: updatedBia,
    },
    syncBanner: `Zsynchronizowano z Galaxy Watch Ultra! (${parts.join(' • ') || 'Dane zapisane'})`,
  };
}

function getInitialNavTab(): NavTab {
  if (typeof window === 'undefined') return 'today';
  const tabParam = new URLSearchParams(window.location.search).get('tab');
  if (
    tabParam === 'today' ||
    tabParam === 'workout' ||
    tabParam === 'nutrition' ||
    tabParam === 'schedule' ||
    tabParam === 'progress'
  ) {
    return tabParam;
  }
  return 'today';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [boot] = useState(loadInitialBootData);
  const [state, setState] = useState<AppPersistedState>(boot.state);
  const [activeTab, setActiveTab] = useState<NavTab>(getInitialNavTab);
  const [selectedDate, setSelectedDate] = useState<string>(() => toLocalDateString());
  const [selectedWorkoutDay, setSelectedWorkoutDay] = useState<WorkoutDayId>('A');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(() =>
    boot.syncBanner ? { id: 'boot_sync', text: boot.syncBanner, tone: 'violet' } : null
  );
  const [restTimer, setRestTimer] = useState<ActiveRestTimer | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'emerald') => {
    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    setToast({ id: String(Date.now()), text, tone });
    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4200);
  }, []);

  // Clean URL after Watch Auto-Sync boot and auto-dismiss boot toast
  useEffect(() => {
    if (boot.syncBanner) {
      window.history.replaceState({}, document.title, window.location.pathname);
      const t = window.setTimeout(() => setToast(null), 4500);
      return () => window.clearTimeout(t);
    }
  }, [boot.syncBanner]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota safeguard
    }
  }, [state]);

  // Floating Rest Timer tick loop
  useEffect(() => {
    if (!restTimer?.active) return;
    const interval = window.setInterval(() => {
      setRestTimer((curr) => {
        if (!curr || !curr.active) return null;
        const left = Math.max(0, Math.ceil((curr.endTimeMs - Date.now()) / 1000));
        if (left <= 0) {
          playRestFinishedBell();
          showToast('Koniec przerwy! Czas na kolejną serię!', 'orange');
          return null;
        }
        return { ...curr, remainingSeconds: left };
      });
    }, 250);
    return () => window.clearInterval(interval);
  }, [restTimer?.active, showToast]);

  const startRestTimer = useCallback((seconds: number, label = 'Przerwa między seriami') => {
    const dur = Math.max(5, seconds);
    setRestTimer({
      active: true,
      label,
      totalSeconds: dur,
      remainingSeconds: dur,
      endTimeMs: Date.now() + dur * 1000,
    });
  }, []);

  const adjustRestTimer = useCallback((deltaSeconds: number) => {
    setRestTimer((curr) => {
      if (!curr) return null;
      const newEnd = curr.endTimeMs + deltaSeconds * 1000;
      const newRem = Math.max(1, Math.ceil((newEnd - Date.now()) / 1000));
      const newTotal = Math.max(curr.totalSeconds, newRem);
      return {
        ...curr,
        totalSeconds: newTotal,
        remainingSeconds: newRem,
        endTimeMs: Date.now() + newRem * 1000,
      };
    });
  }, []);

  const stopRestTimer = useCallback(() => {
    setRestTimer(null);
  }, []);

  const todaySchedule = useMemo(
    () => getOrFallbackDaySchedule(state.schedule, selectedDate),
    [state.schedule, selectedDate]
  );

  const todayMetrics = useMemo<DailyMetricsLog>(() => {
    return (
      state.dailyLogs[selectedDate] || {
        date: selectedDate,
        waterBottles: 0,
        steps: 0,
      }
    );
  }, [state.dailyLogs, selectedDate]);

  const todayMeals = useMemo(
    () => state.meals.filter((m) => m.date === selectedDate),
    [state.meals, selectedDate]
  );

  const effectiveStepsTarget = useMemo(
    () => state.profile.baseSteps + state.profile.stepsBonus,
    [state.profile.baseSteps, state.profile.stepsBonus]
  );

  const effectiveCalorieTarget = useMemo(() => {
    if (!state.profile.useDynamicCalorieTarget || !state.profile.bmrKcal) {
      return state.profile.manualCalorieTarget;
    }
    const factor = isWorkShift(todaySchedule.shiftCode) ? 1.44 : 1.38;
    const tdee = Math.round(state.profile.bmrKcal * factor);
    return Math.max(1850, Math.min(2900, Math.round((tdee - 550) / 10) * 10));
  }, [
    state.profile.useDynamicCalorieTarget,
    state.profile.bmrKcal,
    state.profile.manualCalorieTarget,
    todaySchedule.shiftCode,
  ]);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const upsertDaySchedule = useCallback((day: DaySchedule) => {
    setState((prev) => ({
      ...prev,
      schedule: { ...prev.schedule, [day.date]: day },
    }));
  }, []);

  const batchUpsertSchedule = useCallback((days: DaySchedule[]) => {
    setState((prev) => {
      const next = { ...prev.schedule };
      for (const d of days) {
        next[d.date] = d;
      }
      return { ...prev, schedule: next };
    });
  }, []);

  const setWaterBottles = useCallback((date: string, count: number) => {
    const clamped = Math.max(0, Math.min(12, count));
    setState((prev) => {
      const curr = prev.dailyLogs[date] || { date, waterBottles: 0, steps: 0 };
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [date]: { ...curr, waterBottles: clamped },
        },
      };
    });
  }, []);

  const setDailySteps = useCallback((date: string, steps: number) => {
    const clean = Math.max(0, Math.round(steps));
    setState((prev) => {
      const curr = prev.dailyLogs[date] || { date, waterBottles: 0, steps: 0 };
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [date]: { ...curr, steps: clean },
        },
      };
    });
  }, []);

  const setMealModeForDate = useCallback((date: string, mode: MealPlanMode) => {
    setState((prev) => {
      const curr = prev.dailyLogs[date] || { date, waterBottles: 0, steps: 0 };
      return {
        ...prev,
        dailyLogs: {
          ...prev.dailyLogs,
          [date]: { ...curr, mealModeOverride: mode },
        },
      };
    });
  }, []);

  const addMealEntry = useCallback((entry: Omit<MealEntry, 'id' | 'createdAt'>) => {
    const full: MealEntry = {
      ...entry,
      id: `meal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      meals: [...prev.meals, full],
    }));
  }, []);

  const deleteMealEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      meals: prev.meals.filter((m) => m.id !== id),
    }));
  }, []);

  const addCustomFood = useCallback((food: Omit<CustomSavedFood, 'id'>) => {
    const created: CustomSavedFood = {
      ...food,
      id: `cf_${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      customFoods: [created, ...prev.customFoods],
    }));
  }, []);

  const toggleMealPrepItem = useCallback((marathonKey: string, itemId: string) => {
    setState((prev) => {
      const current = prev.mealPrepChecklists[marathonKey] || {
        checkedIds: [],
        customItems: [],
      };
      const exists = current.checkedIds.includes(itemId);
      const checkedIds = exists
        ? current.checkedIds.filter((x) => x !== itemId)
        : [...current.checkedIds, itemId];

      const customItems = current.customItems.map((ci) =>
        ci.id === itemId ? { ...ci, done: !ci.done } : ci
      );

      return {
        ...prev,
        mealPrepChecklists: {
          ...prev.mealPrepChecklists,
          [marathonKey]: { checkedIds, customItems },
        },
      };
    });
  }, []);

  const addCustomMealPrepItem = useCallback((marathonKey: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => {
      const current = prev.mealPrepChecklists[marathonKey] || {
        checkedIds: [],
        customItems: [],
      };
      return {
        ...prev,
        mealPrepChecklists: {
          ...prev.mealPrepChecklists,
          [marathonKey]: {
            ...current,
            customItems: [
              ...current.customItems,
              { id: `cmp_${Date.now()}`, text: trimmed, done: false },
            ],
          },
        },
      };
    });
  }, []);

  const saveWorkoutSession = useCallback((session: WorkoutSession) => {
    setState((prev) => ({
      ...prev,
      workoutSessions: [session, ...prev.workoutSessions],
    }));
  }, []);

  const deleteWorkoutSession = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      workoutSessions: prev.workoutSessions.filter((w) => w.id !== id),
    }));
  }, []);

  const addBiaEntry = useCallback((entry: Omit<BiaEntry, 'id'>) => {
    const newEntry: BiaEntry = {
      ...entry,
      id: `bia_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => {
      const nextProfile = { ...prev.profile };
      if (newEntry.weightKg > 0) nextProfile.currentWeight = newEntry.weightKg;
      if (newEntry.bmrKcal && newEntry.bmrKcal > 800) nextProfile.bmrKcal = newEntry.bmrKcal;
      if (newEntry.waistCm && newEntry.waistCm > 40) nextProfile.waistCm = newEntry.waistCm;

      return {
        ...prev,
        profile: nextProfile,
        biaEntries: [...prev.biaEntries, newEntry].sort((a, b) => a.date.localeCompare(b.date)),
      };
    });
  }, []);

  const importSamsungData = useCallback(
    (biaList: BiaEntry[], stepsMap: Record<string, number>) => {
      setState((prev) => {
        const nextLogs = { ...prev.dailyLogs };
        for (const [dt, steps] of Object.entries(stepsMap)) {
          const existing = nextLogs[dt] || { date: dt, waterBottles: 0, steps: 0 };
          nextLogs[dt] = { ...existing, steps: Math.max(existing.steps, steps) };
        }

        const mergedBia = [...prev.biaEntries, ...biaList].sort((a, b) =>
          a.date.localeCompare(b.date)
        );
        const latest = mergedBia[mergedBia.length - 1];
        const nextProfile = { ...prev.profile };
        if (latest?.weightKg) nextProfile.currentWeight = latest.weightKg;
        if (latest?.bmrKcal) nextProfile.bmrKcal = latest.bmrKcal;

        return {
          ...prev,
          profile: nextProfile,
          dailyLogs: nextLogs,
          biaEntries: mergedBia,
        };
      });
    },
    []
  );

  const deleteBiaEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      biaEntries: prev.biaEntries.filter((b) => b.id !== id),
    }));
  }, []);

  const exportFullBackupJson = useCallback(async () => {
    const photos = await getAllPhysiquePhotos().catch(() => [] as PhysiquePhotoRecord[]);
    const payload = {
      appName: 'REDUKCJA & RZEŹBA PRO',
      exportedAt: new Date().toISOString(),
      state,
      physiquePhotos: photos,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `redukcja-rzezba-pro-backup-${toLocalDateString()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Pobrano pełną kopię zapasową JSON (wraz ze zdjęciami)!', 'emerald');
  }, [state, showToast]);

  const importFullBackupJson = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedState: AppPersistedState | undefined =
        parsed?.state || (parsed?.profile ? parsed : undefined);
      if (!importedState || !importedState.profile) {
        throw new Error('Nieprawidłowy plik kopii zapasowej REDUKCJA & RZEŹBA PRO.');
      }
      setState(importedState);
      if (Array.isArray(parsed?.physiquePhotos)) {
        await replaceAllPhysiquePhotos(parsed.physiquePhotos);
      }
      showToast('Przywrócono wszystkie dane z kopii zapasowej!', 'emerald');
    },
    [showToast]
  );

  const resetAllData = useCallback(async () => {
    const fresh = createDefaultState();
    setState(fresh);
    await replaceAllPhysiquePhotos([]).catch(() => undefined);
    showToast('Zresetowano aplikację do profilu startowego (108 kg).', 'orange');
  }, [showToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      activeTab,
      setActiveTab,
      selectedDate,
      setSelectedDate,
      selectedWorkoutDay,
      setSelectedWorkoutDay,
      isSettingsOpen,
      setIsSettingsOpen,
      toast,
      showToast,
      effectiveCalorieTarget,
      effectiveStepsTarget,
      todaySchedule,
      todayMetrics,
      todayMeals,
      updateProfile,
      upsertDaySchedule,
      batchUpsertSchedule,
      setWaterBottles,
      setDailySteps,
      setMealModeForDate,
      addMealEntry,
      deleteMealEntry,
      addCustomFood,
      toggleMealPrepItem,
      addCustomMealPrepItem,
      saveWorkoutSession,
      deleteWorkoutSession,
      addBiaEntry,
      importSamsungData,
      deleteBiaEntry,
      restTimer,
      startRestTimer,
      adjustRestTimer,
      stopRestTimer,
      exportFullBackupJson,
      importFullBackupJson,
      resetAllData,
    }),
    [
      state,
      activeTab,
      selectedDate,
      selectedWorkoutDay,
      isSettingsOpen,
      toast,
      showToast,
      effectiveCalorieTarget,
      effectiveStepsTarget,
      todaySchedule,
      todayMetrics,
      todayMeals,
      updateProfile,
      upsertDaySchedule,
      batchUpsertSchedule,
      setWaterBottles,
      setDailySteps,
      setMealModeForDate,
      addMealEntry,
      deleteMealEntry,
      addCustomFood,
      toggleMealPrepItem,
      addCustomMealPrepItem,
      saveWorkoutSession,
      deleteWorkoutSession,
      addBiaEntry,
      importSamsungData,
      deleteBiaEntry,
      restTimer,
      startRestTimer,
      adjustRestTimer,
      stopRestTimer,
      exportFullBackupJson,
      importFullBackupJson,
      resetAllData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
