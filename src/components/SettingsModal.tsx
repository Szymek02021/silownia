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

  const KNOWN_MODELS = [
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash-lite',
    'gemini-4-neon',
    'gemini-4-carbon',
  ];
  const isCustomModel = !KNOWN_MODELS.includes(profile.geminiModel);

  const handleTestKey = async () => {
    setTestingKey(true);
    setTestFeedback(null);
    try {
      const msg = await testGeminiConnection(
        profile.geminiApiKey,
        profile.geminiModel,
        profile.geminiThinkingLevel || 'low',
        Boolean(profile.geminiAutoFallbackFree)
      );
      setTestFeedback({ ok: true, msg });
      showToast(`Połączono z ${profile.geminiModel}!`, 'emerald');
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
            <span>Ustawienia, Gemini 4 AI i Backup</span>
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
              Topowy Darmowy Silnik: Gemini 4 Hydrogen (0 zł w AI Studio)
            </h3>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
            Ustawiony jest <strong>najpotężniejszy darmowy model w Google AI Studio</strong>:{' '}
            <strong className="mono" style={{ color: '#34d399' }}>
              gemini-4-hydrogen
            </strong>{' '}
            (Generacja 4, bez podpinania karty!). Gdyby skończył się dzienny darmowy limit, kaskada
            automatycznie przełączy się na darmowe `gemini-3.8-flash` → `3.6-flash` → `3.5-flash-lite`.
          </p>

          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <input
                id="input-gemini-api-key"
                type={showKey ? 'text' : 'password'}
                className="input-glass mono"
                placeholder="Wklej darmowy klucz z Google AI Studio..."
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

          <div className="grid-2" style={{ marginBottom: 10 }}>
            <div>
              <label className="field-label" htmlFor="select-gemini-model">
                Model Gemini API
              </label>
              <select
                id="select-gemini-model"
                className="input-glass"
                value={isCustomModel ? '__custom__' : profile.geminiModel}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__custom__') {
                    updateProfile({ geminiModel: 'gemini-4-hydrogen' });
                  } else {
                    updateProfile({ geminiModel: val });
                  }
                }}
              >
                <option value="gemini-4-hydrogen">
                  gemini-4-hydrogen (TOP #1 DARMOWY • Gen 4!)
                </option>
                <option value="gemini-3.8-flash">
                  gemini-3.8-flash (TOP #2 DARMOWY • 3.8 Flash)
                </option>
                <option value="gemini-3.6-flash">
                  gemini-3.6-flash (DARMOWY • Wysoki limit)
                </option>
                <option value="gemini-3.5-flash-lite">
                  gemini-3.5-flash-lite (DARMOWY • Ultra-szybki)
                </option>
                <option value="gemini-4-neon">gemini-4-neon (Tylko płatny plan API)</option>
                <option value="gemini-4-carbon">gemini-4-carbon (Tylko płatny plan API)</option>
                <option value="__custom__">Własny kod modelu...</option>
              </select>
            </div>

            <div>
              <label className="field-label" htmlFor="select-thinking-level">
                Poziom myślenia (Thinking Gen 4)
              </label>
              <select
                id="select-thinking-level"
                className="input-glass"
                value={profile.geminiThinkingLevel || 'high'}
                onChange={(e) =>
                  updateProfile({
                    geminiThinkingLevel: e.target.value as 'low' | 'medium' | 'high' | 'xhigh',
                  })
                }
              >
                <option value="low">Low — Błyskawiczny</option>
                <option value="medium">Medium — Zbalansowany</option>
                <option value="high">High — Domyślny Gen 4 Hydrogen</option>
                <option value="xhigh">X-High — Maksymalna moc (4 Hydrogen)</option>
              </select>
            </div>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '9px 11px',
              borderRadius: 11,
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid var(--accent-emerald-border)',
              marginBottom: 10,
              cursor: 'pointer',
              fontSize: '0.77rem',
            }}
          >
            <span>
              <strong>Kaskada Darmowych Modeli (0 zł non-stop):</strong> gdy dzienny limit{' '}
              <code className="mono">4-hydrogen</code> się wyczerpie, przełącz automatycznie na{' '}
              <code className="mono">3.8-flash</code> → <code className="mono">3.6-flash</code>
            </span>
            <input
              type="checkbox"
              checked={profile.geminiAutoFallbackFree !== false}
              onChange={(e) => updateProfile({ geminiAutoFallbackFree: e.target.checked })}
              style={{ width: 19, height: 19, accentColor: '#10b981', flexShrink: 0 }}
            />
          </label>

          <div style={{ marginBottom: 8 }}>
            <label className="field-label">
              Aktywny kod modelu (możesz też wpisać dowolny nowy model ręcznie):
            </label>
            <input
              type="text"
              className="input-glass mono"
              style={{ minHeight: 38, fontSize: '0.82rem' }}
              value={profile.geminiModel}
              onChange={(e) => updateProfile({ geminiModel: e.target.value })}
              placeholder="np. gemini-4-hydrogen"
            />
          </div>

          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Darmowy klucz API (bez karty płatniczej) pobierzesz na stronie{' '}
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              style={{ color: '#c77dff', fontWeight: 700 }}
            >
              Google AI Studio (aistudio.google.com)
            </a>
            .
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
