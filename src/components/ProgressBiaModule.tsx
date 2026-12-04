import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Check,
  Copy,
  FileSpreadsheet,
  Link2,
  MoveHorizontal,
  Plus,
  Smartphone,
  Sparkles,
  Trash2,
  Watch,
} from 'lucide-react';
import Chart from 'chart.js/auto';
import { useApp } from '../context/appContextInstance';
import { compressImageFile, deletePhysiquePhoto, getAllPhysiquePhotos, savePhysiquePhoto } from '../utils/indexedDbPhotos';
import { GeminiMissingKeyError, extractBiaFromScreenshot } from '../utils/geminiService';
import { parseSamsungHealthExportFile, parseWatchSyncFromUrl } from '../utils/samsungParser';
import type { PhysiquePhotoRecord } from '../types/app';
import { toLocalDateString } from '../data/scheduleData';
import { triggerHaptic } from '../utils/audioHaptics';

type ChartMetric = 'weight' | 'muscle' | 'fat' | 'waist';

function generateDemoSilhouetteDataUrl(
  label: string,
  accentHex: string,
  waistScale: number,
  shoulderScale: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 800;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#111118');
  grad.addColorStop(1, '#09090b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 600, 800);

  // Subtle measurement lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let y = 120; y < 740; y += 60) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(560, y);
    ctx.stroke();
  }

  // Stylized athletic torso silhouette
  ctx.save();
  ctx.translate(300, 0);
  ctx.fillStyle = `${accentHex}28`;
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;

  // Head
  ctx.beginPath();
  ctx.arc(0, 145, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Torso + Legs path
  const shW = 132 * shoulderScale;
  const wW = 98 * waistScale;
  const hipW = 94 * waistScale;

  ctx.beginPath();
  ctx.moveTo(-shW, 225);
  ctx.quadraticCurveTo(0, 205, shW, 225);
  ctx.lineTo(shW + 18, 360);
  ctx.lineTo(shW - 8, 365);
  ctx.quadraticCurveTo(wW + 10, 330, wW, 430);
  ctx.lineTo(hipW, 505);
  ctx.lineTo(68, 715);
  ctx.lineTo(24, 715);
  ctx.lineTo(10, 520);
  ctx.lineTo(-10, 520);
  ctx.lineTo(-24, 715);
  ctx.lineTo(-68, 715);
  ctx.lineTo(-hipW, 505);
  ctx.lineTo(-wW, 430);
  ctx.quadraticCurveTo(-wW - 10, 330, -shW + 8, 365);
  ctx.lineTo(-shW - 18, 360);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 300, 765);

  return canvas.toDataURL('image/jpeg', 0.84);
}

