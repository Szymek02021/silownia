import React from 'react';
import {
  Activity,
  CalendarDays,
  Dumbbell,
  Flame,
  SkipForward,
  Timer,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/appContextInstance';
import type { NavTab } from '../types/app';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'today', label: 'Dziś', icon: <Flame size={20} /> },
  { id: 'workout', label: 'Trening', icon: <Dumbbell size={20} /> },
  { id: 'nutrition', label: 'Micha', icon: <Utensils size={20} /> },
  { id: 'schedule', label: 'Grafik', icon: <CalendarDays size={20} /> },
  { id: 'progress', label: 'Progres/BIA', icon: <Activity size={20} /> },
];

export const BottomNav: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    restTimer,
    adjustRestTimer,
    stopRestTimer,
  } = useApp();

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const progressPct = restTimer
    ? Math.max(0, Math.min(100, (restTimer.remainingSeconds / restTimer.totalSeconds) * 100))
    : 0;

  return (
    <>
      {restTimer && restTimer.active && (
        <div className="floating-rest-timer" role="timer" aria-live="polite">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'var(--accent-orange-soft)',
                  border: '1px solid var(--accent-orange-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-orange)',
                  flexShrink: 0,
                }}
              >
                <Timer size={20} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '0.72rem',
                    color: 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {restTimer.label}
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: '1.25rem',
                    fontWeight: 800,
                    color: restTimer.remainingSeconds <= 10 ? '#f87171' : '#ffffff',
                  }}
                >
                  {formatSec(restTimer.remainingSeconds)}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button
                id="btn-rest-minus15"
                type="button"
                className="btn btn-sm btn-ghost mono"
                onClick={() => adjustRestTimer(-15)}
              >
                -15s
              </button>
              <button
                id="btn-rest-plus15"
                type="button"
                className="btn btn-sm btn-ghost mono"
                onClick={() => adjustRestTimer(15)}
              >
                +15s
              </button>
              <button
                id="btn-rest-skip"
                type="button"
                className="btn btn-sm btn-orange"
                onClick={stopRestTimer}
              >
                <SkipForward size={14} />
                <span>Pomiń</span>
              </button>
            </div>
          </div>

          <div className="progress-track" style={{ marginTop: 8, height: 5 }}>
            <div
              className="progress-fill"
              style={{
                width: `${progressPct}%`,
                background:
                  restTimer.remainingSeconds <= 10
                    ? 'var(--accent-red)'
                    : 'var(--accent-orange)',
              }}
            />
          </div>
        </div>
      )}

      <nav className="bottom-nav" aria-label="Główna nawigacja">
        <div className="bottom-nav-inner">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-tab-${item.id}`}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                {isActive && <span className="nav-indicator" />}
                <span className="nav-icon-wrap">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
