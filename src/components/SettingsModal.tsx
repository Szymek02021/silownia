import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/appContextInstance';
import { testGeminiConnection } from '../utils/geminiService';

export const SettingsModal: React.FC = () => {
  const {
    state,
    isSettingsOpen,
    setIsSettingsOpen,
    updateProfile,
    effectiveCalorieTarget,
    effectiveStepsTarget,
    exportFullBackupJson,
    importFullBackupJson,
    resetAllData,
    showToast,
  } = useApp();

  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isSettingsOpen) return null;

  const { profile } = state;

  const handleTestKey = async () => {
    setTestingKey(true);
    setTestFeedback(null);
    try {
      const msg = await testGeminiConnection(profile.geminiApiKey, profile.geminiModel);
      setTestFeedback({ ok: true, msg });
      showToast('Klucz Gemini API działa prawidłowo!', 'emerald');
    } catch (err) {
      setTestFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'Błąd połączenia z Gemini API',
      });
    } finally {
      setTestingKey(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importFullBackupJson(file);
      setIsSettingsOpen(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Nie udało się zaimportować pliku JSON.',
        'red'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsSettingsOpen(false);
      }}
    >
      <div className="modal-sheet" role="dialog" aria-modal="true" aria-label="Ustawienia i Profil">
        <div className="section-header" style={{ marginBottom: 16 }}>
          <div className="section-title">
            <Sparkles size={19} style={{ color: 'var(--accent-violet)' }} />
            <span>Ustawienia, Gemini AI i Backup</span>
          </div>
          <button
            id="btn-close-settings"
            type="button"
            className="btn-icon"
            onClick={() => setIsSettingsOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        {/* 1. Gemini API Key */}
        <div className="glass-card glass-card-violet" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <KeyRound size={17} style={{ color: '#c77dff' }} />
            <h3 style={{ fontSize: '0.94rem', fontWeight: 700 }}>
              Klucz Gemini API (AI Vision, OCR BIA &amp; Przepisy)
            </h3>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
            Klucz jest zapisywany wyłącznie lokalnie w Twojej przeglądarce (`localStorage`) na S25 Ultra.
            Obsługuje skanowanie talerza, zrzuty BIA z Samsung Health oraz szybkie przepisy na resztę makro.
          </p>

          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <input
                id="input-gemini-api-key"
                type={showKey ? 'text' : 'password'}
                className="input-glass mono"
                placeholder="Wklej klucz AIzaSy..."
                value={profile.geminiApiKey}
                onChange={(e) => updateProfile({ geminiApiKey: e.target.value })}
                style={{ paddingRight: 42 }}
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-secondary)',
                }}
                aria-label="Pokaż lub ukryj klucz API"
              >
                {showKey ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            <button
              id="btn-test-gemini"
              type="button"
              className="btn btn-violet"
              onClick={handleTestKey}
              disabled={testingKey || !profile.geminiApiKey.trim()}
            >
              {testingKey ? <RefreshCw size={16} /> : <CheckCircle2 size={16} />}
              <span>Testuj</span>
            </button>
          </div>

          <div className="grid-2" style={{ alignItems: 'center' }}>
            <div>
              <label className="field-label" htmlFor="select-gemini-model">
                Model Gemini
              </label>
              <select
                id="select-gemini-model"
                className="input-glass"
                value={profile.geminiModel}
                onChange={(e) => updateProfile({ geminiModel: e.target.value })}
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash (Zalecany)</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash</option>
              </select>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', paddingTop: 16 }}>
              Darmowy klucz wygenerujesz w panelu{' '}
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                style={{ color: '#c77dff', fontWeight: 700 }}
              >
                Google AI Studio
              </a>
              .
            </div>
          </div>

          {testFeedback && (
            <div
              style={{
                marginTop: 10,
                padding: '9px 12px',
                borderRadius: 11,
                fontSize: '0.78rem',
                background: testFeedback.ok
                  ? 'var(--accent-emerald-soft)'
                  : 'var(--accent-red-soft)',
                border: `1px solid ${
                  testFeedback.ok ? 'var(--accent-emerald-border)' : 'var(--accent-red-border)'
                }`,
                color: testFeedback.ok ? '#34d399' : '#fca5a5',
              }}
            >
              {testFeedback.msg}
            </div>
          )}
        </div>

        {/* 2. User Profile & Dynamic Targets */}
        <div className="glass-card" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <User size={17} style={{ color: 'var(--accent-orange)' }} />
            <h3 style={{ fontSize: '0.94rem', fontWeight: 700 }}>
              Profil Startowy i Cele Redukcji
            </h3>
          </div>

          <div className="grid-3" style={{ marginBottom: 10 }}>
            <div>
              <label className="field-label">Waga start (kg)</label>
              <input
                type="number"
                step="0.1"
                inputMode="decimal"
                className="input-glass mono"
                value={profile.startWeight}
                onChange={(e) => updateProfile({ startWeight: Number(e.target.value) || 108 })}
              />
            </div>
            <div>
              <label className="field-label">Wzrost (cm)</label>
              <input
                type="number"
                inputMode="numeric"
                className="input-glass mono"
                value={profile.heightCm}
                onChange={(e) => updateProfile({ heightCm: Number(e.target.value) || 180 })}
              />
            </div>
            <div>
              <label className="field-label">Cel wagi (kg)</label>
              <input
                type="number"
                step="0.5"
                inputMode="decimal"
                className="input-glass mono"
                value={profile.targetWeight}
                onChange={(e) => updateProfile({ targetWeight: Number(e.target.value) || 92 })}
              />
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 10 }}>
            <div>
              <label className="field-label">BMR z Galaxy Watch Ultra (kcal)</label>
              <input
                type="number"
                inputMode="numeric"
                className="input-glass mono"
                value={profile.bmrKcal}
                onChange={(e) => updateProfile({ bmrKcal: Number(e.target.value) || 2180 })}
              />
            </div>
            <div>
              <label className="field-label">Ręczny cel kcal (domyślnie 2300)</label>
              <input
                type="number"
                step="50"
                inputMode="numeric"
                className="input-glass mono"
                value={profile.manualCalorieTarget}
                disabled={profile.useDynamicCalorieTarget}
                onChange={(e) =>
                  updateProfile({ manualCalorieTarget: Number(e.target.value) || 2300 })
                }
              />
            </div>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid var(--border-subtle)',
              marginBottom: 12,
              cursor: 'pointer',
              fontSize: '0.8rem',
            }}
          >
            <span>
              Dynamiczna korekta kcal z BMR zegarka i trybu dnia (teraz:{' '}
              <strong className="mono" style={{ color: '#ff9838' }}>
                {effectiveCalorieTarget} kcal
              </strong>
              )
            </span>
            <input
              type="checkbox"
              checked={profile.useDynamicCalorieTarget}
              onChange={(e) => updateProfile({ useDynamicCalorieTarget: e.target.checked })}
              style={{ width: 20, height: 20, accentColor: '#ff7900' }}
            />
          </label>

          <div className="grid-3" style={{ marginBottom: 10 }}>
            <div>
              <label className="field-label">Białko (g)</label>
              <input
                type="number"
                inputMode="numeric"
                className="input-glass mono"
                value={profile.proteinTargetG}
                onChange={(e) => updateProfile({ proteinTargetG: Number(e.target.value) || 190 })}
              />
            </div>
            <div>
              <label className="field-label">Woda (L)</label>
              <input
                type="number"
                step="0.5"
                inputMode="decimal"
                className="input-glass mono"
                value={profile.waterTargetLiters}
                onChange={(e) =>
                  updateProfile({ waterTargetLiters: Number(e.target.value) || 3.5 })
                }
              />
            </div>
            <div>
              <label className="field-label">Baza kroków (+2500)</label>
              <input
                type="number"
                step="500"
                inputMode="numeric"
                className="input-glass mono"
                value={profile.baseSteps}
                onChange={(e) => updateProfile({ baseSteps: Number(e.target.value) || 5000 })}
              />
            </div>
          </div>

          <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
            Dynamiczny cel kroków: baza <span className="mono">{profile.baseSteps}</span> +{' '}
            <span className="mono">{profile.stepsBonus}</span> ={' '}
            <strong className="mono" style={{ color: '#34d399' }}>
              {effectiveStepsTarget} kroków/dzień
            </strong>
          </div>
        </div>

        {/* 3. JSON Backup Export / Import */}
        <div className="glass-card" style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: '0.94rem', fontWeight: 700, marginBottom: 6 }}>
            Kopia zapasowa danych (LocalStorage + zdjęcia IndexedDB)
          </h3>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
            Pobierz pełny plik JSON na telefon przed czyszczeniem przeglądarki lub przenosinami na nowe urządzenie.
          </p>

          <div className="grid-2">
            <button
              id="btn-export-backup-json"
              type="button"
              className="btn btn-emerald"
              onClick={exportFullBackupJson}
            >
              <Download size={16} />
              <span>Eksportuj dane (JSON)</span>
            </button>

            <button
              id="btn-import-backup-json"
              type="button"
              className="btn btn-ghost"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={16} />
              <span>Importuj kopię (JSON)</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              style={{ display: 'none' }}
            />
          </div>
        </div>

        {/* 4. Danger Zone */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 14,
            border: '1px solid rgba(239,68,68,0.25)',
            background: 'rgba(239,68,68,0.06)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem' }}>
            <ShieldAlert size={16} style={{ color: '#f87171', flexShrink: 0 }} />
            <span>Reset do wartości fabrycznych (108 kg, Grudzień 2026)</span>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              style={{ color: '#f87171' }}
              onClick={() => setConfirmReset(true)}
            >
              Resetuj
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-sm btn-red"
              onClick={async () => {
                await resetAllData();
                setConfirmReset(false);
                setIsSettingsOpen(false);
              }}
            >
              Potwierdź!
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