export const ProgressBiaModule: React.FC = () => {
  const {
    state,
    selectedDate,
    addBiaEntry,
    importSamsungData,
    deleteBiaEntry,
    setDailySteps,
    setIsSettingsOpen,
    showToast,
  } = useApp();

  const [subSection, setSubSection] = useState<'charts_bia' | 'photos' | 'watch_sync'>('charts_bia');
  const [chartMetric, setChartMetric] = useState<ChartMetric>('weight');
  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  // BIA Form / AI OCR State
  const [biaDate, setBiaDate] = useState(selectedDate);
  const [biaWeight, setBiaWeight] = useState(String(state.profile.currentWeight));
  const [biaMuscle, setBiaMuscle] = useState('44.0');
  const [biaFatPct, setBiaFatPct] = useState('27.5');
  const [biaFatKg, setBiaFatKg] = useState('29.5');
  const [biaWaterKg, setBiaWaterKg] = useState('57.2');
  const [biaBmr, setBiaBmr] = useState(String(state.profile.bmrKcal || 2180));
  const [biaWaist, setBiaWaist] = useState(String(state.profile.waistCm || 105));
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrNote, setOcrNote] = useState<string | null>(null);
  const [ocrError, setOcrError] = useState<{ missingKey?: boolean; message: string } | null>(null);
  const biaFileRef = useRef<HTMLInputElement | null>(null);

  // Samsung CSV/JSON Drag & Drop
  const [draggingCsv, setDraggingCsv] = useState(false);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  // IndexedDB Physique Photos & Before/After Slider
  const [photos, setPhotos] = useState<PhysiquePhotoRecord[]>([]);
  const [beforeId, setBeforeId] = useState<string>('');
  const [afterId, setAfterId] = useState<string>('');
  const [sliderPct, setSliderPct] = useState<number>(50);
  const [photoPose, setPhotoPose] = useState<'Przód' | 'Bok' | 'Tył'>('Przód');
  const [photoWeight, setPhotoWeight] = useState(String(state.profile.currentWeight));
  const [photoWaist, setPhotoWaist] = useState(String(state.profile.waistCm || 105));
  const [photoFat, setPhotoFat] = useState('27.5');
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const sliderStageRef = useRef<HTMLDivElement | null>(null);
  const isDraggingSliderRef = useRef(false);

  // Watch URL Sync builder
  const [copiedUrl, setCopiedUrl] = useState(false);

  const applyLoadedPhotos = useCallback((list: PhysiquePhotoRecord[]) => {
    setPhotos(list);
    if (list.length >= 2) {
      setBeforeId((prev) => (list.some((p) => p.id === prev) ? prev : list[0].id));
      setAfterId((prev) =>
        list.some((p) => p.id === prev) ? prev : list[list.length - 1].id
      );
    } else if (list.length === 1) {
      setBeforeId(list[0].id);
      setAfterId(list[0].id);
    }
  }, []);

  const refreshPhotos = useCallback(async () => {
    try {
      const list = await getAllPhysiquePhotos();
      applyLoadedPhotos(list);
    } catch {
      // IndexedDB unavailable fallback
    }
  }, [applyLoadedPhotos]);

  useEffect(() => {
    let active = true;
    getAllPhysiquePhotos()
      .then((list) => {
        if (active) applyLoadedPhotos(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [applyLoadedPhotos]);

  // Sorted BIA entries
  const sortedBia = useMemo(
    () => [...state.biaEntries].sort((a, b) => a.date.localeCompare(b.date)),
    [state.biaEntries]
  );

  const latestBia = sortedBia[sortedBia.length - 1];
  const weightDelta =
    Math.round((state.profile.currentWeight - state.profile.startWeight) * 10) / 10;

  // Render Chart.js line chart
  useEffect(() => {
    if (subSection !== 'charts_bia') return;
    const canvas = chartCanvasRef.current;
    if (!canvas) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
      chartInstanceRef.current = null;
    }

    const metricConfig: Record<
      ChartMetric,
      {
        label: string;
        color: string;
        bg: string;
        extract: (e: (typeof sortedBia)[number]) => number | undefined;
      }
    > = {
      weight: {
        label: 'Waga ciała (kg)',
        color: '#ff7900',
        bg: 'rgba(255, 121, 0, 0.18)',
        extract: (e) => e.weightKg,
      },
      muscle: {
        label: 'Mięśnie szkieletowe (kg)',
        color: '#10b981',
        bg: 'rgba(16, 185, 129, 0.18)',
        extract: (e) => e.skeletalMuscleKg,
      },
      fat: {
        label: 'Tkanka tłuszczowa (%)',
        color: '#9d4edd',
        bg: 'rgba(157, 78, 221, 0.2)',
        extract: (e) => e.bodyFatPercent,
      },
      waist: {
        label: 'Obwód pasa (cm)',
        color: '#38bdf8',
        bg: 'rgba(56, 189, 248, 0.18)',
        extract: (e) => e.waistCm,
      },
    };

    const cfg = metricConfig[chartMetric];
    const filtered = sortedBia.filter((item) => cfg.extract(item) !== undefined);

    chartInstanceRef.current = new Chart(canvas, {
      type: 'line',
      data: {
        labels: filtered.map((e) => e.date.slice(5)),
        datasets: [
          {
            label: cfg.label,
            data: filtered.map((e) => cfg.extract(e) ?? null),
            borderColor: cfg.color,
            backgroundColor: cfg.bg,
            borderWidth: 3,
            pointRadius: 5,
            pointBackgroundColor: cfg.color,
            tension: 0.32,
            fill: true,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: '#e4e4e7', font: { family: 'Plus Jakarta Sans', weight: 'bold' } },
          },
        },
        scales: {
          x: {
            ticks: { color: '#a1a1aa' },
            grid: { color: 'rgba(255,255,255,0.05)' },
          },
          y: {
            ticks: { color: '#a1a1aa' },
            grid: { color: 'rgba(255,255,255,0.06)' },
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [sortedBia, chartMetric, subSection]);

  // Handle BIA Screenshot OCR via Gemini Vision
  const handleBiaScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    setOcrError(null);
    setOcrNote(null);

    try {
      const compressed = await compressImageFile(file, 1280, 0.84);
      const res = await extractBiaFromScreenshot(
        state.profile.geminiApiKey,
        state.profile.geminiModel,
        compressed.base64Raw,
        compressed.mimeType,
        state.profile.geminiThinkingLevel || 'high',
        state.profile.geminiAutoFallbackFree !== false
      );
      if (res.date) setBiaDate(res.date);
      if (res.weightKg) setBiaWeight(String(res.weightKg));
      if (res.skeletalMuscleKg) setBiaMuscle(String(res.skeletalMuscleKg));
      if (res.bodyFatPercent) setBiaFatPct(String(res.bodyFatPercent));
      if (res.bodyFatMassKg) setBiaFatKg(String(res.bodyFatMassKg));
      if (res.bodyWaterKg) setBiaWaterKg(String(res.bodyWaterKg));
      if (res.bmrKcal) setBiaBmr(String(res.bmrKcal));
      setOcrNote(
        res.summaryNote || 'Dane ze zrzutu Samsung Health odczytane! Sprawdź i kliknij Zapisz pomiar.'
      );
      triggerHaptic(80);
      showToast('Odczytano pomiar BIA z Samsung Health przez Gemini Vision!', 'violet');
    } catch (err) {
      if (err instanceof GeminiMissingKeyError) {
        setOcrError({ missingKey: true, message: err.message });
      } else {
        setOcrError({
          message: err instanceof Error ? err.message : 'Nie udało się odczytać zrzutu BIA.',
        });
      }
    } finally {
      setOcrLoading(false);
      e.target.value = '';
    }
  };

  const handleSaveBiaForm = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(biaWeight.replace(',', '.'));
    if (!w || w < 30) {
      showToast('Podaj prawidłową wagę w kilogramach', 'orange');
      return;
    }
    const numOrUndef = (s: string) => {
      const v = parseFloat(s.replace(',', '.'));
      return Number.isFinite(v) && v > 0 ? v : undefined;
    };

    addBiaEntry({
      date: biaDate || toLocalDateString(),
      weightKg: w,
      skeletalMuscleKg: numOrUndef(biaMuscle),
      bodyFatPercent: numOrUndef(biaFatPct),
      bodyFatMassKg: numOrUndef(biaFatKg),
      bodyWaterKg: numOrUndef(biaWaterKg),
      bmrKcal: numOrUndef(biaBmr) ? Math.round(numOrUndef(biaBmr)!) : undefined,
      waistCm: numOrUndef(biaWaist),
      source: ocrNote ? 'ai_ocr' : 'manual',
    });
    setOcrNote(null);
    showToast(`Zapisano pomiar BIA (${w} kg) i zaktualizowano wykres!`, 'emerald');
  };

  // Handle Samsung Health CSV / JSON Import
  const handleSamsungFile = async (file: File) => {
    try {
      const parsed = await parseSamsungHealthExportFile(file);
      importSamsungData(parsed.biaEntries, parsed.stepsByDate);
      showToast(parsed.summaryMessage, 'emerald');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Błąd parsowania pliku Samsung Health.',
        'red'
      );
    }
  };

  // Handle Physique Photo Upload (Compressed on Canvas -> IndexedDB)
  const handlePhysiquePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 1100, 0.8);
      const rec: PhysiquePhotoRecord = {
        id: `ph_${Date.now()}`,
        date: selectedDate,
        pose: photoPose,
        weightKg: parseFloat(photoWeight.replace(',', '.')) || state.profile.currentWeight,
        waistCm: parseFloat(photoWaist.replace(',', '.')) || undefined,
        bodyFatPercent: parseFloat(photoFat.replace(',', '.')) || undefined,
        dataUrl: compressed.dataUrl,
        createdAt: new Date().toISOString(),
      };
      await savePhysiquePhoto(rec);
      await refreshPhotos();
      showToast('Zapisano skompresowane zdjęcie sylwetki w IndexedDB!', 'emerald');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Błąd zapisu zdjęcia', 'red');
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadDemoComparison = async () => {
    const p1: PhysiquePhotoRecord = {
      id: `demo_before_${Date.now()}`,
      date: '2026-11-15',
      pose: 'Przód',
      weightKg: 108.0,
      waistCm: 106.0,
      bodyFatPercent: 28.6,
      dataUrl: generateDemoSilhouetteDataUrl('START: 108.0 kg • Pas 106 cm', '#ff7900', 1.12, 0.96),
      createdAt: '2026-11-15T10:00:00.000Z',
    };
    const p2: PhysiquePhotoRecord = {
      id: `demo_after_${Date.now() + 1}`,
      date: '2026-12-31',
      pose: 'Przód',
      weightKg: 102.4,
      waistCm: 99.5,
      bodyFatPercent: 24.2,
      dataUrl: generateDemoSilhouetteDataUrl('PO: 102.4 kg • Pas 99.5 cm', '#10b981', 0.86, 1.05),
      createdAt: '2026-12-31T10:00:00.000Z',
    };
    await savePhysiquePhoto(p1);
    await savePhysiquePhoto(p2);
    await refreshPhotos();
    setBeforeId(p1.id);
    setAfterId(p2.id);
    showToast('Załadowano karty demonstracyjne Przed / Po — przesuń suwak!', 'emerald');
  };

  const updateSliderFromClientX = (clientX: number) => {
    const el = sliderStageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSliderPct(Math.max(3, Math.min(97, pct)));
  };

  const beforePhoto = photos.find((p) => p.id === beforeId) || photos[0];
  const afterPhoto = photos.find((p) => p.id === afterId) || photos[photos.length - 1];

  const baseOrigin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname.replace(/\/$/, '')}`
      : 'https://twoja-apka.netlify.app';
  const generatedSyncUrl = `${baseOrigin}/?sync=1&weight=106.5&muscle=44.2&fat=26.4&bmr=2180&steps=8400`;

  const handleSimulateWatchUrlSync = () => {
    const parsed = parseWatchSyncFromUrl('?sync=1&weight=106.5&muscle=44.2&fat=26.4&bmr=2180&steps=8400');
    if (!parsed) return;
    addBiaEntry({
      date: parsed.date,
      weightKg: parsed.weightKg!,
      skeletalMuscleKg: parsed.skeletalMuscleKg,
      bodyFatPercent: parsed.bodyFatPercent,
      bmrKcal: parsed.bmrKcal,
      source: 'watch_url_sync',
      note: 'Test Auto-Sync Galaxy Watch Ultra',
    });
    if (parsed.steps) {
      setDailySteps(parsed.date, parsed.steps);
    }
    showToast('Zsynchronizowano z Galaxy Watch Ultra! (106.5kg • 44.2kg mięśni • 8400 kroków)', 'violet');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Sub-Navigation */}
      <div className="segmented-tabs">
        <button
          id="btn-prog-sub-bia"
          type="button"
          className={`seg-tab ${subSection === 'charts_bia' ? 'active-emerald' : ''}`}
          onClick={() => setSubSection('charts_bia')}
        >
          <Activity size={15} />
          <span>Wykresy &amp; BIA</span>
        </button>
        <button
          id="btn-prog-sub-photos"
          type="button"
          className={`seg-tab ${subSection === 'photos' ? 'active-orange' : ''}`}
          onClick={() => setSubSection('photos')}
        >
          <MoveHorizontal size={15} />
          <span>Suwak Przed/Po</span>
        </button>
        <button
          id="btn-prog-sub-watch"
          type="button"
          className={`seg-tab ${subSection === 'watch_sync' ? 'active-violet' : ''}`}
          onClick={() => setSubSection('watch_sync')}
        >
          <Watch size={15} />
          <span>Watch Ultra Sync</span>
        </button>
      </div>

      {/* ==================== TAB 1: CHARTS + AI BIA OCR + SAMSUNG CSV ==================== */}
      {subSection === 'charts_bia' && (
        <>
          {/* Headline KPI Strip */}
          <section className="glass-card">
            <div className="grid-4">
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>WAGA START</div>
                <div className="mono" style={{ fontSize: '1.12rem', fontWeight: 800 }}>
                  {state.profile.startWeight.toFixed(1)} kg
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>AKTUALNIE</div>
                <div className="mono" style={{ fontSize: '1.12rem', fontWeight: 800, color: '#ff9838' }}>
                  {state.profile.currentWeight.toFixed(1)} kg
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>ZMIANA WAGI</div>
                <div
                  className="mono"
                  style={{
                    fontSize: '1.12rem',
                    fontWeight: 800,
                    color: weightDelta <= 0 ? '#34d399' : '#f87171',
                  }}
                >
                  {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                  MIĘŚNIE / BF%
                </div>
                <div className="mono" style={{ fontSize: '1.02rem', fontWeight: 800, color: '#c77dff' }}>
                  {latestBia?.skeletalMuscleKg ? `${latestBia.skeletalMuscleKg}kg` : '—'} /{' '}
                  {latestBia?.bodyFatPercent ? `${latestBia.bodyFatPercent}%` : '—'}
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Chart.js Card */}
          <section className="glass-card">
            <div className="section-header">
              <h1 className="page-h1" style={{ fontSize: '1.08rem' }}>
                Wykres Progresu Rekompozycji
              </h1>
            </div>

            <div className="segmented-tabs" style={{ marginBottom: 14 }}>
              {(
                [
                  { id: 'weight', label: 'Waga (kg)' },
                  { id: 'muscle', label: 'Mięśnie (kg)' },
                  { id: 'fat', label: 'Tłuszcz (%)' },
                  { id: 'waist', label: 'Pas (cm)' },
                ] as { id: ChartMetric; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`seg-tab ${chartMetric === m.id ? 'active-orange' : ''}`}
                  onClick={() => setChartMetric(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div style={{ position: 'relative', height: 240, width: '100%' }}>
              <canvas ref={chartCanvasRef} />
            </div>
          </section>

          {/* AI OCR Samsung Health Screenshot Scanner + Manual BIA Logger */}
          <section className="glass-card glass-card-violet">
            <div className="section-header">
              <div className="section-title">
                <Sparkles size={19} style={{ color: '#c77dff' }} />
                <span>Skaner Zrzutów BIA z Samsung Health (AI OCR)</span>
              </div>
            </div>

            <p style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
              Wgraj zrzut ekranu z analizy składu ciała z Samsung Health / Galaxy Watch Ultra —
              Gemini Vision wyciągnie automatycznie wagę, mięśnie szkieletowe, % tłuszczu, wodę i BMR!
            </p>

            <button
              id="btn-upload-bia-screenshot"
              type="button"
              className="btn btn-violet btn-block"
              style={{ marginBottom: 14 }}
              disabled={ocrLoading}
              onClick={() => biaFileRef.current?.click()}
            >
              <Camera size={18} />
              <span>
                {ocrLoading
                  ? 'Gemini odczytuje zrzut z Samsung Health...'
                  : 'Wgraj zrzut ekranu BIA z Samsung Health'}
              </span>
            </button>
            <input
              ref={biaFileRef}
              type="file"
              accept="image/*"
              onChange={handleBiaScreenshotUpload}
              style={{ display: 'none' }}
            />

            {ocrError && (
              <div
                style={{
                  padding: 10,
                  borderRadius: 12,
                  background: 'rgba(239,68,68,0.14)',
                  border: '1px solid var(--accent-red-border)',
                  marginBottom: 12,
                  fontSize: '0.78rem',
                }}
              >
                <div>{ocrError.message}</div>
                {ocrError.missingKey && (
                  <button
                    type="button"
                    className="btn btn-sm btn-violet"
                    style={{ marginTop: 8 }}
                    onClick={() => setIsSettingsOpen(true)}
                  >
                    Otwórz Ustawienia klucza Gemini API →
                  </button>
                )}
              </div>
            )}

            {ocrNote && (
              <div
                style={{
                  padding: 10,
                  borderRadius: 12,
                  background: 'rgba(16,185,129,0.15)',
                  border: '1px solid var(--accent-emerald-border)',
                  marginBottom: 12,
                  fontSize: '0.79rem',
                  color: '#a7f3d0',
                }}
              >
                {ocrNote}
              </div>
            )}

            <form onSubmit={handleSaveBiaForm}>
              <div className="grid-2" style={{ marginBottom: 10 }}>
                <div>
                  <label className="field-label">Data pomiaru</label>
                  <input
                    type="date"
                    className="input-glass mono"
                    value={biaDate}
                    onChange={(e) => setBiaDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Waga (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    className="input-glass mono"
                    value={biaWeight}
                    onChange={(e) => setBiaWeight(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-3" style={{ marginBottom: 10 }}>
                <div>
                  <label className="field-label">Mięśnie szkiel. (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    className="input-glass mono"
                    value={biaMuscle}
                    onChange={(e) => setBiaMuscle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Tłuszcz (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    className="input-glass mono"
                    value={biaFatPct}
                    onChange={(e) => setBiaFatPct(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Obwód pasa (cm)</label>
                  <input
                    type="number"
                    step="0.5"
                    inputMode="decimal"
                    className="input-glass mono"
                    value={biaWaist}
                    onChange={(e) => setBiaWaist(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-3" style={{ marginBottom: 12 }}>
                <div>
                  <label className="field-label">Masa tłuszczu (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    className="input-glass mono"
                    value={biaFatKg}
                    onChange={(e) => setBiaFatKg(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">Woda (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    className="input-glass mono"
                    value={biaWaterKg}
                    onChange={(e) => setBiaWaterKg(e.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label">BMR (kcal)</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    className="input-glass mono"
                    value={biaBmr}
                    onChange={(e) => setBiaBmr(e.target.value)}
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-emerald btn-block">
                <Plus size={16} />
                <span>Zapisz wpis BIA i obwód pasa</span>
              </button>
            </form>
          </section>

          {/* Drag & Drop Samsung Health CSV / JSON Importer */}
          <section className="glass-card">
            <div className="section-header">
              <div className="section-title">
                <FileSpreadsheet size={18} style={{ color: 'var(--accent-emerald)' }} />
                <span>Importer Samsung Health (CSV / JSON)</span>
              </div>
            </div>

            <div
              className={`dropzone ${draggingCsv ? 'dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingCsv(true);
              }}
              onDragLeave={() => setDraggingCsv(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDraggingCsv(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleSamsungFile(f);
              }}
              onClick={() => csvInputRef.current?.click()}
            >
              <FileSpreadsheet
                size={28}
                style={{ color: 'var(--accent-orange)', marginBottom: 6 }}
              />
              <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                Upuść plik eksportu Samsung Health lub dotknij, aby wybrać
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                Obsługuje `body_composition*.csv`, `pedometer_day_summary*.csv`, `step_daily_trend*.csv` oraz `.json`
              </div>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSamsungFile(f);
                  e.target.value = '';
                }}
                style={{ display: 'none' }}
              />
            </div>

            {/* BIA History List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 14 }}>
              {[...sortedBia].reverse().map((b) => (
                <div key={b.id} className="kpi-row" style={{ padding: '8px 11px' }}>
                  <div>
                    <div className="mono" style={{ fontSize: '0.82rem', fontWeight: 800 }}>
                      {b.date} • <span style={{ color: '#ff9838' }}>{b.weightKg} kg</span>
                    </div>
                    <div className="mono" style={{ fontSize: '0.71rem', color: 'var(--text-secondary)' }}>
                      {b.skeletalMuscleKg ? `Mięśnie: ${b.skeletalMuscleKg}kg • ` : ''}
                      {b.bodyFatPercent ? `BF: ${b.bodyFatPercent}% • ` : ''}
                      {b.waistCm ? `Pas: ${b.waistCm}cm • ` : ''}
                      {b.bmrKcal ? `BMR: ${b.bmrKcal}` : ''}
                    </div>
                  </div>
                  {sortedBia.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteBiaEntry(b.id)}
                      style={{ color: '#f87171', padding: 4 }}
                      aria-label="Usuń pomiar"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* ==================== TAB 2: BEFORE / AFTER SLIDER (INDEXEDDB) ==================== */}
      {subSection === 'photos' && (
        <>
          <section className="glass-card">
            <div className="section-header">
              <div className="section-title">
                <MoveHorizontal size={19} style={{ color: 'var(--accent-orange)' }} />
                <span>Porównywarka Sylwetki (Suwak Przed / Po)</span>
              </div>
              <span className="badge badge-neutral mono">{photos.length} zdjęć w IndexedDB</span>
            </div>

            {photos.length >= 2 && beforePhoto && afterPhoto ? (
              <>
                <div className="grid-2" style={{ marginBottom: 10 }}>
                  <div>
                    <label className="field-label">Zdjęcie PRZED (Lewa strona)</label>
                    <select
                      className="input-glass mono"
                      value={beforePhoto.id}
                      onChange={(e) => setBeforeId(e.target.value)}
                    >
                      {photos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.date} • {p.weightKg}kg ({p.pose})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Zdjęcie PO (Prawa strona)</label>
                    <select
                      className="input-glass mono"
                      value={afterPhoto.id}
                      onChange={(e) => setAfterId(e.target.value)}
                    >
                      {photos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.date} • {p.weightKg}kg ({p.pose})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Delta Comparison Pill */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 8,
                    padding: '8px 12px',
                    borderRadius: 12,
                    background: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid var(--accent-emerald-border)',
                    marginBottom: 12,
                    fontSize: '0.78rem',
                  }}
                >
                  <span>Różnica sylwetki:</span>
                  <span className="mono" style={{ fontWeight: 800, color: '#34d399' }}>
                    Waga: {(afterPhoto.weightKg - beforePhoto.weightKg).toFixed(1)} kg
                    {beforePhoto.waistCm && afterPhoto.waistCm
                      ? ` | Pas: ${(afterPhoto.waistCm - beforePhoto.waistCm).toFixed(1)} cm`
                      : ''}
                    {beforePhoto.bodyFatPercent && afterPhoto.bodyFatPercent
                      ? ` | BF: ${(afterPhoto.bodyFatPercent - beforePhoto.bodyFatPercent).toFixed(1)}%`
                      : ''}
                  </span>
                </div>

                {/* Interactive Draggable Comparison Stage */}
                <div
                  ref={sliderStageRef}
                  className="compare-stage"
                  onPointerDown={(e) => {
                    isDraggingSliderRef.current = true;
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    updateSliderFromClientX(e.clientX);
                  }}
                  onPointerMove={(e) => {
                    if (!isDraggingSliderRef.current) return;
                    updateSliderFromClientX(e.clientX);
                  }}
                  onPointerUp={() => {
                    isDraggingSliderRef.current = false;
                  }}
                >
                  {/* Base layer: AFTER photo */}
                  <img src={afterPhoto.dataUrl} alt="Sylwetka Po" className="compare-img" />

                  {/* Clipped top layer: BEFORE photo */}
                  <img
                    src={beforePhoto.dataUrl}
                    alt="Sylwetka Przed"
                    className="compare-img"
                    style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
                  />

                  {/* Top Corner Badges */}
                  <span
                    className="badge badge-orange mono"
                    style={{ position: 'absolute', top: 10, left: 10 }}
                  >
                    PRZED: {beforePhoto.date} ({beforePhoto.weightKg}kg)
                  </span>
                  <span
                    className="badge badge-emerald mono"
                    style={{ position: 'absolute', top: 10, right: 10 }}
                  >
                    PO: {afterPhoto.date} ({afterPhoto.weightKg}kg)
                  </span>

                  {/* Handle Line & Knob */}
                  <div className="compare-handle-line" style={{ left: `${sliderPct}%` }}>
                    <div className="compare-knob">
                      <MoveHorizontal size={20} />
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div
                style={{
                  padding: '22px 14px',
                  borderRadius: 16,
                  background: 'rgba(12,12,16,0.7)',
                  border: '1px solid var(--border-subtle)',
                  textAlign: 'center',
                  marginBottom: 12,
                }}
              >
                <p style={{ fontSize: '0.84rem', marginBottom: 10 }}>
                  Dodaj co najmniej 2 zdjęcia sylwetki poniżej, aby aktywować interaktywny suwak Przed / Po
                  (lub wygeneruj demonstracyjne karty testowe jednym kliknięciem!).
                </p>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={handleLoadDemoComparison}
                >
                  Wygeneruj 2 karty demonstracyjne Przed / Po do testu suwaka
                </button>
              </div>
            )}
          </section>

          {/* Upload New Physique Check-in Photo */}
          <section className="glass-card">
            <h3 style={{ fontSize: '0.94rem', fontWeight: 800, marginBottom: 8 }}>
              Dodaj nowe zdjęcie formy (kompresja Canvas → lokalne IndexedDB)
            </h3>
            <div className="grid-4" style={{ marginBottom: 12 }}>
              <div>
                <label className="field-label">Poza</label>
                <select
                  className="input-glass"
                  value={photoPose}
                  onChange={(e) => setPhotoPose(e.target.value as 'Przód' | 'Bok' | 'Tył')}
                >
                  <option value="Przód">Przód</option>
                  <option value="Bok">Bok</option>
                  <option value="Tył">Tył</option>
                </select>
              </div>
              <div>
                <label className="field-label">Waga (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  className="input-glass mono"
                  value={photoWeight}
                  onChange={(e) => setPhotoWeight(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Pas (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  className="input-glass mono"
                  value={photoWaist}
                  onChange={(e) => setPhotoWaist(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Tłuszcz (%)</label>
                <input
                  type="number"
                  step="0.1"
                  className="input-glass mono"
                  value={photoFat}
                  onChange={(e) => setPhotoFat(e.target.value)}
                />
              </div>
            </div>

            <button
              type="button"
              className="btn btn-orange btn-block"
              onClick={() => photoInputRef.current?.click()}
            >
              <Camera size={18} />
              <span>Zrób / Wybierz zdjęcie sylwetki</span>
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhysiquePhotoSelect}
              style={{ display: 'none' }}
            />

            {photos.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 14 }}>
                {photos.map((p) => (
                  <div key={p.id} className="kpi-row" style={{ padding: '7px 10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <img
                        src={p.dataUrl}
                        alt={p.pose}
                        style={{ width: 38, height: 48, objectFit: 'cover', borderRadius: 8 }}
                      />
                      <div>
                        <div className="mono" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                          {p.date} • {p.pose} • {p.weightKg} kg
                        </div>
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-secondary)' }}>
                          {p.waistCm ? `Pas ${p.waistCm}cm ` : ''}
                          {p.bodyFatPercent ? `• BF ${p.bodyFatPercent}%` : ''}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deletePhysiquePhoto(p.id);
                        await refreshPhotos();
                      }}
                      style={{ color: '#f87171', padding: 4 }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* ==================== TAB 3: GALAXY WATCH ULTRA URL AUTO-SYNC ==================== */}
      {subSection === 'watch_sync' && (
        <section className="glass-card glass-card-violet">
          <div className="section-header">
            <div className="section-title">
              <Watch size={20} style={{ color: '#c77dff' }} />
              <span>Auto-Sync przez URL (MacroDroid / Tryby Samsung S25 Ultra)</span>
            </div>
          </div>

          <p style={{ fontSize: '0.81rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
            Aplikacja automatycznie przechwytuje parametry z paska adresu przy otwarciu, zapisuje
            pomiar z Galaxy Watch Ultra do lokalnej bazy, czyści URL przez `history.replaceState` i
            wyświetla powiadomienie!
          </p>

          <div
            className="mono"
            style={{
              padding: 12,
              borderRadius: 12,
              background: 'rgba(9,9,11,0.85)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.75rem',
              wordBreak: 'break-all',
              marginBottom: 10,
              color: '#e9d5ff',
            }}
          >
            {generatedSyncUrl}
          </div>

          <div className="grid-2" style={{ marginBottom: 16 }}>
            <button
              type="button"
              className="btn btn-sm btn-violet"
              onClick={() => {
                navigator.clipboard.writeText(generatedSyncUrl);
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 2500);
                showToast('Skopiowano szablon linku Auto-Sync!', 'violet');
              }}
            >
              {copiedUrl ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedUrl ? 'Skopiowano!' : 'Kopiuj link wzorcowy'}</span>
            </button>

            <button
              id="btn-test-watch-sync"
              type="button"
              className="btn btn-sm btn-emerald"
              onClick={handleSimulateWatchUrlSync}
            >
              <Link2 size={15} />
              <span>Przetestuj Sync teraz!</span>
            </button>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: 'rgba(12, 12, 16, 0.78)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Smartphone size={17} style={{ color: '#ff9838' }} />
              <h3 style={{ fontSize: '0.88rem', fontWeight: 800 }}>
                Instrukcja konfiguracji na Samsung Galaxy S25 Ultra (3 kroki):
              </h3>
            </div>
            <ol
              style={{
                margin: 0,
                paddingLeft: 18,
                fontSize: '0.78rem',
                color: 'var(--text-secondary)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <li>
                <strong>Opcja A — Tryby i Procedury Samsung:</strong> Utwórz procedurę uruchamianą po
                porannym pomiarze BIA na zegarku (np. godz. 08:15 lub po zamknięciu Samsung Health) →
                Akcja: <em>Otwórz witrynę internetową</em> lub skrót do skanera zrzutu BIA.
              </li>
              <li>
                <strong>Opcja B — MacroDroid + Health Connect na S25 Ultra:</strong> Wyzwalacz:{' '}
                <em>Codziennie 21:50</em> lub <em>Powiadomienie Samsung Health</em> → Odczytaj zmienne
                kroków / wagi do zmiennych lokalnych i wywołaj akcję{' '}
                <code className="mono">Otwórz stronę HTTP</code> z adresem:{' '}
                <code className="mono">
                  {baseOrigin}/?sync=1&amp;weight=[lv=waga]&amp;muscle=[lv=miesnie]&amp;fat=[lv=bf]&amp;bmr=[lv=bmr]&amp;steps=[lv=kroki]
                </code>
                .
              </li>
              <li>
                Po otwarciu linku na S25 Ultra aplikacja natychmiast zapisze liczby do wykresów i
                pierścieni dnia bez żadnego zewnętrznego serwera!
              </li>
            </ol>
          </div>
        </section>
      )}
    </div>
  );
};
