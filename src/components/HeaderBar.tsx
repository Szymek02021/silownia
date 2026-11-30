import React, { useEffect, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Settings,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/appContextInstance';
import {
  addDays,
  formatPolishDate,
  getShiftBadgeText,
  isWorkShift,
  toLocalDateString,
} from '../data/scheduleData';
import { setScreenWakeLock } from '../utils/audioHaptics';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const HeaderBar: React.FC = () => {
  const {
    state,
    selectedDate,
    setSelectedDate,
    todaySchedule,
    setIsSettingsOpen,
    showToast,
  } = useApp();

  const [wakeLockOn, setWakeLockOn] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleToggleWakeLock = async () => {
    const next = !wakeLockOn;
    const active = await setScreenWakeLock(next);
    setWakeLockOn(active);
    if (next && active) {
      showToast('Ekran zawsze włączony (tryb siłowni S25 Ultra aktywny)', 'emerald');
    } else if (next && !active) {
      showToast('Twoja przeglądarka ogranicza blokadę wygaszania ekranu', 'orange');
    } else {
      showToast('Wyłączono blokadę wygaszania ekranu', 'emerald');
    }
  };

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      showToast('Zainstalowano REDUKCJA & RZEŹBA PRO na ekranie głównym!', 'emerald');
      setDeferredPrompt(null);
    }
  };

  const realToday = toLocalDateString();
  const isRealToday = selectedDate === realToday;
  const workMode = isWorkShift(todaySchedule.shiftCode);
  const hasApiKey = Boolean(state.profile.geminiApiKey.trim());

  return (
    <header className="top-header">
      <div className="top-header-inner">
        <div className="brand-lockup">
          <img
            src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
            alt="Logo Redukcja & Rzeźba PRO"
            className="brand-icon"
          />
          <div style={{ minWidth: 0 }}>
            <div className="brand-title">REDUKCJA &amp; RZEŹBA PRO</div>
            <div className="brand-subtitle">
              <span className="mono" style={{ color: '#ff9838', fontWeight: 700 }}>
                {state.profile.currentWeight.toFixed(1)} kg
              </span>
              <span>•</span>
              <span>Salon {state.profile.salonCode}</span>
              {todaySchedule.hasLive && (
                <>
                  <span>•</span>
                  <span style={{ color: '#c77dff', fontWeight: 700 }}>LIVE</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="header-actions">
          {deferredPrompt && (
            <button
              id="btn-install-pwa"
              type="button"
              className="btn btn-sm btn-emerald"
              onClick={handleInstallPwa}
              title="Zainstaluj aplikację PWA na S25 Ultra"
            >
              <Download size={15} />
              <span>Instaluj</span>
            </button>
          )}

          <button
            id="btn-wake-lock"
            type="button"
            className="btn-icon"
            onClick={handleToggleWakeLock}
            title="Nie wygaszaj ekranu podczas treningu"
            style={
              wakeLockOn
                ? {
                    borderColor: 'var(--accent-emerald)',
                    color: 'var(--accent-emerald)',
                    background: 'var(--accent-emerald-soft)',
                  }
                : undefined
            }
          >
            <Sun size={18} />
          </button>

          <button
            id="btn-open-settings"
            type="button"
            className="btn-icon"
            onClick={() => setIsSettingsOpen(true)}
            aria-label="Ustawienia, klucz Gemini API i Backup"
            style={{ position: 'relative' }}
          >
            <Settings size={19} />
            <span
              title={hasApiKey ? 'Klucz Gemini API skonfigurowany' : 'Skonfiguruj klucz Gemini API'}
              style={{
                position: 'absolute',
                top: 6,
                right: 6,
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: hasApiKey ? 'var(--accent-emerald)' : 'var(--accent-orange)',
              }}
            />
          </button>
        </div>
      </div>

      <div className="date-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <button
            id="btn-prev-day"
            type="button"
            className="btn-icon"
            style={{ width: 32, height: 32, minHeight: 32, borderRadius: 9 }}
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
            aria-label="Poprzedni dzień"
          >
            <ChevronLeft size={16} />
          </button>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            <Calendar size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            <span>{formatPolishDate(selectedDate)}</span>
            <input
              id="input-header-date"
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              style={{
                position: 'absolute',
                opacity: 0,
                width: 1,
                height: 1,
                pointerEvents: 'none',
              }}
            />
          </label>

          <button
            id="btn-next-day"
            type="button"
            className="btn-icon"
            style={{ width: 32, height: 32, minHeight: 32, borderRadius: 9 }}
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            aria-label="Następny dzień"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {!isRealToday && (
            <button
              id="btn-jump-today"
              type="button"
              className="badge badge-neutral"
              onClick={() => setSelectedDate(realToday)}
            >
              Wróć do Dziś
            </button>
          )}
          <span className={`badge ${workMode ? 'badge-orange' : 'badge-emerald'}`}>
            {getShiftBadgeText(todaySchedule)}
          </span>
        </div>
      </div>
    </header>
  );
};
