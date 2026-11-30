import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Flame,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Timer,
  Trophy,
  Wand2,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/appContextInstance';
import {
  WORKOUT_DAYS_META,
  WORKOUT_TEMPLATES,
  calculateE1RM,
  computeGhostStatForSet,
} from '../data/workoutPlan';
import { isLongShift } from '../data/scheduleData';
import type {
  ExerciseTemplate,
  MuscleGroup,
  SetLogEntry,
  WorkoutDayId,
  WorkoutSession,
} from '../types/app';
import {
  FinisherTimersPanel,
  ProStrengthToolsPanel,
} from './FinisherTimersAndTools';
import { playPrFanfare, triggerHaptic } from '../utils/audioHaptics';
import {
  GeminiMissingKeyError,
  getAiWorkoutCoachAdvice,
  type AiCoachResponse,
} from '../utils/geminiService';

type WorkoutSubTab = 'plan' | 'timers' | 'pro_tools';

interface DraftSetState {
  weightStr: string;
  repsStr: string;
  rir: number;
  completed: boolean;
  isPR?: boolean;
}

function createInitialSetsMap(): Record<string, DraftSetState[]> {
  const map: Record<string, DraftSetState[]> = {};
  for (const ex of WORKOUT_TEMPLATES) {
    map[ex.id] = Array.from({ length: ex.setsCount }).map(() => ({
      weightStr: '',
      repsStr: '',
      rir: 1,
      completed: false,
    }));
  }
  return map;
}

