import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckSquare,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Plus,
  Radio,
  ShoppingBag,
  Square,
  TrendingDown,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/appContextInstance';
import {
  DEFAULT_MEAL_PREP_ITEMS,
  addDays,
  detectUpcomingWorkMarathon,
  formatShortDayMonth,
  getOrFallbackDaySchedule,
  getShiftEndTime,
  isWorkShift,
  parseLocalDate,
  suggestWorkoutForDay,
  toLocalDateString,
} from '../data/scheduleData';
import { WORKOUT_DAYS_META } from '../data/workoutPlan';

interface RingProps {
  label: string;
  current: number;
  target: number;
  unit: string;
  color: string;
  decimals?: number;
}

const SvgProgressRing: React.FC<RingProps> = ({
  label,
  current,
  target,
  unit,
  color,
  decimals = 0,
}) => {
  const radius = 35;
  const circumference = 2 * Math.PI * radius;
  const ratio = target > 0 ? Math.min(1, Math.max(0, current / target)) : 0;
  const dashOffset = circumference * (1 - ratio);
  const pct = target > 0 ? Math.round((current / target) * 100) : 0;

  return (
    <div className="ring-card">
      <div className="ring-svg-wrap">
        <svg width="86" height="86" viewBox="0 0 86 86">
          <circle
            cx="43"
            cy="43"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="7"
          />
          <circle
            cx="43"
            cy="43"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 43 43)"
            style={{ transition: 'stroke-dashoffset 0.45s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>
        <div className="ring-center-label">
          <span className="mono" style={{ fontSize: '0.92rem', fontWeight: 800 }}>
            {decimals > 0 ? current.toFixed(decimals) : Math.round(current)}
          </span>
          <span style={{ fontSize: '0.64rem', color: 'var(--text-secondary)' }}>
            /{decimals > 0 ? target.toFixed(decimals) : target} {unit}
          </span>
        </div>
      </div>
      <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>{label}</div>
      <div className="mono" style={{ fontSize: '0.68rem', color }}>
        {pct}% celu
      </div>
    </div>
  );
};

export const TodayDashboard: React.FC = () => {
  const {
    state,
    selectedDate,
    setSelectedDate,
    todaySchedule,
    todayMetrics,
    todayMeals,
    effectiveCalorieTarget,
    effectiveStepsTarget,
    setActiveTab,
    setSelectedWorkoutDay,
    setWaterBottles,
    setDailySteps,
    toggleMealPrepItem,
    addCustomMealPrepItem,
    showToast,
  } = useApp();

  const [newPrepItemText, setNewPrepItemText] = useState('');
  const [stepsDraft, setStepsDraft] = useState('');

  // Totals for selectedDate
  const nutritionTotals = useMemo(() => {
    return todayMeals.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [todayMeals]);

  const waterLiters = todayMetrics.waterBottles * 0.5;

  // Detect Meal Prep Marathon starting tomorrow
  const marathonAlert = useMemo(
    () => detectUpcomingWorkMarathon(state.schedule, selectedDate),
    [state.schedule, selectedDate]
  );

  // Suggest next workout
  const realSessions = useMemo(
    () => state.workoutSessions.filter((s) => !s.isBaselineSeed),
    [state.workoutSessions]
  );
  const lastWorkoutDayId = realSessions[0]?.dayId;
  const suggestedWorkout = useMemo(
    () => suggestWorkoutForDay(state.schedule, selectedDate, lastWorkoutDayId),
    [state.schedule, selectedDate, lastWorkoutDayId]
  );

  // Weekly KPI Sales-Style Report (Monday..Sunday of selectedDate's week)
  const weeklyKpi = useMemo(() => {
    const dt = parseLocalDate(selectedDate);
    const jsDay = dt.getDay(); // 0=Sun..6=Sat
    const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
    const monday = new Date(dt);
    monday.setDate(dt.getDate() + diffToMonday);
    const mondayStr = toLocalDateString(monday);

    const weekDates: string[] = [];
    for (let i = 0; i < 7; i++) {
      weekDates.push(addDays(mondayStr, i));
    }

    const workoutsDone = realSessions.filter((s) => weekDates.includes(s.date)).length;
    const proteinThreshold = state.profile.proteinTargetG * 0.9;

    let proteinHitDays = 0;
    let totalSteps = 0;
    let trackedStepDays = 0;
    let estimatedWeeklyDeficit = 0;

    for (const dStr of weekDates) {
      const dayMeals = state.meals.filter((m) => m.date === dStr);
      const dayProt = dayMeals.reduce((s, m) => s + m.protein, 0);
      const dayKcal = dayMeals.reduce((s, m) => s + m.kcal, 0);
      if (dayProt >= proteinThreshold) {
        proteinHitDays += 1;
      }

      const dLog = state.dailyLogs[dStr];
      const dSteps = dLog?.steps || 0;
      if (dSteps > 0) {
        totalSteps += dSteps;
        trackedStepDays += 1;
      }

      const sched = getOrFallbackDaySchedule(state.schedule, dStr);
      const didWorkout = realSessions.some((s) => s.date === dStr);
      const bmr = state.profile.bmrKcal || 2180;
      const baseExpenditure = Math.round(
        bmr * (isWorkShift(sched.shiftCode) ? 1.44 : 1.32) +
          (didWorkout ? 340 : 0) +
          Math.max(0, dSteps - 4000) * 0.04
      );

      if (dayKcal > 0) {
        estimatedWeeklyDeficit += baseExpenditure - dayKcal;
      } else if (dStr <= selectedDate) {
        // Estimate planned daily deficit (~550 kcal) when keeping target
        estimatedWeeklyDeficit += Math.max(0, baseExpenditure - effectiveCalorieTarget);
      }
    }

    const avgSteps = trackedStepDays > 0 ? Math.round(totalSteps / trackedStepDays) : todayMetrics.steps;

    // Weighted KPI Score (0..100%)
    const workoutScore = Math.min(1, workoutsDone / 3) * 35;
    const proteinScore = Math.min(1, proteinHitDays / 7) * 35;
    const stepsScore = Math.min(1, avgSteps / Math.max(1, effectiveStepsTarget)) * 30;
    const overallPct = Math.round(workoutScore + proteinScore + stepsScore);

    return {
      weekRangeLabel: `${formatShortDayMonth(weekDates[0])} – ${formatShortDayMonth(weekDates[6])}`,
      workoutsDone,
      proteinHitDays,
      avgSteps,
      estimatedWeeklyDeficit: Math.round(estimatedWeeklyDeficit),
      overallPct,
    };
  }, [
    selectedDate,
    realSessions,
    state.meals,
    state.dailyLogs,
    state.schedule,
    state.profile.proteinTargetG,
    state.profile.bmrKcal,
    effectiveCalorieTarget,
    effectiveStepsTarget,
    todayMetrics.steps,
  ]);

  const workDay = isWorkShift(todaySchedule.shiftCode);
  const shiftEnd = getShiftEndTime(todaySchedule.startTime, todaySchedule.hours);

  const checklistState = marathonAlert
    ? state.mealPrepChecklists[marathonAlert.marathonKey] || { checkedIds: [], customItems: [] }
    : null;

  const handleStepsSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(stepsDraft, 10);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      setDailySteps(selectedDate, parsed);
      setStepsDraft('');
      showToast(`Zapisano ${parsed} kroków na ${formatShortDayMonth(selectedDate)}`, 'emerald');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Quick December Scenario Switcher Pill Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          overflowX: 'auto',
          paddingBottom: 2,
          scrollbarWidth: 'none',
        }}
      >
        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
          Szybki podgląd XII:
        </span>
        <button
          type="button"
          className="badge badge-emerald"
          onClick={() => setSelectedDate('2026-12-01')}
        >
          1 XII (WOL + Live)
        </button>
        <button
          type="button"
          className="badge badge-orange"
          onClick={() => setSelectedDate('2026-12-03')}
        >
          3 XII (Zmiana 11,5h)
        </button>
        <button
          type="button"
          className="badge badge-red"
          onClick={() => setSelectedDate('2026-12-06')}
        >
          6 XII (Alert Meal Prep 3 dni!)
        </button>
        <button
          type="button"
          className="badge badge-violet"
          onClick={() => setSelectedDate('2026-12-12')}
        >
          12 XII (11,5h + Live)
        </button>
      </div>

      {/* 1. ALERT MEAL PREP (Displayed right at the top when tomorrow starts 2–3+ consecutive shifts) */}
      {marathonAlert && checklistState && (
        <section
          className="glass-card glass-card-red"
          aria-label="Alert Meal Prep na maraton zmian"
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 10,
            }}
          >
            <div style={{ display: 'flex', gap: 10 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'rgba(239, 68, 68, 0.22)',
                  border: '1px solid var(--accent-red-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#f87171',
                  flexShrink: 0,
                }}
              >
                <AlertTriangle size={21} />
              </div>
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                  <span className="badge badge-red">ALERT MEAL PREP</span>
                  <span className="badge badge-orange mono">
                    {marathonAlert.daysCount} ZMIANY POD RZĄD ({marathonAlert.totalHours}h)
                  </span>
                </div>
                <h2 style={{ fontSize: '1.02rem', fontWeight: 800 }}>
                  PRZYGOTUJ PUDEŁKA NA MARATON ZMIAN!
                </h2>
                <p style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  Jutro startuje ciąg pracy:{' '}
                  <strong>
                    {formatShortDayMonth(marathonAlert.startDate)} –{' '}
                    {formatShortDayMonth(marathonAlert.endDate)}
                  </strong>
                  . Ogarnij zakupy i pudełka dzisiaj wieczorem, żeby nie ratować się przypadkowym jedzeniem.
                </p>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
            {DEFAULT_MEAL_PREP_ITEMS.map((item) => {
              const checked = checklistState.checkedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleMealPrepItem(marathonAlert.marathonKey, item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '9px 11px',
                    borderRadius: 11,
                    background: checked
                      ? 'rgba(16, 185, 129, 0.14)'
                      : 'rgba(12, 12, 16, 0.65)',
                    border: `1px solid ${
                      checked ? 'rgba(16, 185, 129, 0.35)' : 'rgba(255, 255, 255, 0.07)'
                    }`,
                    textAlign: 'left',
                    fontSize: '0.82rem',
                    color: checked ? '#a7f3d0' : 'var(--text-primary)',
                    textDecoration: checked ? 'line-through' : 'none',
                  }}
                >
                  {checked ? (
                    <CheckSquare size={18} style={{ color: '#10b981', flexShrink: 0 }} />
                  ) : (
                    <Square size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}

            {checklistState.customItems.map((ci) => (
              <button
                key={ci.id}
                type="button"
                onClick={() => toggleMealPrepItem(marathonAlert.marathonKey, ci.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 11px',
                  borderRadius: 11,
                  background: ci.done ? 'rgba(16, 185, 129, 0.14)' : 'rgba(12, 12, 16, 0.65)',
                  border: '1px solid rgba(255, 255, 255, 0.07)',
                  textAlign: 'left',
                  fontSize: '0.82rem',
                  textDecoration: ci.done ? 'line-through' : 'none',
                }}
              >
                {ci.done ? (
                  <CheckSquare size={18} style={{ color: '#10b981', flexShrink: 0 }} />
                ) : (
                  <Square size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                )}
                <span>{ci.text}</span>
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newPrepItemText.trim()) return;
              addCustomMealPrepItem(marathonAlert.marathonKey, newPrepItemText);
              setNewPrepItemText('');
            }}
            style={{ display: 'flex', gap: 8, marginTop: 10 }}
          >
            <input
              type="text"
              className="input-glass"
              style={{ minHeight: 38, fontSize: '0.82rem' }}
              placeholder="Dodaj produkt do listy zakupów..."
              value={newPrepItemText}
              onChange={(e) => setNewPrepItemText(e.target.value)}
            />
            <button type="submit" className="btn btn-sm btn-ghost">
              <ShoppingBag size={14} />
              <span>Dodaj</span>
            </button>
          </form>
        </section>
      )}

      {/* 2. BANER TRYBU DNIA + LIVE MR JOKER */}
      <section
        className={`glass-card ${workDay ? 'glass-card-orange' : 'glass-card-emerald'}`}
        aria-label="Status dzisiejszego trybu dnia"
      >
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
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <span className={`badge ${workDay ? 'badge-orange' : 'badge-emerald'}`}>
              {workDay
                ? `SALON ${state.profile.salonCode} • ${todaySchedule.startTime}–${shiftEnd}`
                : todaySchedule.shiftCode === 'SW_ZAMK'
                  ? 'SALON ZAMKNIĘTY • ŚWIĘTA'
                  : todaySchedule.shiftCode === 'ODB'
                    ? 'ODBIÓR DNIA WOLNEGO (ODB)'
                    : 'DZIEŃ WOLNY OD PRACY'}
            </span>

            {todaySchedule.hasLive && (
              <span className="badge badge-violet">
                <span className="live-dot" />
                <Radio size={13} />
                <span>LIVE MR JOKER</span>
              </span>
            )}
          </div>

          <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
            Cel: {effectiveCalorieTarget} kcal • {state.profile.proteinTargetG}g B
          </span>
        </div>

        <h1 className="page-h1" style={{ marginBottom: 6 }}>
          {workDay
            ? `ZMIANA ${String(todaySchedule.hours).replace('.', ',')}H — TRZYMAJ PUDEŁKA I BIAŁKO`
            : 'DZIEŃ WOLNY — ODPAL TRENING PRO'}
        </h1>

        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 14 }}>
          {workDay
            ? 'W długi dzień pracy w salonie NIE robimy ciężkiego treningu siłowego. Dowozisz pudełka (13:30 i 17:30), 3,5 L wody, 190 g białka, kroki na zmianie i głęboki sen.'
            : suggestedWorkout
              ? `Pełna regeneracja układu nerwowego — idealne okno na siłownię! Sugerowany plan na dziś: ${WORKOUT_DAYS_META[suggestedWorkout].title}.`
              : 'Dzień regeneracji aktywnej: zadbaj o spacer (7500+ kroków), nawodnienie 3,5 L oraz pełną pulę 190 g białka.'}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {!workDay && (
            <button
              id="btn-hero-start-workout"
              type="button"
              className="btn btn-emerald"
              onClick={() => {
                if (suggestedWorkout) setSelectedWorkoutDay(suggestedWorkout);
                setActiveTab('workout');
              }}
            >
              <Dumbbell size={17} />
              <span>
                Odpal {suggestedWorkout ? `Trening ${suggestedWorkout}` : 'Trening PRO'}
              </span>
            </button>
          )}

          <button
            id="btn-hero-open-nutrition"
            type="button"
            className={`btn ${workDay ? 'btn-orange' : 'btn-ghost'}`}
            onClick={() => setActiveTab('nutrition')}
          >
            <Utensils size={17} />
            <span>{workDay ? 'Micha 11,5h & Ratunek' : 'Dodaj posiłek / Skaner'}</span>
          </button>
        </div>
      </section>

      {/* 3. PIERŚCIENIE POSTĘPU (SVG): KALORIE, BIAŁKO, WODA, KROKI */}
      <section className="glass-card" aria-label="Dzienne pierścienie postępu">
        <div className="section-header">
          <h2 className="section-title">
            <Flame size={18} style={{ color: 'var(--accent-orange)' }} />
            <span>Bilans Dnia na Żywo</span>
          </h2>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Pozostało:{' '}
            <strong className="mono" style={{ color: '#f8fafc' }}>
              {Math.max(0, effectiveCalorieTarget - Math.round(nutritionTotals.kcal))} kcal
            </strong>{' '}
            •{' '}
            <strong className="mono" style={{ color: '#34d399' }}>
              {Math.max(0, state.profile.proteinTargetG - Math.round(nutritionTotals.protein))}g B
            </strong>
          </span>
        </div>

        <div className="grid-4" style={{ marginBottom: 14 }}>
          <SvgProgressRing
            label="Kalorie"
            current={nutritionTotals.kcal}
            target={effectiveCalorieTarget}
            unit="kcal"
            color="#ff7900"
          />
          <SvgProgressRing
            label="Białko"
            current={nutritionTotals.protein}
            target={state.profile.proteinTargetG}
            unit="g"
            color="#10b981"
          />
          <SvgProgressRing
            label="Woda"
            current={waterLiters}
            target={state.profile.waterTargetLiters}
            unit="L"
            color="#38bdf8"
            decimals={1}
          />
          <SvgProgressRing
            label="Kroki"
            current={todayMetrics.steps}
            target={effectiveStepsTarget}
            unit=""
            color="#9d4edd"
          />
        </div>

        {/* Fast Thumb Controls for Water & Steps */}
        <div className="responsive-split" style={{ gap: 10 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 14,
              background: 'rgba(14, 14, 19, 0.7)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Droplets size={18} style={{ color: '#38bdf8' }} />
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>Szybka Woda</div>
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  {todayMetrics.waterBottles}/7 butelek (po 0,5L)
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm btn-ghost mono"
                onClick={() => setWaterBottles(selectedDate, todayMetrics.waterBottles - 1)}
              >
                -0,5L
              </button>
              <button
                id="btn-quick-water-plus"
                type="button"
                className="btn btn-sm btn-ghost mono"
                style={{ borderColor: 'rgba(56,189,248,0.45)', color: '#38bdf8' }}
                onClick={() => setWaterBottles(selectedDate, todayMetrics.waterBottles + 1)}
              >
                +0,5L
              </button>
            </div>
          </div>

          <form
            onSubmit={handleStepsSave}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 14,
              background: 'rgba(14, 14, 19, 0.7)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <Footprints size={18} style={{ color: '#c77dff', flexShrink: 0 }} />
            <input
              type="number"
              inputMode="numeric"
              className="input-glass mono"
              style={{ minHeight: 36, padding: '6px 10px', fontSize: '0.84rem' }}
              placeholder={`Kroki (teraz: ${todayMetrics.steps})`}
              value={stepsDraft}
              onChange={(e) => setStepsDraft(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-sm btn-ghost mono"
              onClick={() => setDailySteps(selectedDate, todayMetrics.steps + 1000)}
              title="Dodaj +1000 kroków"
            >
              +1k
            </button>
            <button type="submit" className="btn btn-sm btn-violet">
              <Plus size={15} />
            </button>
          </form>
        </div>
      </section>

      {/* 4. TYGODNIOWY RAPORT FORMY (KPI JAK W TABELI SPRZEDAŻOWEJ) */}
      <section className="glass-card" aria-label="Tygodniowy Raport Formy KPI">
        <div className="section-header">
          <div>
            <h2 className="section-title">
              <Award size={18} style={{ color: 'var(--accent-emerald)' }} />
              <span>Tygodniowy Raport Formy (KPI)</span>
            </h2>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              Tydzień rozliczeniowy ({weeklyKpi.weekRangeLabel}) • Styl targetów sprzedażowych FA141
            </p>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
              SKUTECZNOŚĆ TYGODNIA
            </div>
            <div
              className="mono"
              style={{
                fontSize: '1.45rem',
                fontWeight: 800,
                color:
                  weeklyKpi.overallPct >= 80
                    ? 'var(--accent-emerald)'
                    : weeklyKpi.overallPct >= 50
                      ? 'var(--accent-orange)'
                      : '#f87171',
              }}
            >
              {weeklyKpi.overallPct}%
            </div>
          </div>
        </div>

        <div className="progress-track" style={{ marginBottom: 14, height: 9 }}>
          <div
            className="progress-fill"
            style={{
              width: `${weeklyKpi.overallPct}%`,
              background:
                weeklyKpi.overallPct >= 80
                  ? 'linear-gradient(90deg, #10b981, #34d399)'
                  : 'linear-gradient(90deg, #ff7900, #10b981)',
            }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="kpi-row">
            <div>
              <div style={{ fontSize: '0.83rem', fontWeight: 700 }}>Treningi siłowe w dni wolne</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                Plan minimum: 3 sesje (A / B / C) w tygodniu
              </div>
            </div>
            <span
              className={`badge mono ${
                weeklyKpi.workoutsDone >= 3 ? 'badge-emerald' : 'badge-orange'
              }`}
            >
              {weeklyKpi.workoutsDone} / 3
            </span>
          </div>

          <div className="kpi-row">
            <div>
              <div style={{ fontSize: '0.83rem', fontWeight: 700 }}>
                Dni z dowiezionym białkiem
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                Minimum 90% celu ({Math.round(state.profile.proteinTargetG * 0.9)}g+ na dobę)
              </div>
            </div>
            <span
              className={`badge mono ${
                weeklyKpi.proteinHitDays >= 5 ? 'badge-emerald' : 'badge-neutral'
              }`}
            >
              {weeklyKpi.proteinHitDays} / 7
            </span>
          </div>

          <div className="kpi-row">
            <div>
              <div style={{ fontSize: '0.83rem', fontWeight: 700 }}>Średnia dzienna kroków</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                Cel dynamiczny NEAT: {effectiveStepsTarget} kroków
              </div>
            </div>
            <span
              className={`badge mono ${
                weeklyKpi.avgSteps >= effectiveStepsTarget ? 'badge-emerald' : 'badge-violet'
              }`}
            >
              {weeklyKpi.avgSteps.toLocaleString('pl-PL')} kr.
            </span>
          </div>

          <div className="kpi-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TrendingDown size={17} style={{ color: '#34d399', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '0.83rem', fontWeight: 700 }}>
                  Szacowany deficyt tygodniowy
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  Tempo spalania tłuszczu: ok.{' '}
                  <strong className="mono" style={{ color: '#34d399' }}>
                    -{Math.max(0, weeklyKpi.estimatedWeeklyDeficit / 7700).toFixed(2)} kg
                  </strong>{' '}
                  / tydz.
                </div>
              </div>
            </div>
            <span className="badge badge-emerald mono">
              -{weeklyKpi.estimatedWeeklyDeficit.toLocaleString('pl-PL')} kcal
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
