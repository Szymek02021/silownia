import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Edit3,
  Paintbrush,
  Radio,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/appContextInstance';
import {
  POLISH_MONTHS,
  POLISH_WEEKDAYS_SHORT,
  detectUpcomingWorkMarathon,
  formatPolishDate,
  getOrFallbackDaySchedule,
  getShiftBadgeText,
  getShiftEndTime,
  isFreeTrainingDay,
  isWorkShift,
} from '../data/scheduleData';
import type { DaySchedule, ShiftCode, WorkoutDayId } from '../types/app';
import { WORKOUT_DAYS_META } from '../data/workoutPlan';
import { triggerHaptic } from '../utils/audioHaptics';

const SHIFT_PRESETS: {
  code: ShiftCode;
  label: string;
  startTime?: string;
  hours: number;
}[] = [
  { code: 'WOL', label: 'WOL (Dzień wolny)', hours: 0 },
  { code: 'ODB', label: 'ODB (Odbiór 8h)', hours: 8 },
  { code: 'WORK_11_5', label: '9:30 (11,5h)', startTime: '09:30', hours: 11.5 },
  { code: 'WORK_11', label: '10:00 (11h)', startTime: '10:00', hours: 11 },
  { code: 'WORK_8', label: '10:00 (8h)', startTime: '10:00', hours: 8 },
  { code: 'WORK_7', label: '14:00 (7h)', startTime: '14:00', hours: 7 },
  { code: 'SW_ZAMK', label: 'ŚW ZAMK (Zamknięte)', hours: 0 },
  { code: 'URLOP', label: 'URLOP (8h)', hours: 8 },
];