export const WorkoutModule: React.FC = () => {
  const {
    state,
    selectedDate,
    todaySchedule,
    selectedWorkoutDay,
    setSelectedWorkoutDay,
    startRestTimer,
    saveWorkoutSession,
    deleteWorkoutSession,
    setIsSettingsOpen,
    showToast,
  } = useApp();

  const [subTab, setSubTab] = useState<WorkoutSubTab>('plan');
  const [sessionStartMs, setSessionStartMs] = useState<number>(() => Date.now());
  const [elapsedMinutes, setElapsedMinutes] = useState(0);
  const [hiitDoneFlag, setHiitDoneFlag] = useState(false);
  const [dropsetDoneFlag, setDropsetDoneFlag] = useState(false);
  const [sessionNote, setSessionNote] = useState('');

  // Custom added exercises during session
  const [customTemplates, setCustomTemplates] = useState<ExerciseTemplate[]>([]);
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState<MuscleGroup>('Biceps');

  // Swapped variant names & expanded coaching tips
  const [swappedNames, setSwappedNames] = useState<Record<string, string>>({});
  const [openTipIds, setOpenTipIds] = useState<Record<string, boolean>>({});

  // Set inputs keyed by exerciseId -> DraftSetState[]
  const [setsMap, setSetsMap] = useState<Record<string, DraftSetState[]>>(createInitialSetsMap);

  // AI Coach state
  const [aiCoachLoading, setAiCoachLoading] = useState(false);
  const [aiCoachAdvice, setAiCoachAdvice] = useState<AiCoachResponse | null>(null);
  const [aiCoachError, setAiCoachError] = useState<{ missingKey?: boolean; message: string } | null>(
    null
  );

  const dayTemplates = useMemo(() => {
    const base = WORKOUT_TEMPLATES.filter((t) => t.dayId === selectedWorkoutDay);
    const extras = customTemplates.filter((t) => t.dayId === selectedWorkoutDay);
    return [...base, ...extras];
  }, [selectedWorkoutDay, customTemplates]);

  // Session elapsed clock
  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedMinutes(Math.max(1, Math.round((Date.now() - sessionStartMs) / 60000)));
    }, 15000);
    return () => window.clearInterval(id);
  }, [sessionStartMs]);

  const updateSetField = (
    ex: ExerciseTemplate,
    idx: number,
    patch: Partial<DraftSetState>
  ) => {
    setSetsMap((prev) => {
      const list = [...(prev[ex.id] || [])];
      if (!list[idx]) return prev;
      list[idx] = { ...list[idx], ...patch };
      return { ...prev, [ex.id]: list };
    });
  };

  const handleToggleSetCompleted = (ex: ExerciseTemplate, idx: number) => {
    const list = setsMap[ex.id] || [];
    const current = list[idx];
    if (!current) return;

    const ghost = computeGhostStatForSet(ex, idx, state.workoutSessions);
    const finalWeightStr =
      current.weightStr.trim() !== ''
        ? current.weightStr
        : ghost.hasHistory
          ? ghost.placeholderWeight
          : '0';
    const finalRepsStr =
      current.repsStr.trim() !== ''
        ? current.repsStr
        : ghost.hasHistory
          ? ghost.placeholderReps
          : String(ex.minReps);

    const nextDone = !current.completed;
    const wNum = parseFloat(finalWeightStr.replace(',', '.')) || 0;
    const rNum = parseInt(finalRepsStr, 10) || 0;
    const newE1rm = calculateE1RM(wNum, rNum);
    const isNewPr =
      nextDone && ghost.bestHistoricalE1RM > 0 && newE1rm > ghost.bestHistoricalE1RM;

    updateSetField(ex, idx, {
      weightStr: finalWeightStr,
      repsStr: finalRepsStr,
      completed: nextDone,
      isPR: isNewPr,
    });

    if (nextDone) {
      if (isNewPr) {
        playPrFanfare();
        showToast(
          `NOWY REKORD SIŁOWY (e1RM ${newE1rm} kg) w: ${swappedNames[ex.id] || ex.name}!`,
          'emerald'
        );
      } else {
        triggerHaptic(60);
      }
      // Auto-launch floating rest timer!
      startRestTimer(
        ex.restSeconds,
        `${ex.isMainLift ? 'Główny bój' : 'Akcesoria'}: ${swappedNames[ex.id] || ex.name}`
      );
    }
  };

  const handleFillGhostTarget = (ex: ExerciseTemplate, idx: number) => {
    const ghost = computeGhostStatForSet(ex, idx, state.workoutSessions);
    updateSetField(ex, idx, {
      weightStr: String(ghost.suggestedWeight),
      repsStr: String(ghost.suggestedReps),
    });
    triggerHaptic(35);
  };

  const handleAddRemoveSet = (exId: string, delta: 1 | -1) => {
    setSetsMap((prev) => {
      const curr = prev[exId] || [];
      if (delta === -1 && curr.length <= 1) return prev;
      if (delta === 1) {
        const last = curr[curr.length - 1];
        return {
          ...prev,
          [exId]: [
            ...curr,
            {
              weightStr: last?.weightStr || '',
              repsStr: last?.repsStr || '',
              rir: 1,
              completed: false,
            },
          ],
        };
      }
      return { ...prev, [exId]: curr.slice(0, -1) };
    });
  };

  // Live session stats (tonnage, completed sets, PRs)
  const liveStats = useMemo(() => {
    let tonnage = 0;
    let doneSets = 0;
    let totalSets = 0;
    let prCount = 0;

    for (const ex of dayTemplates) {
      const rows = setsMap[ex.id] || [];
      totalSets += rows.length;
      for (const st of rows) {
        if (st.completed) {
          doneSets += 1;
          const w = parseFloat(st.weightStr.replace(',', '.')) || 0;
          const r = parseInt(st.repsStr, 10) || 0;
          tonnage += w * r;
          if (st.isPR) prCount += 1;
        }
      }
    }
    return {
      tonnage: Math.round(tonnage),
      doneSets,
      totalSets,
      prCount,
    };
  }, [dayTemplates, setsMap]);

  const handleSaveFinishedWorkout = () => {
    if (liveStats.doneSets === 0 && !hiitDoneFlag && !dropsetDoneFlag) {
      showToast('Zaznacz przynajmniej 1 wykonaną serię przed zapisaniem sesji!', 'orange');
      return;
    }

    const exercisesLog = dayTemplates.map((ex) => {
      const rows = setsMap[ex.id] || [];
      const mappedSets: SetLogEntry[] = rows.map((r, i) => ({
        setNumber: i + 1,
        weightKg: parseFloat(r.weightStr.replace(',', '.')) || 0,
        reps: parseInt(r.repsStr, 10) || 0,
        rir: r.rir,
        completed: r.completed,
        isPR: r.isPR,
      }));
      return {
        exerciseId: ex.id,
        exerciseName: ex.name,
        swappedVariantName: swappedNames[ex.id],
        muscleGroup: ex.muscleGroup,
        sets: mappedSets,
      };
    });

    const duration = Math.max(15, Math.round((Date.now() - sessionStartMs) / 60000));
    const newSession: WorkoutSession = {
      id: `ws_${Date.now()}`,
      date: selectedDate,
      timestamp: new Date().toISOString(),
      dayId: selectedWorkoutDay,
      dayTitle: WORKOUT_DAYS_META[selectedWorkoutDay].title,
      durationMinutes: duration,
      totalTonnageKg: liveStats.tonnage,
      completedSets: liveStats.doneSets,
      prCount: liveStats.prCount,
      hiitCompleted: hiitDoneFlag,
      dropsetCompleted: dropsetDoneFlag,
      note: sessionNote.trim() || undefined,
      exercises: exercisesLog,
    };

    saveWorkoutSession(newSession);

    // Reset checkboxes for clean state while Ghost Stats immediately reflect this new session!
    setSetsMap((prev) => {
      const cleaned = { ...prev };
      for (const ex of dayTemplates) {
        cleaned[ex.id] = Array.from({ length: ex.setsCount }).map(() => ({
          weightStr: '',
          repsStr: '',
          rir: 1,
          completed: false,
        }));
      }
      return cleaned;
    });
    setSessionStartMs(Date.now());
    setSessionNote('');
    showToast(
      `Zapisano ${WORKOUT_DAYS_META[selectedWorkoutDay].title}! Tonaż: ${liveStats.tonnage.toLocaleString(
        'pl-PL'
      )} kg`,
      'emerald'
    );
  };

  const handleAskAiCoach = async () => {
    setAiCoachLoading(true);
    setAiCoachError(null);
    try {
      const recentTonnages = state.workoutSessions
        .slice(0, 3)
        .map((s) => `${s.dayId}: ${s.totalTonnageKg}kg`)
        .join(', ');
      const todayProt = state.meals
        .filter((m) => m.date === selectedDate)
        .reduce((acc, m) => acc + m.protein, 0);

      const res = await getAiWorkoutCoachAdvice(
        state.profile.geminiApiKey,
        state.profile.geminiModel,
        WORKOUT_DAYS_META[selectedWorkoutDay].title,
        recentTonnages,
        Math.round(todayProt || 185),
        state.profile.currentWeight,
        state.profile.geminiThinkingLevel || 'medium',
        state.profile.geminiAutoFallbackFree !== false
      );
      setAiCoachAdvice(res);
    } catch (err) {
      if (err instanceof GeminiMissingKeyError) {
        setAiCoachError({ missingKey: true, message: err.message });
      } else {
        setAiCoachError({
          message: err instanceof Error ? err.message : 'Błąd połączenia z AI Trenerem',
        });
      }
    } finally {
      setAiCoachLoading(false);
    }
  };

  const handleAddCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExName.trim()) return;
    const created: ExerciseTemplate = {
      id: `custom_${Date.now()}`,
      dayId: selectedWorkoutDay,
      order: dayTemplates.length + 1,
      name: newExName.trim(),
      setsCount: 3,
      minReps: 8,
      maxReps: 12,
      repUnit: 'powt.',
      restSeconds: 60,
      isMainLift: false,
      muscleGroup: newExMuscle,
      coachingTip: 'Ćwiczenie dodatkowe dodane przez Ciebie — kontroluj fazę negatywną.',
      alternatives: [],
    };
    setCustomTemplates((prev) => [...prev, created]);
    setSetsMap((prev) => ({
      ...prev,
      [created.id]: Array.from({ length: created.setsCount }).map(() => ({
        weightStr: '',
        repsStr: '',
        rir: 1,
        completed: false,
      })),
    }));
    setNewExName('');
    showToast(`Dodano ćwiczenie: ${created.name}`, 'emerald');
  };

  const dayMeta = WORKOUT_DAYS_META[selectedWorkoutDay];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Sub-Navigation */}
      <div className="segmented-tabs">
        <button
          id="btn-workout-sub-plan"
          type="button"
          className={`seg-tab ${subTab === 'plan' ? 'active-emerald' : ''}`}
          onClick={() => setSubTab('plan')}
        >
          <Dumbbell size={15} />
          <span>Plan A/B/C</span>
        </button>
        <button
          id="btn-workout-sub-timers"
          type="button"
          className={`seg-tab ${subTab === 'timers' ? 'active-orange' : ''}`}
          onClick={() => setSubTab('timers')}
        >
          <Flame size={15} />
          <span>HIIT &amp; Drop-Set</span>
        </button>
        <button
          id="btn-workout-sub-tools"
          type="button"
          className={`seg-tab ${subTab === 'pro_tools' ? 'active-violet' : ''}`}
          onClick={() => setSubTab('pro_tools')}
        >
          <Wrench size={15} />
          <span>Talerze &amp; Historia</span>
        </button>
      </div>

      {subTab === 'timers' && (
        <FinisherTimersPanel
          onHiitComplete={() => {
            setHiitDoneFlag(true);
            showToast('Finisz HIIT 8× zaliczony i oznaczony w sesji!', 'emerald');
          }}
          onDropsetComplete={(w1, w2, w3) => {
            setDropsetDoneFlag(true);
            showToast(`Drop-Set ${w1}/${w2}/${w3}kg zaliczony!`, 'emerald');
          }}
        />
      )}

      {subTab === 'pro_tools' && (
        <ProStrengthToolsPanel
          sessions={state.workoutSessions}
          onDeleteSession={deleteWorkoutSession}
        />
      )}

      {subTab === 'plan' && (
        <>
          {/* Long Shift Advisory if user opens gym module on 11.5h shift day */}
          {isLongShift(todaySchedule) && (
            <div
              className="glass-card glass-card-orange"
              style={{ padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'center' }}
            >
              <AlertCircle size={20} style={{ color: '#ff9838', flexShrink: 0 }} />
              <div style={{ fontSize: '0.79rem' }}>
                <strong>Dziś w grafiku zmiana {todaySchedule.hours}h (FA141):</strong> zgodnie z
                systemem nie robimy ciężkich bojów w długie dni pracy. Możesz jednak podejrzeć plan
                lub zapisać trening, jeśli zmieniłeś grafik.
              </div>
            </div>
          )}

          {/* Day A / Day B / Day C Selector */}
          <div className="segmented-tabs">
            {(['A', 'B', 'C'] as WorkoutDayId[]).map((dId) => (
              <button
                key={dId}
                id={`btn-select-day-${dId}`}
                type="button"
                className={`seg-tab ${selectedWorkoutDay === dId ? 'active-orange' : ''}`}
                onClick={() => {
                  setSelectedWorkoutDay(dId);
                  setAiCoachAdvice(null);
                }}
              >
                <span>Dzień {dId}</span>
                <span style={{ fontSize: '0.68rem', opacity: 0.85 }}>
                  {dId === 'A' ? 'Góra' : dId === 'B' ? 'Dół+Core' : 'FBW+HIIT'}
                </span>
              </button>
            ))}
          </div>

          {/* Active Workout Summary Header */}
          <section className="glass-card glass-card-emerald">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                  <span className="badge badge-emerald">{dayMeta.focusBadge}</span>
                  <span className="badge badge-neutral mono">~{dayMeta.estimatedMinutes} min</span>
                </div>
                <h1 className="page-h1">{dayMeta.title}</h1>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  {dayMeta.subtitle}
                </p>
              </div>

              <button
                id="btn-ai-workout-coach"
                type="button"
                className="btn btn-sm btn-violet"
                onClick={handleAskAiCoach}
                disabled={aiCoachLoading}
              >
                <Sparkles size={14} />
                <span>{aiCoachLoading ? 'Analizuję...' : 'Odprawa AI Trenera'}</span>
              </button>
            </div>

            {aiCoachError && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(239,68,68,0.12)',
                  border: '1px solid var(--accent-red-border)',
                  marginBottom: 10,
                  fontSize: '0.78rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span>{aiCoachError.message}</span>
                {aiCoachError.missingKey && (
                  <button
                    type="button"
                    className="btn btn-sm btn-violet"
                    onClick={() => setIsSettingsOpen(true)}
                  >
                    Ustawienia
                  </button>
                )}
              </div>
            )}

            {aiCoachAdvice && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 14,
                  background: 'rgba(157, 78, 221, 0.14)',
                  border: '1px solid var(--accent-violet-border)',
                  marginBottom: 12,
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ fontWeight: 800, color: '#e9d5ff', marginBottom: 6 }}>
                  {aiCoachAdvice.headline}
                </div>
                <ul style={{ margin: '0 0 8px 18px', padding: 0 }}>
                  {aiCoachAdvice.focusPoints.map((pt, i) => (
                    <li key={i} style={{ marginBottom: 3 }}>
                      {pt}
                    </li>
                  ))}
                </ul>
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                  <strong>Rozgrzewka:</strong> {aiCoachAdvice.warmupCue} •{' '}
                  <strong>Finisz:</strong> {aiCoachAdvice.finisherStrategy}
                </div>
              </div>
            )}

            <div className="grid-3">
              <div
                style={{
                  padding: '9px 10px',
                  borderRadius: 12,
                  background: 'rgba(9,9,11,0.55)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                  AKTUALNY TONAŻ
                </div>
                <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 800, color: '#ff9838' }}>
                  {liveStats.tonnage.toLocaleString('pl-PL')} kg
                </div>
              </div>
              <div
                style={{
                  padding: '9px 10px',
                  borderRadius: 12,
                  background: 'rgba(9,9,11,0.55)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                  SERIE ROBOCZE
                </div>
                <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 800, color: '#34d399' }}>
                  {liveStats.doneSets} / {liveStats.totalSets}
                </div>
              </div>
              <div
                style={{
                  padding: '9px 10px',
                  borderRadius: 12,
                  background: 'rgba(9,9,11,0.55)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                  REKORDY / CZAS
                </div>
                <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                  {liveStats.prCount > 0 ? `${liveStats.prCount} PR!` : `${elapsedMinutes || 1}m`}
                </div>
              </div>
            </div>
          </section>

          {/* EXERCISE CARDS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {dayTemplates.map((ex, exIdx) => {
              const rows = setsMap[ex.id] || [];
              const displayName = swappedNames[ex.id] || ex.name;
              const tipOpen = Boolean(openTipIds[ex.id]);

              const cycleSwap = () => {
                if (!ex.alternatives.length) return;
                const options = [ex.name, ...ex.alternatives.map((a) => a.name)];
                const currIdx = options.indexOf(displayName);
                const nextName = options[(currIdx + 1) % options.length];
                setSwappedNames((p) => ({ ...p, [ex.id]: nextName }));
                showToast(`Zmieniono wariant na: ${nextName}`, 'violet');
              };

              return (
                <article
                  key={ex.id}
                  className="glass-card"
                  style={
                    ex.supersetGroup
                      ? { borderLeft: '3px solid var(--accent-violet)' }
                      : ex.finisherType
                        ? { borderLeft: '3px solid var(--accent-red)' }
                        : undefined
                  }
                >
                  {/* Top Badges */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      marginBottom: 8,
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      <span className="badge badge-neutral mono">#{exIdx + 1}</span>
                      <span className="badge badge-orange">{ex.muscleGroup}</span>
                      {ex.supersetGroup && (
                        <span className="badge badge-violet">{ex.supersetGroup}</span>
                      )}
                      {ex.tempo && <span className="badge badge-neutral">{ex.tempo}</span>}
                    </div>

                    <button
                      type="button"
                      className="badge badge-emerald mono"
                      onClick={() => startRestTimer(ex.restSeconds, displayName)}
                      title="Uruchom stoper przerwy ręcznie"
                    >
                      <Timer size={12} />
                      <span>Przerwa {ex.restSeconds}s</span>
                    </button>
                  </div>

                  {/* Exercise Title + Swap & Tip buttons */}
                  <h3 style={{ fontSize: '0.98rem', fontWeight: 800, marginBottom: 6 }}>
                    {displayName}
                  </h3>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <span className="mono" style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
                      Zakres docelowy: {rows.length} × {ex.minReps}–{ex.maxReps}{' '}
                      {ex.repUnit || 'powt.'}
                    </span>

                    <div style={{ display: 'flex', gap: 6 }}>
                      {ex.alternatives.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          style={{ minHeight: 30, padding: '4px 9px', fontSize: '0.72rem' }}
                          onClick={cycleSwap}
                        >
                          <RefreshCw size={12} />
                          <span>Zajęte? Zamień</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        style={{ minHeight: 30, padding: '4px 9px', fontSize: '0.72rem' }}
                        onClick={() => setOpenTipIds((p) => ({ ...p, [ex.id]: !p[ex.id] }))}
                      >
                        <span>Technika</span>
                        {tipOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    </div>
                  </div>

                  {tipOpen && (
                    <div
                      style={{
                        padding: '9px 12px',
                        borderRadius: 11,
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: '0.78rem',
                        color: 'var(--text-secondary)',
                        marginBottom: 10,
                      }}
                    >
                      {ex.coachingTip}
                    </div>
                  )}

                  {/* Finisher Quick Launcher if exercise has HIIT or Drop-Set */}
                  {ex.finisherType && (
                    <button
                      type="button"
                      className="btn btn-sm btn-red btn-block"
                      style={{ marginBottom: 10 }}
                      onClick={() => setSubTab('timers')}
                    >
                      <Flame size={15} />
                      <span>
                        {ex.finisherType === 'HIIT_40_20_8'
                          ? 'Otwórz pełnoekranowy Timer HIIT 40s/20s × 8 →'
                          : ex.finisherType === 'DROPSET_20_15_10'
                            ? 'Otwórz Licznik Drop-Set 20-15-10 z wyliczeniem hantli →'
                            : 'Otwórz Stoper Plank 60s →'}
                      </span>
                    </button>
                  )}

                  {/* Column Labels */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '32px 1fr 1fr 56px 42px',
                      gap: 7,
                      fontSize: '0.67rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      padding: '0 8px 4px',
                      textAlign: 'center',
                    }}
                  >
                    <span>SER</span>
                    <span>CIĘŻAR (KG)</span>
                    <span>{(ex.repUnit || 'POWT.').toUpperCase()}</span>
                    <span>RIR</span>
                    <span>OK</span>
                  </div>

                  {/* Set Rows with Ghost Stats */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {rows.map((st, sIdx) => {
                      const ghost = computeGhostStatForSet(ex, sIdx, state.workoutSessions);
                      const wVal = parseFloat(st.weightStr.replace(',', '.')) || 0;
                      const rVal = parseInt(st.repsStr, 10) || 0;
                      const e1rm = calculateE1RM(wVal, rVal);

                      return (
                        <div key={sIdx} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                          {/* Ghost Stats Banner above each set */}
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                              padding: '0 4px',
                              fontSize: '0.7rem',
                            }}
                          >
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                              <span className="mono" style={{ color: 'var(--text-muted)' }}>
                                {ghost.lastSummary}
                              </span>
                              <span className="mono" style={{ color: '#34d399', fontWeight: 600 }}>
                                {ghost.targetSummary}
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              {st.isPR && (
                                <span className="badge badge-emerald" style={{ padding: '1px 6px' }}>
                                  <Trophy size={10} /> PR!
                                </span>
                              )}
                              {e1rm > 0 && ex.repUnit === 'powt.' && (
                                <span className="mono" style={{ color: 'var(--text-muted)' }}>
                                  1RM≈{e1rm}kg
                                </span>
                              )}
                              {ghost.hasHistory && !st.completed && (
                                <button
                                  type="button"
                                  onClick={() => handleFillGhostTarget(ex, sIdx)}
                                  style={{
                                    color: '#ff9838',
                                    fontSize: '0.69rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 3,
                                  }}
                                  title="Wstaw sugerowany cel jednym dotknięciem"
                                >
                                  <Wand2 size={11} />
                                  <span>Wstaw cel</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Actual Inputs Row */}
                          <div className={`set-row ${st.completed ? 'done' : ''}`}>
                            <div className="set-num">{sIdx + 1}</div>

                            <input
                              type="number"
                              step="0.5"
                              inputMode="decimal"
                              className="set-input"
                              placeholder={ghost.placeholderWeight}
                              value={st.weightStr}
                              onChange={(e) =>
                                updateSetField(ex, sIdx, { weightStr: e.target.value })
                              }
                              aria-label={`${displayName} seria ${sIdx + 1} ciężar kg`}
                            />

                            <input
                              type="number"
                              inputMode="numeric"
                              className="set-input"
                              placeholder={ghost.placeholderReps}
                              value={st.repsStr}
                              onChange={(e) =>
                                updateSetField(ex, sIdx, { repsStr: e.target.value })
                              }
                              aria-label={`${displayName} seria ${sIdx + 1} powtórzenia`}
                            />

                            <select
                              className="set-input"
                              style={{ padding: '2px 4px', fontSize: '0.76rem' }}
                              value={st.rir}
                              onChange={(e) =>
                                updateSetField(ex, sIdx, { rir: Number(e.target.value) })
                              }
                              aria-label="Powtórzenia w zapasie RIR"
                            >
                              <option value={0}>RIR 0</option>
                              <option value={1}>RIR 1</option>
                              <option value={2}>RIR 2</option>
                              <option value={3}>RIR 3+</option>
                            </select>

                            <button
                              type="button"
                              className={`set-check-btn ${st.completed ? 'checked' : ''}`}
                              onClick={() => handleToggleSetCompleted(ex, sIdx)}
                              aria-label={`Zatwierdź serię ${sIdx + 1}`}
                            >
                              <Check size={18} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Add / Remove Set Footer */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      style={{ minHeight: 30, padding: '3px 10px', fontSize: '0.73rem' }}
                      onClick={() => handleAddRemoveSet(ex.id, -1)}
                    >
                      - Seria
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      style={{ minHeight: 30, padding: '3px 10px', fontSize: '0.73rem' }}
                      onClick={() => handleAddRemoveSet(ex.id, 1)}
                    >
                      + Dodaj serię
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Add Custom Exercise */}
          <form onSubmit={handleAddCustomExercise} className="glass-card">
            <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 8 }}>
              Dodaj własne ćwiczenie dodatkowe do tej sesji
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="input-glass"
                style={{ flex: '1 1 180px', minHeight: 40 }}
                placeholder="Np. Szrugsy z hantlami / Przedramiona..."
                value={newExName}
                onChange={(e) => setNewExName(e.target.value)}
              />
              <select
                className="input-glass"
                style={{ flex: '0 1 150px', minHeight: 40 }}
                value={newExMuscle}
                onChange={(e) => setNewExMuscle(e.target.value as MuscleGroup)}
              >
                <option value="Klatka">Klatka</option>
                <option value="Plecy">Plecy</option>
                <option value="Barki">Barki</option>
                <option value="Biceps">Biceps</option>
                <option value="Triceps">Triceps</option>
                <option value="Czworogłowe">Czworogłowe</option>
                <option value="Dwugłowe / Pośladki">Dwugłowe / Pośladki</option>
                <option value="Łydki">Łydki</option>
                <option value="Brzuch / Core">Brzuch / Core</option>
              </select>
              <button type="submit" className="btn btn-ghost" style={{ minHeight: 40 }}>
                <Plus size={16} />
                <span>Dodaj</span>
              </button>
            </div>
          </form>

          {/* Finish & Save Workout Card */}
          <section className="glass-card glass-card-orange">
            <h3 style={{ fontSize: '0.96rem', fontWeight: 800, marginBottom: 8 }}>
              Podsumowanie i zapis treningu do historii
            </h3>
            <input
              type="text"
              className="input-glass"
              style={{ marginBottom: 12 }}
              placeholder="Notatka z treningu (np. świetna pompa klatki, lekki zapas na ławce)..."
              value={sessionNote}
              onChange={(e) => setSessionNote(e.target.value)}
            />
            <button
              id="btn-save-workout-session"
              type="button"
              className="btn btn-orange btn-block"
              onClick={handleSaveFinishedWorkout}
            >
              <Save size={18} />
              <span>
                Zapisz ukończony trening ({liveStats.tonnage.toLocaleString('pl-PL')} kg tonażu)
              </span>
            </button>
          </section>
        </>
      )}
    </div>
  );
};
