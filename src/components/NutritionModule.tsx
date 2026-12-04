import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  ChefHat,
  Droplets,
  LifeBuoy,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { useApp } from '../context/appContextInstance';
import { isWorkShift } from '../data/scheduleData';
import {
  MEAL_SLOTS_BY_MODE,
  RESCUE_11_5_SETS,
} from '../data/nutritionPresets';
import type { MealPlanMode } from '../types/app';
import { compressImageFile } from '../utils/indexedDbPhotos';
import {
  GeminiMissingKeyError,
  analyzePlatePhoto,
  generateRemainingMacroRecipes,
  type PlateVisionResult,
  type QuickAiRecipe,
} from '../utils/geminiService';
import { triggerHaptic } from '../utils/audioHaptics';

interface ScannedProduct {
  barcode: string;
  name: string;
  brand?: string;
  kcal100: number;
  protein100: number;
  carbs100: number;
  fat100: number;
}

export const NutritionModule: React.FC = () => {
  const {
    state,
    selectedDate,
    todaySchedule,
    todayMetrics,
    todayMeals,
    effectiveCalorieTarget,
    setMealModeForDate,
    setWaterBottles,
    addMealEntry,
    deleteMealEntry,
    addCustomFood,
    setIsSettingsOpen,
    showToast,
  } = useApp();

  const defaultMode: MealPlanMode = isWorkShift(todaySchedule.shiftCode)
    ? 'WORK_11_5'
    : 'FREE_TRAINING';
  const activeMode: MealPlanMode = todayMetrics.mealModeOverride || defaultMode;
  const slots = MEAL_SLOTS_BY_MODE[activeMode];

  const [selectedSlotPref, setTargetSlotId] = useState<string>(slots[0].id);
  const targetSlotId = slots.some((s) => s.id === selectedSlotPref)
    ? selectedSlotPref
    : slots[0].id;

  const currentSlotLabel =
    slots.find((s) => s.id === targetSlotId)?.title || slots[0].title;

  const totals = useMemo(() => {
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

  const remKcal = Math.max(0, effectiveCalorieTarget - Math.round(totals.kcal));
  const remProtein = Math.max(0, state.profile.proteinTargetG - Math.round(totals.protein));
  const remCarbs = Math.max(0, state.profile.carbsTargetG - Math.round(totals.carbs));
  const remFat = Math.max(0, state.profile.fatTargetG - Math.round(totals.fat));

  // ===== Active Modal States =====
  const [rescueOpen, setRescueOpen] = useState(false);
  const [barcodeModalOpen, setBarcodeModalOpen] = useState(false);
  const [visionModalOpen, setVisionModalOpen] = useState(false);
  const [aiRecipesModalOpen, setAiRecipesModalOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);

  // ===== 1. BARCODE SCANNER (html5-qrcode + Open Food Facts) =====
  const scannerInstanceRef = useRef<Html5Qrcode | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [scannedProduct, setScannedProduct] = useState<ScannedProduct | null>(null);
  const [scannedGrams, setScannedGrams] = useState(150);
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);

  const stopCameraScanner = async () => {
    const inst = scannerInstanceRef.current;
    if (inst) {
      scannerInstanceRef.current = null;
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
        inst.clear();
      } catch {
        // Ignore stop race
      }
    }
  };

  const lookupBarcode = async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setBarcodeLoading(true);
    setNotFoundBarcode(null);
    setScannedProduct(null);

    // Check locally saved foods first
    const localHit = state.customFoods.find((cf) => cf.barcode === clean);
    if (localHit) {
      setScannedProduct({
        barcode: clean,
        name: localHit.name,
        kcal100: localHit.kcalPer100g,
        protein100: localHit.proteinPer100g,
        carbs100: localHit.carbsPer100g,
        fat100: localHit.fatPer100g,
      });
      setScannedGrams(localHit.defaultGrams || 100);
      setBarcodeLoading(false);
      return;
    }

    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`
      );
      const data = await res.json();
      if (data?.status === 1 && data?.product) {
        const p = data.product;
        const n = p.nutriments || {};
        const kcal100 = Math.round(
          Number(n['energy-kcal_100g'] ?? (n.energy_100g ? Number(n.energy_100g) / 4.184 : 0)) || 0
        );
        setScannedProduct({
          barcode: clean,
          name: p.product_name_pl || p.product_name || `Produkt EAN ${clean}`,
          brand: p.brands || undefined,
          kcal100,
          protein100: Math.round((Number(n.proteins_100g) || 0) * 10) / 10,
          carbs100: Math.round((Number(n.carbohydrates_100g) || 0) * 10) / 10,
          fat100: Math.round((Number(n.fat_100g) || 0) * 10) / 10,
        });
        setScannedGrams(100);
        triggerHaptic(80);
      } else {
        setNotFoundBarcode(clean);
      }
    } catch {
      setNotFoundBarcode(clean);
    } finally {
      setBarcodeLoading(false);
    }
  };

  useEffect(() => {
    if (!barcodeModalOpen) {
      stopCameraScanner();
      return;
    }
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      const el = document.getElementById('ean-camera-region');
      if (!el) return;
      try {
        const html5Qr = new Html5Qrcode('ean-camera-region');
        scannerInstanceRef.current = html5Qr;
        await html5Qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 135 } },
          (decodedText) => {
            stopCameraScanner();
            setBarcodeInput(decodedText);
            lookupBarcode(decodedText);
          },
          () => undefined
        );
      } catch {
        if (!cancelled) {
          setCameraError(
            'Brak dostępu do kamery lub tryb bez kamery — wpisz kod EAN ręcznie poniżej (np. 5900512321011).'
          );
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      stopCameraScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barcodeModalOpen]);

  // ===== 2. AI VISION PLATE SCANNER =====
  const [platePreview, setPlatePreview] = useState<string | null>(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionResult, setVisionResult] = useState<PlateVisionResult | null>(null);
  const [visionScale, setVisionScale] = useState(1);
  const [visionError, setVisionError] = useState<{ missingKey?: boolean; message: string } | null>(
    null
  );
  const plateFileRef = useRef<HTMLInputElement | null>(null);

  const handlePlatePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVisionModalOpen(true);
    setVisionLoading(true);
    setVisionError(null);
    setVisionResult(null);
    setVisionScale(1);

    try {
      const compressed = await compressImageFile(file, 1024, 0.8);
      setPlatePreview(compressed.dataUrl);
      const result = await analyzePlatePhoto(
        state.profile.geminiApiKey,
        state.profile.geminiModel,
        compressed.base64Raw,
        compressed.mimeType,
        state.profile.geminiThinkingLevel || 'high',
        state.profile.geminiAutoFallbackFree !== false
      );
      setVisionResult(result);
      triggerHaptic(80);
    } catch (err) {
      if (err instanceof GeminiMissingKeyError) {
        setVisionError({ missingKey: true, message: err.message });
      } else {
        setVisionError({
          message: err instanceof Error ? err.message : 'Błąd analizy zdjęcia posiłku.',
        });
      }
    } finally {
      setVisionLoading(false);
      e.target.value = '';
    }
  };

  // ===== 3. AI REMAINING MACROS RECIPES =====
  const [aiRecipesLoading, setAiRecipesLoading] = useState(false);
  const [aiRecipes, setAiRecipes] = useState<QuickAiRecipe[]>([]);
  const [aiRecipesError, setAiRecipesError] = useState<{
    missingKey?: boolean;
    message: string;
  } | null>(null);

  const handleOpenAiRecipes = async () => {
    setAiRecipesModalOpen(true);
    setAiRecipesLoading(true);
    setAiRecipesError(null);
    try {
      const res = await generateRemainingMacroRecipes(
        state.profile.geminiApiKey,
        state.profile.geminiModel,
        remKcal,
        remProtein,
        remCarbs,
        remFat,
        activeMode === 'WORK_11_5',
        state.profile.geminiThinkingLevel || 'medium',
        state.profile.geminiAutoFallbackFree !== false
      );
      setAiRecipes(res.recipes || []);
    } catch (err) {
      if (err instanceof GeminiMissingKeyError) {
        setAiRecipesError({ missingKey: true, message: err.message });
      } else {
        setAiRecipesError({
          message: err instanceof Error ? err.message : 'Błąd generowania przepisów AI.',
        });
      }
    } finally {
      setAiRecipesLoading(false);
    }
  };

  // ===== 4. MANUAL / NOT-FOUND PRODUCT CREATOR =====
  const [manualName, setManualName] = useState('');
  const [manualGrams, setManualGrams] = useState(200);
  const [manualKcal, setManualKcal] = useState(350);
  const [manualProt, setManualProt] = useState(35);
  const [manualCarbs, setManualCarbs] = useState(30);
  const [manualFat, setManualFat] = useState(10);
  const [saveToCustomFoods, setSaveToCustomFoods] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');

  const handleSaveManualEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName.trim()) return;
    addMealEntry({
      date: selectedDate,
      slotId: targetSlotId,
      slotLabel: currentSlotLabel,
      name: manualName.trim(),
      grams: manualGrams,
      kcal: Math.round(manualKcal),
      protein: Math.round(manualProt * 10) / 10,
      carbs: Math.round(manualCarbs * 10) / 10,
      fat: Math.round(manualFat * 10) / 10,
      source: 'manual',
    });

    if (saveToCustomFoods && manualGrams > 0) {
      const factor = 100 / manualGrams;
      addCustomFood({
        barcode: manualBarcode || undefined,
        name: manualName.trim(),
        kcalPer100g: Math.round(manualKcal * factor),
        proteinPer100g: Math.round(manualProt * factor * 10) / 10,
        carbsPer100g: Math.round(manualCarbs * factor * 10) / 10,
        fatPer100g: Math.round(manualFat * factor * 10) / 10,
        defaultGrams: manualGrams,
      });
    }

    setManualModalOpen(false);
    setManualName('');
    setManualBarcode('');
    showToast('Dodano posiłek do dziennika!', 'emerald');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 1. DAY PLAN SWITCHER: 11.5h SHIFT vs FREE/TRAINING */}
      <div className="segmented-tabs">
        <button
          id="btn-mealmode-work"
          type="button"
          className={`seg-tab ${activeMode === 'WORK_11_5' ? 'active-orange' : ''}`}
          onClick={() => setMealModeForDate(selectedDate, 'WORK_11_5')}
        >
          <span>Dzień w pracy 11,5h</span>
        </button>
        <button
          id="btn-mealmode-free"
          type="button"
          className={`seg-tab ${activeMode === 'FREE_TRAINING' ? 'active-emerald' : ''}`}
          onClick={() => setMealModeForDate(selectedDate, 'FREE_TRAINING')}
        >
          <span>Dzień wolny / treningowy</span>
        </button>
      </div>

      {/* 2. MACRO SUMMARY BAR */}
      <section className="glass-card">
        <div className="section-header">
          <h1 className="page-h1" style={{ fontSize: '1.12rem' }}>
            Micha PRO &amp; Bilans Makro
          </h1>
          <span className="badge badge-emerald mono">
            Zostało: {remKcal} kcal • {remProtein}g B
          </span>
        </div>

        <div className="grid-4" style={{ marginBottom: 14 }}>
          {[
            {
              label: 'Kalorie',
              val: Math.round(totals.kcal),
              max: effectiveCalorieTarget,
              unit: 'kcal',
              color: '#ff7900',
            },
            {
              label: 'Białko',
              val: Math.round(totals.protein),
              max: state.profile.proteinTargetG,
              unit: 'g',
              color: '#10b981',
            },
            {
              label: 'Węgle',
              val: Math.round(totals.carbs),
              max: state.profile.carbsTargetG,
              unit: 'g',
              color: '#38bdf8',
            },
            {
              label: 'Tłuszcze',
              val: Math.round(totals.fat),
              max: state.profile.fatTargetG,
              unit: 'g',
              color: '#c77dff',
            },
          ].map((item) => {
            const pct = Math.min(100, Math.round((item.val / Math.max(1, item.max)) * 100));
            return (
              <div
                key={item.label}
                style={{
                  padding: '10px',
                  borderRadius: 14,
                  background: 'rgba(12,12,16,0.72)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  {item.label}
                </div>
                <div className="mono" style={{ fontSize: '0.96rem', fontWeight: 800, margin: '2px 0 6px' }}>
                  {item.val}{' '}
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                    / {item.max}
                    {item.unit}
                  </span>
                </div>
                <div className="progress-track" style={{ height: 5 }}>
                  <div
                    className="progress-fill"
                    style={{ width: `${pct}%`, background: item.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Target Slot Selector for Quick Actions */}
        <div style={{ marginBottom: 12 }}>
          <label className="field-label">Dodawaj skanowane / ratunkowe posiłki do pory:</label>
          <select
            id="select-target-mealslot"
            className="input-glass"
            value={targetSlotId}
            onChange={(e) => setTargetSlotId(e.target.value)}
          >
            {slots.map((s) => (
              <option key={s.id} value={s.id}>
                {s.time} — {s.title}
              </option>
            ))}
          </select>
        </div>

        {/* 4 PRO ACTION BUTTONS */}
        <div className="grid-2">
          <button
            id="btn-scan-barcode"
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setScannedProduct(null);
              setNotFoundBarcode(null);
              setCameraError(null);
              setBarcodeModalOpen(true);
            }}
          >
            <QrCode size={18} style={{ color: '#38bdf8' }} />
            <span>Skaner EAN (Aparat)</span>
          </button>

          <button
            id="btn-scan-plate-ai"
            type="button"
            className="btn btn-violet"
            onClick={() => plateFileRef.current?.click()}
          >
            <Camera size={18} />
            <span>Zdjęcie Posiłku AI</span>
          </button>
          <input
            ref={plateFileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePlatePhotoSelected}
            style={{ display: 'none' }}
          />

          <button
            id="btn-rescue-11-5"
            type="button"
            className="btn btn-orange"
            onClick={() => setRescueOpen(true)}
          >
            <LifeBuoy size={18} />
            <span>Ratunek na 11,5h</span>
          </button>

          <button
            id="btn-ai-remaining-macros"
            type="button"
            className="btn btn-emerald"
            onClick={handleOpenAiRecipes}
          >
            <ChefHat size={18} />
            <span>Co zjeść za resztę?</span>
          </button>
        </div>
      </section>

      {/* 3. WATER TRACKER: 7 CLICKABLE BOTTLES x 0.5L */}
      <section className="glass-card" aria-label="Tracker nawodnienia 3.5L">
        <div className="section-header">
          <div className="section-title">
            <Droplets size={18} style={{ color: '#38bdf8' }} />
            <span>Nawodnienie (7 × 0,5 L)</span>
          </div>
          <span className="badge badge-neutral mono" style={{ color: '#38bdf8' }}>
            {(todayMetrics.waterBottles * 0.5).toFixed(1)} / {state.profile.waterTargetLiters.toFixed(1)} L
          </span>
        </div>

        <div className="water-bottles-grid">
          {Array.from({ length: 7 }).map((_, idx) => {
            const bottleNum = idx + 1;
            const filled = todayMetrics.waterBottles >= bottleNum;
            return (
              <button
                key={bottleNum}
                id={`btn-water-bottle-${bottleNum}`}
                type="button"
                className={`water-bottle-btn ${filled ? 'filled' : ''}`}
                onClick={() => {
                  triggerHaptic(35);
                  const nextCount =
                    todayMetrics.waterBottles === bottleNum ? bottleNum - 1 : bottleNum;
                  setWaterBottles(selectedDate, nextCount);
                }}
                aria-label={`Butelka wody ${bottleNum} (0.5 L)`}
              >
                <Droplets size={20} />
                <span className="mono" style={{ fontSize: '0.68rem', fontWeight: 700 }}>
                  {(bottleNum * 0.5).toFixed(1)}L
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. MEAL SLOTS TIMELINE + SAVED STAPLES */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {slots.map((slot) => {
          const items = todayMeals.filter((m) => m.slotId === slot.id);
          const slotKcal = items.reduce((s, m) => s + m.kcal, 0);
          const slotProt = items.reduce((s, m) => s + m.protein, 0);

          return (
            <section key={slot.id} className="glass-card">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="badge badge-orange mono">{slot.time}</span>
                    <h3 style={{ fontSize: '0.94rem', fontWeight: 800 }}>{slot.title}</h3>
                  </div>
                  <p style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                    {slot.hint}
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    setTargetSlotId(slot.id);
                    setManualModalOpen(true);
                  }}
                >
                  <Plus size={14} />
                  <span>Wpisz</span>
                </button>
              </div>

              {items.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  {items.map((m) => (
                    <div key={m.id} className="kpi-row" style={{ padding: '9px 11px' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.83rem', fontWeight: 700 }}>
                          {m.name}{' '}
                          <span className="mono" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                            ({m.grams}g)
                          </span>
                        </div>
                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                          {m.kcal} kcal • <strong style={{ color: '#34d399' }}>{m.protein}g B</strong> •{' '}
                          {m.carbs}g W • {m.fat}g T
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteMealEntry(m.id)}
                        style={{ color: '#f87171', padding: 4 }}
                        aria-label="Usuń posiłek"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  <div
                    className="mono"
                    style={{
                      textAlign: 'right',
                      fontSize: '0.74rem',
                      color: 'var(--text-secondary)',
                      marginTop: 2,
                    }}
                  >
                    Razem w porze: <strong>{Math.round(slotKcal)} kcal</strong> |{' '}
                    <strong style={{ color: '#34d399' }}>{Math.round(slotProt)}g B</strong>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Brak wpisanych produktów w tej porze.
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Quick Staples Bar */}
      <section className="glass-card">
        <div className="section-header">
          <div className="section-title">
            <Utensils size={17} style={{ color: 'var(--accent-emerald)' }} />
            <span>Twoje Szybkie Produkty (1 klik → {currentSlotLabel})</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {state.customFoods.map((cf) => {
            const g = cf.defaultGrams;
            const kcal = Math.round((cf.kcalPer100g * g) / 100);
            const prot = Math.round(((cf.proteinPer100g * g) / 100) * 10) / 10;
            return (
              <button
                key={cf.id}
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  addMealEntry({
                    date: selectedDate,
                    slotId: targetSlotId,
                    slotLabel: currentSlotLabel,
                    name: cf.name,
                    grams: g,
                    kcal,
                    protein: prot,
                    carbs: Math.round(((cf.carbsPer100g * g) / 100) * 10) / 10,
                    fat: Math.round(((cf.fatPer100g * g) / 100) * 10) / 10,
                    source: 'manual',
                  });
                  showToast(`Dodano: ${cf.name} (+${prot}g B)`, 'emerald');
                }}
              >
                <Plus size={13} />
                <span>
                  {cf.name} ({g}g • {prot}g B)
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== MODAL 1: RATUNEK NA ZMIANIE 11,5H ==================== */}
      {rescueOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setRescueOpen(false)}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true">
            <div className="section-header">
              <div className="section-title">
                <LifeBuoy size={20} style={{ color: 'var(--accent-orange)' }} />
                <span>Ratunek na zmianie 11,5h (Żabka / Biedronka / Galeria)</span>
              </div>
              <button type="button" className="btn-icon" onClick={() => setRescueOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
              Nie zdążyłeś zrobić pudełka do salonu? Wybierz gotowy wysokobiałkowy zestaw ze sklepu obok
              — 1 kliknięcie wrzuca całość do <strong>{currentSlotLabel}</strong>.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {RESCUE_11_5_SETS.map((set) => (
                <div key={set.id} className="glass-card" style={{ padding: 13 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 4,
                    }}
                  >
                    <span className="badge badge-orange">{set.storeBadge}</span>
                    <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 800 }}>
                      {set.kcal} kcal • <span style={{ color: '#34d399' }}>{set.protein}g B</span>
                    </span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.92rem', marginBottom: 3 }}>
                    {set.name}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
                    {set.items}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-orange btn-block"
                    onClick={() => {
                      addMealEntry({
                        date: selectedDate,
                        slotId: targetSlotId,
                        slotLabel: currentSlotLabel,
                        name: `[Ratunek] ${set.name}`,
                        grams: set.grams,
                        kcal: set.kcal,
                        protein: set.protein,
                        carbs: set.carbs,
                        fat: set.fat,
                        source: 'rescue_11_5',
                      });
                      setRescueOpen(false);
                      showToast(`Dodano zestaw ratunkowy (+${set.protein}g białka)!`, 'emerald');
                    }}
                  >
                    <Plus size={15} />
                    <span>Dodaj jednym kliknięciem ({set.protein}g białka)</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: SKANER KODÓW KRESKOWYCH EAN ==================== */}
      {barcodeModalOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setBarcodeModalOpen(false)}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true">
            <div className="section-header">
              <div className="section-title">
                <QrCode size={19} style={{ color: '#38bdf8' }} />
                <span>Skaner Kodów EAN (Open Food Facts)</span>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setBarcodeModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            {!scannedProduct && (
              <div
                id="ean-camera-region"
                style={{
                  width: '100%',
                  minHeight: 200,
                  borderRadius: 16,
                  overflow: 'hidden',
                  background: '#070709',
                  border: '1px solid var(--border-subtle)',
                  marginBottom: 12,
                }}
              />
            )}

            {cameraError && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 11,
                  background: 'rgba(255,121,0,0.12)',
                  border: '1px solid var(--accent-orange-border)',
                  fontSize: '0.76rem',
                  marginBottom: 10,
                }}
              >
                {cameraError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                lookupBarcode(barcodeInput);
              }}
              style={{ display: 'flex', gap: 8, marginBottom: 12 }}
            >
              <input
                type="text"
                inputMode="numeric"
                className="input-glass mono"
                placeholder="Wpisz lub zeskanuj kod EAN (np. 5900512321011)"
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
              />
              <button type="submit" className="btn btn-ghost" disabled={barcodeLoading}>
                <Search size={16} />
                <span>{barcodeLoading ? '...' : 'Szukaj'}</span>
              </button>
            </form>

            {scannedProduct && (
              <div className="glass-card glass-card-emerald">
                <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{scannedProduct.name}</div>
                {scannedProduct.brand && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    {scannedProduct.brand} • EAN {scannedProduct.barcode}
                  </div>
                )}
                <div className="mono" style={{ fontSize: '0.78rem', margin: '8px 0 12px' }}>
                  Na 100g: {scannedProduct.kcal100} kcal | {scannedProduct.protein100}g B |{' '}
                  {scannedProduct.carbs100}g W | {scannedProduct.fat100}g T
                </div>

                <label className="field-label">Wpisz zjedzoną gramaturę (g):</label>
                <input
                  type="number"
                  inputMode="numeric"
                  className="input-glass mono"
                  value={scannedGrams}
                  onChange={(e) => setScannedGrams(Math.max(1, Number(e.target.value) || 100))}
                  style={{ marginBottom: 8 }}
                />

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                  {[50, 100, 150, 200, 250, 330].map((g) => (
                    <button
                      key={g}
                      type="button"
                      className="badge badge-neutral mono"
                      onClick={() => setScannedGrams(g)}
                    >
                      {g}g
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn btn-emerald btn-block"
                  onClick={() => {
                    const mult = scannedGrams / 100;
                    addMealEntry({
                      date: selectedDate,
                      slotId: targetSlotId,
                      slotLabel: currentSlotLabel,
                      name: scannedProduct.name,
                      grams: scannedGrams,
                      kcal: Math.round(scannedProduct.kcal100 * mult),
                      protein: Math.round(scannedProduct.protein100 * mult * 10) / 10,
                      carbs: Math.round(scannedProduct.carbs100 * mult * 10) / 10,
                      fat: Math.round(scannedProduct.fat100 * mult * 10) / 10,
                      source: 'barcode',
                    });
                    setBarcodeModalOpen(false);
                    showToast(`Dodano ${scannedProduct.name} (${scannedGrams}g)!`, 'emerald');
                  }}
                >
                  <Plus size={16} />
                  <span>
                    Dodaj do dziennika ({Math.round((scannedProduct.kcal100 * scannedGrams) / 100)} kcal
                    • {Math.round(((scannedProduct.protein100 * scannedGrams) / 100) * 10) / 10}g B)
                  </span>
                </button>
              </div>
            )}

            {notFoundBarcode && (
              <div className="glass-card glass-card-orange">
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                  <AlertCircle size={18} style={{ color: '#ff9838', flexShrink: 0 }} />
                  <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                    Nie znaleziono kodu {notFoundBarcode} w Open Food Facts
                  </div>
                </div>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
                  Dodaj produkt ręcznie jednym kliknięciem — aplikacja zapamięta ten kod EAN na kolejne
                  skanowania!
                </p>
                <button
                  type="button"
                  className="btn btn-sm btn-orange btn-block"
                  onClick={() => {
                    setBarcodeModalOpen(false);
                    setManualBarcode(notFoundBarcode);
                    setSaveToCustomFoods(true);
                    setManualModalOpen(true);
                  }}
                >
                  Dodaj ten produkt ręcznie i zapisz kod EAN →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: AI VISION ZDJĘCIE TALERZA ==================== */}
      {visionModalOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setVisionModalOpen(false)}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true">
            <div className="section-header">
              <div className="section-title">
                <Sparkles size={19} style={{ color: '#c77dff' }} />
                <span>AI Skaner Talerza ({state.profile.geminiModel})</span>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setVisionModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            {platePreview && (
              <img
                src={platePreview}
                alt="Zdjęcie posiłku"
                style={{
                  width: '100%',
                  maxHeight: 220,
                  objectFit: 'cover',
                  borderRadius: 16,
                  marginBottom: 12,
                  border: '1px solid var(--border-subtle)',
                }}
              />
            )}

            {visionLoading && (
              <div style={{ textAlign: 'center', padding: '24px 10px', fontSize: '0.88rem' }}>
                Gemini Vision rozpoznaje składniki na talerzu i waży makroskładniki...
              </div>
            )}

            {visionError && (
              <div className="glass-card glass-card-red">
                <p style={{ fontSize: '0.82rem', marginBottom: 10 }}>{visionError.message}</p>
                {visionError.missingKey && (
                  <button
                    type="button"
                    className="btn btn-sm btn-violet btn-block"
                    onClick={() => {
                      setVisionModalOpen(false);
                      setIsSettingsOpen(true);
                    }}
                  >
                    Otwórz Ustawienia i wklej klucz Gemini API →
                  </button>
                )}
              </div>
            )}

            {visionResult && (
              <div className="glass-card glass-card-violet">
                <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 4 }}>
                  {visionResult.mealName}
                </h3>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
                  {visionResult.confidenceNote}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 12 }}>
                  {visionResult.ingredients.map((ing, i) => (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.76rem',
                        padding: '5px 8px',
                        borderRadius: 8,
                        background: 'rgba(9,9,11,0.55)',
                      }}
                    >
                      <span>
                        {ing.name} ({Math.round(ing.grams * visionScale)}g)
                      </span>
                      <span className="mono">
                        {Math.round(ing.kcal * visionScale)} kcal •{' '}
                        {Math.round(ing.protein * visionScale)}g B
                      </span>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                  {[0.75, 1, 1.25].map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      className={`btn btn-sm ${visionScale === sc ? 'btn-violet' : 'btn-ghost'} mono`}
                      style={{ flex: 1 }}
                      onClick={() => setVisionScale(sc)}
                    >
                      Porcja {sc * 100}%
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn btn-emerald btn-block"
                  onClick={() => {
                    addMealEntry({
                      date: selectedDate,
                      slotId: targetSlotId,
                      slotLabel: currentSlotLabel,
                      name: `[AI Vision] ${visionResult.mealName}`,
                      grams: Math.round(visionResult.totalGrams * visionScale),
                      kcal: Math.round(visionResult.totalKcal * visionScale),
                      protein: Math.round(visionResult.totalProtein * visionScale * 10) / 10,
                      carbs: Math.round(visionResult.totalCarbs * visionScale * 10) / 10,
                      fat: Math.round(visionResult.totalFat * visionScale * 10) / 10,
                      source: 'ai_vision',
                    });
                    setVisionModalOpen(false);
                    showToast('Dodano posiłek ze skanera AI Vision!', 'emerald');
                  }}
                >
                  <Plus size={16} />
                  <span>
                    Dodaj ({Math.round(visionResult.totalKcal * visionScale)} kcal •{' '}
                    {Math.round(visionResult.totalProtein * visionScale)}g białka)
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL 4: CO ZJEŚĆ ZA RESZTĘ MAKRO (AI) ==================== */}
      {aiRecipesModalOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setAiRecipesModalOpen(false)}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true">
            <div className="section-header">
              <div className="section-title">
                <ChefHat size={20} style={{ color: 'var(--accent-emerald)' }} />
                <span>Co zjeść za resztę makro? (3 opcje w 5 min)</span>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setAiRecipesModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="badge badge-emerald mono" style={{ marginBottom: 12 }}>
              Cel domknięcia: {remKcal} kcal • {remProtein}g białka
            </div>

            {aiRecipesLoading && (
              <div style={{ padding: '24px 10px', textAlign: 'center', fontSize: '0.86rem' }}>
                Gemini układa 3 szybkie przepisy (5 minut) dokładnie pod Twoje pozostałe liczby...
              </div>
            )}

            {aiRecipesError && (
              <div className="glass-card glass-card-red">
                <p style={{ fontSize: '0.82rem', marginBottom: 10 }}>{aiRecipesError.message}</p>
                {aiRecipesError.missingKey && (
                  <button
                    type="button"
                    className="btn btn-sm btn-violet btn-block"
                    onClick={() => {
                      setAiRecipesModalOpen(false);
                      setIsSettingsOpen(true);
                    }}
                  >
                    Skonfiguruj klucz Gemini API w Ustawieniach →
                  </button>
                )}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {aiRecipes.map((rcp, idx) => (
                <div key={idx} className="glass-card">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 4,
                    }}
                  >
                    <span className="badge badge-violet">{rcp.prepMinutes} min</span>
                    <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 800 }}>
                      {rcp.kcal} kcal • <span style={{ color: '#34d399' }}>{rcp.protein}g B</span>
                    </span>
                  </div>
                  <h4 style={{ fontSize: '0.94rem', fontWeight: 800, marginBottom: 4 }}>
                    {rcp.title}
                  </h4>
                  <div style={{ fontSize: '0.76rem', color: '#e2e8f0', marginBottom: 4 }}>
                    <strong>Składniki:</strong> {rcp.ingredientsSummary}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
                    {rcp.stepsShort}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-emerald btn-block"
                    onClick={() => {
                      addMealEntry({
                        date: selectedDate,
                        slotId: targetSlotId,
                        slotLabel: currentSlotLabel,
                        name: `[AI Przepis] ${rcp.title}`,
                        grams: rcp.grams || 350,
                        kcal: rcp.kcal,
                        protein: rcp.protein,
                        carbs: rcp.carbs,
                        fat: rcp.fat,
                        source: 'ai_recipe',
                      });
                      setAiRecipesModalOpen(false);
                      showToast(`Dodano przepis: ${rcp.title}!`, 'emerald');
                    }}
                  >
                    <Plus size={14} />
                    <span>Wybieram i dodaję do dziennika</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 5: RĘCZNE DODAWANIE PRODUKTU ==================== */}
      {manualModalOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setManualModalOpen(false)}
        >
          <form onSubmit={handleSaveManualEntry} className="modal-sheet">
            <div className="section-header">
              <div className="section-title">
                <Plus size={19} style={{ color: 'var(--accent-emerald)' }} />
                <span>Dodaj posiłek ręcznie ({currentSlotLabel})</span>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setManualModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ marginBottom: 10 }}>
              <label className="field-label">Nazwa posiłku / produktu</label>
              <input
                type="text"
                required
                className="input-glass"
                placeholder="Np. Omlet z 4 jaj ze skyrem"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
              />
            </div>

            <div className="grid-2" style={{ marginBottom: 10 }}>
              <div>
                <label className="field-label">Gramatura całej porcji (g)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  className="input-glass mono"
                  value={manualGrams}
                  onChange={(e) => setManualGrams(Number(e.target.value) || 100)}
                />
              </div>
              <div>
                <label className="field-label">Kalorie w porcji (kcal)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  className="input-glass mono"
                  value={manualKcal}
                  onChange={(e) => setManualKcal(Number(e.target.value) || 0)}
                />
              </div>
            </div>

            <div className="grid-3" style={{ marginBottom: 12 }}>
              <div>
                <label className="field-label">Białko (g)</label>
                <input
                  type="number"
                  step="0.5"
                  inputMode="decimal"
                  className="input-glass mono"
                  value={manualProt}
                  onChange={(e) => setManualProt(Number(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="field-label">Węgle (g)</label>
                <input
                  type="number"
                  step="0.5"
                  inputMode="decimal"
                  className="input-glass mono"
                  value={manualCarbs}
                  onChange={(e) => setManualCarbs(Number(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="field-label">Tłuszcz (g)</label>
                <input
                  type="number"
                  step="0.5"
                  inputMode="decimal"
                  className="input-glass mono"
                  value={manualFat}
                  onChange={(e) => setManualFat(Number(e.target.value) || 0)}
                />
              </div>
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.8rem',
                marginBottom: 14,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={saveToCustomFoods}
                onChange={(e) => setSaveToCustomFoods(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: '#10b981' }}
              />
              <span>
                Zapisz na liście Twoich Szybkich Produktów{' '}
                {manualBarcode ? `(kod EAN: ${manualBarcode})` : ''}
              </span>
            </label>

            <button type="submit" className="btn btn-emerald btn-block">
              Zapisz w dzienniku
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