export const ScheduleModule: React.FC = () => {
  const {
    state,
    selectedDate,
    setSelectedDate,
    upsertDaySchedule,
    batchUpsertSchedule,
    setActiveTab,
    setSelectedWorkoutDay,
    showToast,
  } = useApp();

  // Default calendar view to December 2026 (2026-12) so the user immediately sees the full Grudzień 2026 160h schedule
  const [viewYear, setViewYear] = useState<number>(2026);
  const [viewMonth, setViewMonth] = useState<number>(11); // 0-indexed: 11 = Grudzień
  const [focusedDayStr, setFocusedDayStr] = useState<string>('2026-12-01');

  // Fast Paint Mode for creating January 2027+ schedules rapidly
  const [paintMode, setPaintMode] = useState(false);
  const [paintPresetIdx, setPaintPresetIdx] = useState(2); // 9:30 (11.5h)
  const [paintToggleLive, setPaintToggleLive] = useState(false);

  const changeMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setViewYear(y);
    setViewMonth(m);
    const firstDay = `${y}-${String(m + 1).padStart(2, '0')}-01`;
    setFocusedDayStr(firstDay);
  };

  // Build calendar cells for viewYear & viewMonth
  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
    const startOffset = (firstOfMonth.getDay() + 6) % 7;

    const cells: { empty?: boolean; dateStr?: string; dayNum?: number; data?: DaySchedule }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ empty: true });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(
        2,
        '0'
      )}`;
      cells.push({
        dateStr,
        dayNum: d,
        data: getOrFallbackDaySchedule(state.schedule, dateStr),
      });
    }
    return cells;
  }, [viewYear, viewMonth, state.schedule]);

  // Monthly statistics
  const monthSummary = useMemo(() => {
    let totalHours = 0;
    let workDays = 0;
    let freeDays = 0;
    let liveDays = 0;

    for (const c of calendarCells) {
      if (!c.data) continue;
      totalHours += c.data.hours || 0;
      if (isWorkShift(c.data.shiftCode)) workDays += 1;
      else freeDays += 1;
      if (c.data.hasLive) liveDays += 1;
    }

    return { totalHours, workDays, freeDays, liveDays };
  }, [calendarCells]);

  const focusedDay = useMemo(
    () => getOrFallbackDaySchedule(state.schedule, focusedDayStr),
    [state.schedule, focusedDayStr]
  );

  const focusedMarathon = useMemo(
    () => detectUpcomingWorkMarathon(state.schedule, focusedDayStr),
    [state.schedule, focusedDayStr]
  );

  const handleDayCellClick = (dateStr: string) => {
    setFocusedDayStr(dateStr);
    setSelectedDate(dateStr);
    triggerHaptic(30);

    if (paintMode) {
      const existing = getOrFallbackDaySchedule(state.schedule, dateStr);
      if (paintToggleLive) {
        upsertDaySchedule({ ...existing, hasLive: !existing.hasLive });
      } else {
        const preset = SHIFT_PRESETS[paintPresetIdx];
        upsertDaySchedule({
          ...existing,
          shiftCode: preset.code,
          startTime: preset.startTime,
          hours: preset.hours,
          plannedWorkout: isWorkShift(preset.code) ? 'NONE' : existing.plannedWorkout,
        });
      }
    }
  };

  const handleAutoAssignWorkoutsForMonth = () => {
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cycle: WorkoutDayId[] = ['A', 'B', 'C'];
    let cycleIdx = 0;
    const updates: DaySchedule[] = [];

    // Group week by week so we target ~3 workouts per week on free days
    let weekWorkouts = 0;
    let lastTrainedDayNum = -3;

    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      if (dt.getDay() === 1) {
        weekWorkouts = 0;
      }
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(
        2,
        '0'
      )}`;
      const existing = getOrFallbackDaySchedule(state.schedule, dateStr);
      if (
        isFreeTrainingDay(existing.shiftCode) &&
        existing.shiftCode !== 'SW_ZAMK' &&
        weekWorkouts < 3 &&
        d - lastTrainedDayNum >= 1
      ) {
        const assigned = cycle[cycleIdx % 3];
        cycleIdx += 1;
        weekWorkouts += 1;
        lastTrainedDayNum = d;
        updates.push({ ...existing, plannedWorkout: assigned });
      } else {
        updates.push({ ...existing, plannedWorkout: 'NONE' });
      }
    }

    batchUpsertSchedule(updates);
    showToast(
      `Automatycznie rozpisano cykl Treningów A/B/C (3×/tydz.) na ${POLISH_MONTHS[viewMonth]} ${viewYear}!`,
      'emerald'
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 1. MONTH HEADER & KPI STRIP */}
      <section className="glass-card">
        <div className="section-header" style={{ marginBottom: 12 }}>
          <button
            id="btn-cal-prev-month"
            type="button"
            className="btn-icon"
            onClick={() => changeMonth(-1)}
            aria-label="Poprzedni miesiąc"
          >
            <ChevronLeft size={19} />
          </button>

          <div style={{ textAlign: 'center' }}>
            <h1 className="page-h1" style={{ fontSize: '1.16rem' }}>
              {POLISH_MONTHS[viewMonth]} {viewYear}
            </h1>
            <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              Suma etatu: <strong style={{ color: '#ff9838' }}>{monthSummary.totalHours}h</strong> •{' '}
              {monthSummary.workDays} zmian • {monthSummary.freeDays} wolnych •{' '}
              <span style={{ color: '#c77dff' }}>{monthSummary.liveDays} Live</span>
            </div>
          </div>

          <button
            id="btn-cal-next-month"
            type="button"
            className="btn-icon"
            onClick={() => changeMonth(1)}
            aria-label="Kolejny miesiąc (np. Styczeń 2027)"
          >
            <ChevronRight size={19} />
          </button>
        </div>

        {/* Quick Month Jumpers & Paint Mode Toggle */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`badge ${viewYear === 2026 && viewMonth === 11 ? 'badge-orange' : 'badge-neutral'}`}
              onClick={() => {
                setViewYear(2026);
                setViewMonth(11);
                setFocusedDayStr('2026-12-01');
              }}
            >
              Grudzień 2026 (160h)
            </button>
            <button
              type="button"
              className={`badge ${viewYear === 2027 && viewMonth === 0 ? 'badge-orange' : 'badge-neutral'}`}
              onClick={() => {
                setViewYear(2027);
                setViewMonth(0);
                setFocusedDayStr('2027-01-01');
              }}
            >
              Styczeń 2027
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`btn btn-sm ${paintMode ? 'btn-orange' : 'btn-ghost'}`}
              onClick={() => setPaintMode((p) => !p)}
            >
              <Paintbrush size={14} />
              <span>{paintMode ? 'Zakończ malowanie' : 'Szybki edytor'}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={handleAutoAssignWorkoutsForMonth}
              title="Rozpisz Treningi A/B/C na dni wolne"
            >
              <Sparkles size={14} style={{ color: '#34d399' }} />
              <span>Auto A/B/C</span>
            </button>
          </div>
        </div>

        {/* Fast Paint Brush Toolbar */}
        {paintMode && (
          <div
            style={{
              padding: 10,
              borderRadius: 14,
              background: 'rgba(255, 121, 0, 0.1)',
              border: '1px solid var(--accent-orange-border)',
              marginBottom: 12,
            }}
          >
            <div style={{ fontSize: '0.76rem', fontWeight: 700, marginBottom: 8 }}>
              Wybierz pędzel i dotykaj dni w kalendarzu (idealne do wpisania Stycznia 2027 w 15s):
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {SHIFT_PRESETS.map((p, idx) => (
                <button
                  key={p.code}
                  type="button"
                  className={`badge ${
                    !paintToggleLive && paintPresetIdx === idx ? 'badge-orange' : 'badge-neutral'
                  }`}
                  onClick={() => {
                    setPaintToggleLive(false);
                    setPaintPresetIdx(idx);
                  }}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                className={`badge ${paintToggleLive ? 'badge-violet' : 'badge-neutral'}`}
                onClick={() => setPaintToggleLive(true)}
              >
                <Radio size={11} /> Przełączaj LIVE MR JOKER
              </button>
            </div>
          </div>
        )}

        {/* CALENDAR GRID */}
        <div className="calendar-weekdays">
          {POLISH_WEEKDAYS_SHORT.map((wd) => (
            <div key={wd}>{wd}</div>
          ))}
        </div>

        <div className="calendar-grid">
          {calendarCells.map((cell, idx) => {
            if (cell.empty || !cell.dateStr || !cell.data) {
              return <div key={`empty_${idx}`} style={{ minHeight: 76 }} />;
            }

            const d = cell.data;
            const work = isWorkShift(d.shiftCode);
            const holiday = d.shiftCode === 'SW_ZAMK';
            const selected = cell.dateStr === focusedDayStr || cell.dateStr === selectedDate;
            const hasPrepAlert = Boolean(detectUpcomingWorkMarathon(state.schedule, cell.dateStr));

            return (
              <button
                key={cell.dateStr}
                type="button"
                className={`cal-day-cell ${
                  work ? 'is-work' : holiday ? 'is-holiday' : 'is-free'
                } ${selected ? 'is-selected' : ''}`}
                onClick={() => handleDayCellClick(cell.dateStr!)}
              >
                <div
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 800 }}>
                    {cell.dayNum}
                  </span>
                  <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                    {hasPrepAlert && (
                      <span title="Alert Meal Prep wieczorem!">
                        <AlertTriangle size={11} style={{ color: '#f87171' }} />
                      </span>
                    )}
                    {d.hasLive && <span className="live-dot" title="LIVE MR JOKER" />}
                  </div>
                </div>

                <div
                  className="mono"
                  style={{
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    lineHeight: 1.15,
                    color: work ? '#fdba74' : holiday ? '#fca5a5' : '#6ee7b7',
                    wordBreak: 'break-word',
                  }}
                >
                  {d.shiftCode === 'WORK_11_5'
                    ? '9:30 11,5h'
                    : d.shiftCode === 'WORK_11'
                      ? '10:00 11h'
                      : d.shiftCode === 'WORK_8'
                        ? '10:00 8h'
                        : d.shiftCode === 'WORK_7'
                          ? '14:00 7h'
                          : getShiftBadgeText(d)}
                </div>

                <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  {d.plannedWorkout && d.plannedWorkout !== 'NONE' && !work ? (
                    <span
                      className="mono"
                      style={{
                        fontSize: '0.6rem',
                        fontWeight: 800,
                        padding: '1px 5px',
                        borderRadius: 6,
                        background: 'rgba(16, 185, 129, 0.25)',
                        color: '#a7f3d0',
                      }}
                    >
                      Tr.{d.plannedWorkout}
                    </span>
                  ) : (
                    <span />
                  )}
                  {d.hasLive && (
                    <span style={{ fontSize: '0.58rem', fontWeight: 800, color: '#c77dff' }}>
                      LIVE
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. SELECTED DAY SUMMARY & INLINE EDITOR */}
      <section className="glass-card">
        <div className="section-header">
          <div className="section-title">
            <CalendarDays size={18} style={{ color: 'var(--accent-orange)' }} />
            <span>{formatPolishDate(focusedDayStr)}</span>
          </div>
          {focusedDay.hasLive && (
            <span className="badge badge-violet">
              <span className="live-dot" />
              <span>LIVE MR JOKER</span>
            </span>
          )}
        </div>

        {/* Suggested Strategy Box */}
        <div
          style={{
            padding: 13,
            borderRadius: 15,
            background: isWorkShift(focusedDay.shiftCode)
              ? 'rgba(255, 121, 0, 0.11)'
              : 'rgba(16, 185, 129, 0.11)',
            border: `1px solid ${
              isWorkShift(focusedDay.shiftCode)
                ? 'var(--accent-orange-border)'
                : 'var(--accent-emerald-border)'
            }`,
            marginBottom: 14,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '0.9rem', marginBottom: 4 }}>
            {isWorkShift(focusedDay.shiftCode)
              ? `Zmiana w salonie: ${focusedDay.startTime || '09:30'} – ${getShiftEndTime(
                  focusedDay.startTime,
                  focusedDay.hours
                )} (${String(focusedDay.hours).replace('.', ',')}h)`
              : focusedDay.plannedWorkout && focusedDay.plannedWorkout !== 'NONE'
                ? `Sugerowany plan: ${WORKOUT_DAYS_META[focusedDay.plannedWorkout].title}`
                : 'Dzień wolny / Regeneracja aktywna (7500+ kroków i 190g białka)'}
          </div>

          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
            {isWorkShift(focusedDay.shiftCode)
              ? 'Protokół FA141: bez ciężarów! Zabierz pudełka na 13:30 i 17:30, wypij 7 butelek wody i domknij białko po powrocie o 21:45.'
              : 'Wykorzystaj wypoczęty układ nerwowy na progresję ciężaru lub powtórzeń w głównych bojach.'}
          </p>

          {focusedMarathon && (
            <div
              style={{
                padding: '8px 10px',
                borderRadius: 10,
                background: 'rgba(239, 68, 68, 0.16)',
                border: '1px solid var(--accent-red-border)',
                fontSize: '0.76rem',
                color: '#fecaca',
                marginBottom: 10,
              }}
            >
              <strong>Uwaga wieczorem:</strong> od jutra rusza maraton {focusedMarathon.daysCount}{' '}
              zmian pod rząd ({focusedMarathon.totalHours}h) — przygotuj pudełka!
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {!isWorkShift(focusedDay.shiftCode) && (
              <button
                type="button"
                className="btn btn-sm btn-emerald"
                onClick={() => {
                  setSelectedDate(focusedDayStr);
                  if (focusedDay.plannedWorkout && focusedDay.plannedWorkout !== 'NONE') {
                    setSelectedWorkoutDay(focusedDay.plannedWorkout);
                  }
                  setActiveTab('workout');
                }}
              >
                <Dumbbell size={14} />
                <span>Otwórz Trening tego dnia</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-orange"
              onClick={() => {
                setSelectedDate(focusedDayStr);
                setActiveTab('nutrition');
              }}
            >
              <Utensils size={14} />
              <span>Otwórz Michę tego dnia</span>
            </button>
          </div>
        </div>

        {/* Manual Day Editor */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
          <Edit3 size={16} style={{ color: 'var(--text-secondary)' }} />
          <h3 style={{ fontSize: '0.86rem', fontWeight: 700 }}>Edytuj ten dzień w grafiku</h3>
        </div>

        <div className="grid-2" style={{ marginBottom: 10 }}>
          <div>
            <label className="field-label">Typ zmiany / Dnia</label>
            <select
              className="input-glass"
              value={focusedDay.shiftCode}
              onChange={(e) => {
                const code = e.target.value as ShiftCode;
                const preset = SHIFT_PRESETS.find((p) => p.code === code);
                upsertDaySchedule({
                  ...focusedDay,
                  shiftCode: code,
                  startTime:
                    preset?.startTime ??
                    (code === 'CUSTOM_WORK' ? focusedDay.startTime || '09:30' : undefined),
                  hours: preset ? preset.hours : focusedDay.hours || 8,
                });
              }}
            >
              {SHIFT_PRESETS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.label}
                </option>
              ))}
              <option value="CUSTOM_WORK">Własne godziny pracy</option>
            </select>
          </div>

          <div>
            <label className="field-label">Zaplanowany Trening</label>
            <select
              className="input-glass"
              value={focusedDay.plannedWorkout || 'NONE'}
              onChange={(e) =>
                upsertDaySchedule({
                  ...focusedDay,
                  plannedWorkout: e.target.value as WorkoutDayId | 'NONE',
                })
              }
            >
              <option value="NONE">Brak / Regeneracja</option>
              <option value="A">Trening A — Mocna Góra</option>
              <option value="B">Trening B — Ciężki Dół + Korpus</option>
              <option value="C">Trening C — Full Body + HIIT</option>
            </select>
          </div>
        </div>

        {isWorkShift(focusedDay.shiftCode) && (
          <div className="grid-2" style={{ marginBottom: 10 }}>
            <div>
              <label className="field-label">Godzina startu</label>
              <input
                type="time"
                className="input-glass mono"
                value={focusedDay.startTime || '09:30'}
                onChange={(e) =>
                  upsertDaySchedule({
                    ...focusedDay,
                    shiftCode: 'CUSTOM_WORK',
                    startTime: e.target.value,
                  })
                }
              />
            </div>
            <div>
              <label className="field-label">Liczba godzin (h)</label>
              <input
                type="number"
                step="0.5"
                inputMode="decimal"
                className="input-glass mono"
                value={focusedDay.hours}
                onChange={(e) =>
                  upsertDaySchedule({
                    ...focusedDay,
                    shiftCode: 'CUSTOM_WORK',
                    hours: Number(e.target.value) || 0,
                  })
                }
              />
            </div>
          </div>
        )}

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 12px',
            borderRadius: 12,
            background: 'rgba(157, 78, 221, 0.1)',
            border: '1px solid var(--accent-violet-border)',
            cursor: 'pointer',
            fontSize: '0.82rem',
            fontWeight: 700,
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Radio size={16} style={{ color: '#c77dff' }} />
            <span>Transmisja LIVE MR JOKER tego dnia</span>
          </span>
          <input
            type="checkbox"
            checked={focusedDay.hasLive}
            onChange={(e) => upsertDaySchedule({ ...focusedDay, hasLive: e.target.checked })}
            style={{ width: 20, height: 20, accentColor: '#9d4edd' }}
          />
        </label>
      </section>
    </div>
  );
};
