import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Disc,
  Flame,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  calculateOlympicPlates,
  generateWarmupRamp,
} from '../data/workoutPlan';
import {
  playHiitRestStart,
  playHiitTick,
  playHiitWorkStart,
  playRestFinishedBell,
  playTone,
  triggerHaptic,
} from '../utils/audioHaptics';
import type { MuscleGroup, WorkoutSession } from '../types/app';
import { addDays, toLocalDateString } from '../data/scheduleData';

interface FinisherTimersProps {
  onHiitComplete?: () => void;
  onDropsetComplete?: (w1: number, w2: number, w3: number) => void;
}

export const FinisherTimersPanel: React.FC<FinisherTimersProps> = ({
  onHiitComplete,
  onDropsetComplete,
}) => {
  // ===== 1. HIIT 40s / 20s x 8 TIMER =====
  const [workSec, setWorkSec] = useState(40);
  const [restSec, setRestSec] = useState(20);
  const [totalRounds, setTotalRounds] = useState(8);

  const [hiitPhase, setHiitPhase] = useState<'IDLE' | 'PREP' | 'WORK' | 'REST' | 'DONE'>('IDLE');
  const [hiitRunning, setHiitRunning] = useState(false);
  const [currentRound, setCurrentRound] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(40);

  useEffect(() => {
    if (!hiitRunning || hiitPhase === 'IDLE' || hiitPhase === 'DONE') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) {
          if (prev <= 4) playHiitTick();
          return prev - 1;
        }
        // Transition to next phase
        if (hiitPhase === 'PREP') {
          setHiitPhase('WORK');
          playHiitWorkStart();
          return workSec;
        }
        if (hiitPhase === 'WORK') {
          if (currentRound >= totalRounds) {
            setHiitPhase('DONE');
            setHiitRunning(false);
            playRestFinishedBell();
            onHiitComplete?.();
            return 0;
          }
          setHiitPhase('REST');
          playHiitRestStart();
          return restSec;
        }
        if (hiitPhase === 'REST') {
          setCurrentRound((r) => r + 1);
          setHiitPhase('WORK');
          playHiitWorkStart();
          return workSec;
        }
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [hiitRunning, hiitPhase, currentRound, totalRounds, workSec, restSec, onHiitComplete]);

  const startHiit = () => {
    if (hiitPhase === 'IDLE' || hiitPhase === 'DONE') {
      setCurrentRound(1);
      setHiitPhase('PREP');
      setSecondsLeft(5);
      setHiitRunning(true);
      playHiitTick();
    } else {
      setHiitRunning((r) => !r);
    }
  };

  const resetHiit = () => {
    setHiitRunning(false);
    setHiitPhase('IDLE');
    setCurrentRound(1);
    setSecondsLeft(workSec);
  };

  // ===== 2. DROP-SET 20-15-10 COACH =====
  const [baseDropWeight, setBaseDropWeight] = useState(12);
  const [dropStage, setDropStage] = useState<0 | 1 | 2 | 3 | 4>(0); // 0=idle, 1=20reps, 2=15reps, 3=10reps, 4=done
  const [dropTutSec, setDropTutSec] = useState(0);

  const wStage1 = baseDropWeight;
  const wStage2 = Math.max(2, Math.round((baseDropWeight * 0.75) * 2) / 2);
  const wStage3 = Math.max(1, Math.round((baseDropWeight * 0.5) * 2) / 2);

  useEffect(() => {
    if (dropStage < 1 || dropStage > 3) return;
    const id = window.setInterval(() => {
      setDropTutSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [dropStage]);

  const advanceDropStage = () => {
    triggerHaptic([120, 60, 120]);
    if (dropStage === 0 || dropStage === 4) {
      setDropTutSec(0);
      setDropStage(1);
      playHiitWorkStart();
    } else if (dropStage === 1) {
      setDropStage(2);
      playTone(880, 180, 'sawtooth', 0.2);
    } else if (dropStage === 2) {
      setDropStage(3);
      playTone(988, 200, 'sawtooth', 0.22);
    } else if (dropStage === 3) {
      setDropStage(4);
      playRestFinishedBell();
      onDropsetComplete?.(wStage1, wStage2, wStage3);
    }
  };

  // ===== 3. TEMPO 3-0-1-0 METRONOME & PLANK 60S =====
  const [plankLeft, setPlankLeft] = useState(0);
  const [tempoActive, setTempoActive] = useState(false);
  const [tempoBeat, setTempoBeat] = useState<'DÓŁ 3' | 'DÓŁ 2' | 'DÓŁ 1' | 'GÓRA!'>('DÓŁ 3');

  useEffect(() => {
    if (plankLeft <= 0) return;
    const id = window.setInterval(() => {
      setPlankLeft((s) => {
        if (s <= 1) {
          playRestFinishedBell();
          return 0;
        }
        if (s <= 4) playHiitTick();
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [plankLeft]);

  useEffect(() => {
    if (!tempoActive) return;
    const phases: ('DÓŁ 3' | 'DÓŁ 2' | 'DÓŁ 1' | 'GÓRA!')[] = [
      'DÓŁ 3',
      'DÓŁ 2',
      'DÓŁ 1',
      'GÓRA!',
    ];
    let idx = 0;
    playTone(440, 80, 'sine', 0.12);

    const id = window.setInterval(() => {
      idx = (idx + 1) % phases.length;
      const p = phases[idx];
      setTempoBeat(p);
      if (p === 'GÓRA!') {
        playTone(880, 120, 'triangle', 0.2);
        triggerHaptic(50);
      } else {
        playTone(440, 75, 'sine', 0.11);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [tempoActive]);

  const hiitBgStyle: React.CSSProperties =
    hiitPhase === 'WORK'
      ? {
          background:
            'linear-gradient(155deg, rgba(239, 68, 68, 0.38) 0%, rgba(127, 29, 29, 0.45) 55%, rgba(18, 18, 24, 0.92) 100%)',
          borderColor: '#ef4444',
          boxShadow: '0 0 36px rgba(239, 68, 68, 0.32)',
        }
      : hiitPhase === 'REST'
        ? {
            background:
              'linear-gradient(155deg, rgba(16, 185, 129, 0.34) 0%, rgba(6, 78, 59, 0.45) 55%, rgba(18, 18, 24, 0.92) 100%)',
            borderColor: '#10b981',
            boxShadow: '0 0 32px rgba(16, 185, 129, 0.28)',
          }
        : hiitPhase === 'PREP'
          ? {
              background:
                'linear-gradient(155deg, rgba(255, 121, 0, 0.32) 0%, rgba(24, 24, 29, 0.9) 100%)',
              borderColor: '#ff7900',
            }
          : {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* HIIT TIMER 40/20 x 8 */}
      <section className="glass-card" style={hiitBgStyle}>
        <div className="section-header">
          <div className="section-title">
            <Flame size={19} style={{ color: '#ef4444' }} />
            <span>Timer HIIT (40s Pracy / 20s Przerwy × 8)</span>
          </div>
          <span className="badge badge-red mono">
            RUNDA {currentRound}/{totalRounds}
          </span>
        </div>

        <div
          style={{
            textAlign: 'center',
            padding: '18px 10px',
            borderRadius: 18,
            background: 'rgba(9, 9, 11, 0.48)',
            border: '1px solid rgba(255,255,255,0.1)',
            marginBottom: 14,
          }}
        >
          <div
            style={{
              fontSize: '0.82rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              color:
                hiitPhase === 'WORK'
                  ? '#fca5a5'
                  : hiitPhase === 'REST'
                    ? '#6ee7b7'
                    : hiitPhase === 'PREP'
                      ? '#fdba74'
                      : 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            {hiitPhase === 'IDLE' && 'GOTOWY NA FINISZ METABOLICZNY'}
            {hiitPhase === 'PREP' && 'PRZYGOTUJ SIĘ — START ZA CHWILĘ!'}
            {hiitPhase === 'WORK' && 'OGIEŃ! MAKSYMALNA PRACA (40S)'}
            {hiitPhase === 'REST' && 'ODDECH / LUŹNE TEMPO (20S)'}
            {hiitPhase === 'DONE' && 'BRAWO! 8 RUND HIIT UKOŃCZONE!'}
          </div>

          <div
            className="mono"
            style={{
              fontSize: '3.6rem',
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: '-0.03em',
            }}
          >
            00:{String(secondsLeft).padStart(2, '0')}
          </div>

          {/* Round Dots */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: 6,
              marginTop: 12,
            }}
          >
            {Array.from({ length: totalRounds }).map((_, i) => {
              const rNum = i + 1;
              const done = hiitPhase === 'DONE' || rNum < currentRound;
              const active = rNum === currentRound && hiitPhase !== 'IDLE' && hiitPhase !== 'DONE';
              return (
                <span
                  key={rNum}
                  style={{
                    width: active ? 24 : 10,
                    height: 10,
                    borderRadius: 99,
                    transition: 'all 0.2s ease',
                    background: done
                      ? '#10b981'
                      : active
                        ? hiitPhase === 'WORK'
                          ? '#ef4444'
                          : '#34d399'
                        : 'rgba(255,255,255,0.16)',
                  }}
                />
              );
            })}
          </div>
        </div>

        {hiitPhase === 'IDLE' && (
          <div className="grid-3" style={{ marginBottom: 12 }}>
            <div>
              <label className="field-label">Praca (s)</label>
              <input
                type="number"
                className="input-glass mono"
                value={workSec}
                onChange={(e) => {
                  const v = Math.max(10, Number(e.target.value) || 40);
                  setWorkSec(v);
                  setSecondsLeft(v);
                }}
              />
            </div>
            <div>
              <label className="field-label">Przerwa (s)</label>
              <input
                type="number"
                className="input-glass mono"
                value={restSec}
                onChange={(e) => setRestSec(Math.max(5, Number(e.target.value) || 20))}
              />
            </div>
            <div>
              <label className="field-label">Rundy</label>
              <input
                type="number"
                className="input-glass mono"
                value={totalRounds}
                onChange={(e) => setTotalRounds(Math.max(1, Number(e.target.value) || 8))}
              />
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            id="btn-hiit-start-toggle"
            type="button"
            className={`btn btn-block ${hiitPhase === 'WORK' ? 'btn-red' : 'btn-orange'}`}
            onClick={startHiit}
          >
            {hiitRunning ? <Pause size={18} /> : <Play size={18} />}
            <span>
              {hiitPhase === 'IDLE' || hiitPhase === 'DONE'
                ? 'Start HIIT 8 Rund'
                : hiitRunning
                  ? 'Pauza'
                  : 'Wznów'}
            </span>
          </button>
          <button type="button" className="btn btn-ghost" onClick={resetHiit} aria-label="Reset HIIT">
            <RotateCcw size={17} />
          </button>
        </div>
      </section>

      {/* DROP-SET 20-15-10 COUNTER */}
      <section className="glass-card glass-card-orange">
        <div className="section-header">
          <div className="section-title">
            <Layers size={19} style={{ color: 'var(--accent-orange)' }} />
            <span>Licznik Drop-Set 20 – 15 – 10 (Barki 3D)</span>
          </div>
          {dropStage >= 1 && dropStage <= 3 && (
            <span className="badge badge-red mono">TUT: {dropTutSec}s</span>
          )}
        </div>

        <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
          Zero odpoczynku między zrzutami ciężaru! Wpisz ciężar startowy hantli, a kalkulator wyliczy
          dokładne przeskoki i poprowadzi Cię przez potrójny zrzut.
        </p>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <label className="field-label" style={{ margin: 0, whiteSpace: 'nowrap' }}>
            Hantle startowe (kg):
          </label>
          <input
            type="number"
            step="1"
            inputMode="decimal"
            className="input-glass mono"
            style={{ maxWidth: 110, minHeight: 38 }}
            value={baseDropWeight}
            onChange={(e) => setBaseDropWeight(Math.max(2, Number(e.target.value) || 12))}
          />
        </div>

        <div className="grid-3" style={{ marginBottom: 14 }}>
          {[
            { st: 1, reps: 20, w: wStage1, title: 'ETAP 1' },
            { st: 2, reps: 15, w: wStage2, title: 'ZBIJ -25%' },
            { st: 3, reps: 10, w: wStage3, title: 'FINISZ -50%' },
          ].map((item) => {
            const isCurrent = dropStage === item.st;
            const isDone = dropStage > item.st;
            return (
              <div
                key={item.st}
                style={{
                  padding: '12px 8px',
                  borderRadius: 14,
                  textAlign: 'center',
                  background: isCurrent
                    ? 'rgba(255, 121, 0, 0.24)'
                    : isDone
                      ? 'rgba(16, 185, 129, 0.16)'
                      : 'rgba(12, 12, 16, 0.72)',
                  border: `1.5px solid ${
                    isCurrent
                      ? '#ff7900'
                      : isDone
                        ? '#10b981'
                        : 'rgba(255,255,255,0.08)'
                  }`,
                }}
              >
                <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
                  {item.title}
                </div>
                <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, margin: '2px 0' }}>
                  {item.reps} powt.
                </div>
                <div className="mono" style={{ fontSize: '0.78rem', color: '#ff9838' }}>
                  {item.w} kg
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            id="btn-dropset-advance"
            type="button"
            className="btn btn-orange btn-block"
            onClick={advanceDropStage}
          >
            <Zap size={17} />
            <span>
              {dropStage === 0 && `Start Drop-Set (${wStage1}kg × 20)`}
              {dropStage === 1 && `Zrobione 20! Zrzut na ${wStage2}kg × 15 →`}
              {dropStage === 2 && `Zrobione 15! Zrzut na ${wStage3}kg × 10 →`}
              {dropStage === 3 && 'Zakończ Drop-Set (45 powt. łącznie!)'}
              {dropStage === 4 && `Ukończono w ${dropTutSec}s! Odpal kolejną serię`}
            </span>
          </button>
          {dropStage > 0 && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setDropStage(0);
                setDropTutSec(0);
              }}
            >
              <RotateCcw size={16} />
            </button>
          )}
        </div>
      </section>

      {/* PLANK TIMER & TEMPO 3-0-1-0 METRONOME */}
      <div className="grid-2">
        <div className="glass-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
            <Timer size={17} style={{ color: 'var(--accent-emerald)' }} />
            <h3 style={{ fontSize: '0.88rem', fontWeight: 700 }}>Stoper Plank Core</h3>
          </div>
          <div
            className="mono"
            style={{
              fontSize: '1.8rem',
              fontWeight: 800,
              textAlign: 'center',
              margin: '6px 0 10px',
              color: plankLeft > 0 ? '#34d399' : 'var(--text-primary)',
            }}
          >
            {plankLeft > 0 ? `${plankLeft}s` : 'Gotowy'}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-sm btn-ghost btn-block mono"
              onClick={() => setPlankLeft(45)}
            >
              45s
            </button>
            <button
              type="button"
              className="btn btn-sm btn-emerald btn-block mono"
              onClick={() => setPlankLeft(60)}
            >
              60s
            </button>
            {plankLeft > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-red"
                onClick={() => setPlankLeft(0)}
              >
                Stop
              </button>
            )}
          </div>
        </div>

        <div className="glass-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 }}>
            <Volume2 size={17} style={{ color: 'var(--accent-violet)' }} />
            <h3 style={{ fontSize: '0.88rem', fontWeight: 700 }}>Metronom Tempa 3s</h3>
          </div>
          <div
            className="mono"
            style={{
              fontSize: '1.35rem',
              fontWeight: 800,
              textAlign: 'center',
              margin: '9px 0 12px',
              color: tempoActive
                ? tempoBeat === 'GÓRA!'
                  ? '#34d399'
                  : '#c77dff'
                : 'var(--text-secondary)',
            }}
          >
            {tempoActive ? tempoBeat : '3 - 0 - 1 - 0'}
          </div>
          <button
            type="button"
            className={`btn btn-sm btn-block ${tempoActive ? 'btn-red' : 'btn-violet'}`}
            onClick={() => setTempoActive((a) => !a)}
          >
            {tempoActive ? 'Wyłącz Metronom' : 'Włącz Rytm 3s w dół'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ProToolsProps {
  sessions: WorkoutSession[];
  onDeleteSession: (id: string) => void;
}

const ALL_MUSCLES: MuscleGroup[] = [
  'Klatka',
  'Plecy',
  'Barki',
  'Czworogłowe',
  'Dwugłowe / Pośladki',
  'Biceps',
  'Triceps',
  'Łydki',
  'Brzuch / Core',
];

export const ProStrengthToolsPanel: React.FC<ProToolsProps> = ({
  sessions,
  onDeleteSession,
}) => {
  const [targetBarWeight, setTargetBarWeight] = useState(85);
  const [barTypeKg, setBarTypeKg] = useState(20);

  const plates = useMemo(
    () => calculateOlympicPlates(targetBarWeight, barTypeKg),
    [targetBarWeight, barTypeKg]
  );

  const warmupSets = useMemo(() => generateWarmupRamp(targetBarWeight), [targetBarWeight]);

  // Weekly Muscle Volume & Recovery Status (last 7 days)
  const muscleStats = useMemo(() => {
    const today = toLocalDateString();
    const sevenDaysAgo = addDays(today, -7);
    const recent = sessions.filter((s) => !s.isBaselineSeed && s.date >= sevenDaysAgo);

    return ALL_MUSCLES.map((muscle) => {
      let sets = 0;
      let lastDate: string | null = null;
      for (const s of sessions) {
        if (s.isBaselineSeed) continue;
        for (const ex of s.exercises) {
          if (ex.muscleGroup === muscle) {
            const doneCount = ex.sets.filter((st) => st.completed).length;
            if (s.date >= sevenDaysAgo) {
              sets += doneCount;
            }
            if (doneCount > 0 && (!lastDate || s.date > lastDate)) {
              lastDate = s.date;
            }
          }
        }
      }
      return {
        muscle,
        weeklySets: sets,
        lastDate,
        sessionsCount: recent.length,
      };
    });
  }, [sessions]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 1. OLYMPIC PLATE & WARM-UP CALCULATOR */}
      <section className="glass-card">
        <div className="section-header">
          <div className="section-title">
            <Disc size={19} style={{ color: 'var(--accent-orange)' }} />
            <span>Kalkulator Talerzy + Rampa Rozgrzewkowa</span>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: 12 }}>
          <div>
            <label className="field-label">Ciężar roboczy na sztandze (kg)</label>
            <input
              type="number"
              step="2.5"
              inputMode="decimal"
              className="input-glass mono"
              value={targetBarWeight}
              onChange={(e) => setTargetBarWeight(Math.max(20, Number(e.target.value) || 60))}
            />
          </div>
          <div>
            <label className="field-label">Waga gryfu</label>
            <select
              className="input-glass mono"
              value={barTypeKg}
              onChange={(e) => setBarTypeKg(Number(e.target.value))}
            >
              <option value={20}>Gryf olimpijski 20 kg</option>
              <option value={15}>Gryf 15 kg</option>
              <option value={10}>Gryf łamany EZ 10 kg</option>
            </select>
          </div>
        </div>

        <div
          style={{
            padding: 12,
            borderRadius: 14,
            background: 'rgba(12, 12, 16, 0.78)',
            border: '1px solid var(--border-subtle)',
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: 8 }}>
            Załóż <strong>NA JEDNĄ STRONĘ</strong> gryfu ({barTypeKg} kg):
          </div>
          {plates.perSide.length === 0 ? (
            <div className="mono" style={{ fontSize: '0.88rem' }}>
              Sam pusty gryf ({barTypeKg} kg)
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              {plates.perSide.map((p) => (
                <div
                  key={p.plate}
                  className="mono"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 11px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.06)',
                    border: `1.5px solid ${p.color}`,
                    fontWeight: 800,
                    fontSize: '0.84rem',
                  }}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: p.color,
                    }}
                  />
                  <span>
                    {p.count} × {p.plate} kg
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: 8 }}>
          Sugerowana rozgrzewka pod {targetBarWeight} kg (bez zmęczenia przed serią główną):
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {warmupSets.map((ws, i) => (
            <div key={i} className="kpi-row" style={{ padding: '8px 12px' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{ws.label}</span>
              <span className="mono" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                {ws.weight} kg × {ws.reps} <span style={{ color: 'var(--text-muted)' }}>({ws.rest})</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 2. WEEKLY MUSCLE VOLUME & RECOVERY RADAR */}
      <section className="glass-card">
        <div className="section-header">
          <div className="section-title">
            <Activity size={19} style={{ color: 'var(--accent-emerald)' }} />
            <span>Objętość Tygodniowa i Regeneracja Partii</span>
          </div>
          <span className="badge badge-neutral">Cel: 10–16 serii / tydz.</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {muscleStats.map((m) => {
            const pct = Math.min(100, Math.round((m.weeklySets / 14) * 100));
            return (
              <div key={m.muscle}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.78rem',
                    marginBottom: 4,
                  }}
                >
                  <span style={{ fontWeight: 700 }}>{m.muscle}</span>
                  <span className="mono" style={{ color: 'var(--text-secondary)' }}>
                    {m.weeklySets} serii/7d{' '}
                    {m.lastDate ? `• ost. ${m.lastDate.slice(5)}` : '• świeża 100%'}
                  </span>
                </div>
                <div className="progress-track" style={{ height: 6 }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${Math.max(4, pct)}%`,
                      background:
                        m.weeklySets >= 10
                          ? 'var(--accent-emerald)'
                          : m.weeklySets > 0
                            ? 'var(--accent-orange)'
                            : 'rgba(255,255,255,0.16)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. WORKOUT HISTORY & TONNAGE LOG */}
      <section className="glass-card">
        <div className="section-header">
          <div className="section-title">
            <Award size={19} style={{ color: 'var(--accent-violet)' }} />
            <span>Historia Sesji i Tonaż</span>
          </div>
          <span className="badge badge-violet mono">{sessions.length} zapisów</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {sessions.map((s) => (
            <div key={s.id} className="kpi-row" style={{ alignItems: 'flex-start' }}>
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <span style={{ fontWeight: 800, fontSize: '0.86rem' }}>{s.dayTitle}</span>
                  {s.isBaselineSeed && (
                    <span className="badge badge-neutral">Baza Ghost Stats</span>
                  )}
                  {s.prCount > 0 && <span className="badge badge-emerald">+{s.prCount} PR!</span>}
                </div>
                <div
                  className="mono"
                  style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: 3 }}
                >
                  Data: {s.date} • Czas: {s.durationMinutes} min • Serie: {s.completedSets}
                </div>
              </div>

              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div className="mono" style={{ fontWeight: 800, color: '#ff9838' }}>
                  {s.totalTonnageKg.toLocaleString('pl-PL')} kg
                </div>
                {!s.isBaselineSeed && (
                  <button
                    type="button"
                    onClick={() => onDeleteSession(s.id)}
                    style={{
                      fontSize: '0.7rem',
                      color: '#f87171',
                      marginTop: 4,
                    }}
                  >
                    Usuń
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
