import type { BiaEntry } from '../types/app';
import { toLocalDateString } from '../data/scheduleData';

export interface UrlWatchSyncPayload {
  date: string;
  weightKg?: number;
  skeletalMuscleKg?: number;
  bodyFatPercent?: number;
  bodyFatMassKg?: number;
  bodyWaterKg?: number;
  bmrKcal?: number;
  waistCm?: number;
  steps?: number;
}

export function parseWatchSyncFromUrl(search: string): UrlWatchSyncPayload | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  if (params.get('sync') !== '1') return null;

  const num = (key: string): number | undefined => {
    const raw = params.get(key);
    if (!raw) return undefined;
    const parsed = parseFloat(raw.replace(',', '.'));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
  };

  const dateParam = params.get('date');
  const date =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : toLocalDateString();

  const payload: UrlWatchSyncPayload = {
    date,
    weightKg: num('weight'),
    skeletalMuscleKg: num('muscle'),
    bodyFatPercent: num('fat'),
    bodyFatMassKg: num('fat_mass'),
    bodyWaterKg: num('water'),
    bmrKcal: num('bmr'),
    waistCm: num('waist'),
    steps: num('steps'),
  };

  const hasAnyMetric =
    payload.weightKg !== undefined ||
    payload.skeletalMuscleKg !== undefined ||
    payload.bodyFatPercent !== undefined ||
    payload.bmrKcal !== undefined ||
    payload.steps !== undefined;

  return hasAnyMetric ? payload : null;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeSamsungDate(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  const str = String(val).trim();
  if (!str) return null;

  // Epoch milliseconds (Samsung pedometer day_time is often ms epoch)
  if (/^\d{12,13}$/.test(str)) {
    const dt = new Date(Number(str));
    if (!Number.isNaN(dt.getTime())) {
      return toLocalDateString(dt);
    }
  }

  const isoMatch = str.match(/(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return toLocalDateString(parsed);
  }
  return null;
}

export interface SamsungImportResult {
  biaEntries: BiaEntry[];
  stepsByDate: Record<string, number>;
  summaryMessage: string;
}

export async function parseSamsungHealthExportFile(file: File): Promise<SamsungImportResult> {
  const rawText = await file.text();
  const biaEntries: BiaEntry[] = [];
  const stepsByDate: Record<string, number> = {};

  // JSON handling
  if (file.name.toLowerCase().endsWith('.json') || rawText.trim().startsWith('[') || rawText.trim().startsWith('{')) {
    const jsonData = JSON.parse(rawText);
    const rows: Record<string, unknown>[] = Array.isArray(jsonData)
      ? jsonData
      : Array.isArray(jsonData?.data)
        ? jsonData.data
        : [jsonData];

    for (const row of rows) {
      const date =
        normalizeSamsungDate(row.start_time || row.create_time || row.day_time || row.date) ||
        toLocalDateString();

      const weight = Number(row.weight ?? row.weightKg ?? 0);
      if (weight > 30) {
        biaEntries.push({
          id: `sh_json_${date}_${Math.random().toString(36).slice(2, 7)}`,
          date,
          weightKg: Math.round(weight * 10) / 10,
          skeletalMuscleKg: row.skeletal_muscle ? Number(row.skeletal_muscle) : undefined,
          bodyFatPercent: row.body_fat ? Number(row.body_fat) : undefined,
          bodyFatMassKg: row.body_fat_mass ? Number(row.body_fat_mass) : undefined,
          bodyWaterKg: row.total_body_water ? Number(row.total_body_water) : undefined,
          bmrKcal: row.basal_metabolic_rate ? Math.round(Number(row.basal_metabolic_rate)) : undefined,
          source: 'samsung_csv',
        });
      }

      const steps = Number(row.step_count ?? row.count ?? row.steps ?? 0);
      if (steps > 0) {
        stepsByDate[date] = Math.max(stepsByDate[date] || 0, Math.round(steps));
      }
    }

    return {
      biaEntries,
      stepsByDate,
      summaryMessage: `Zaimportowano z JSON: ${biaEntries.length} pomiarów BIA oraz ${
        Object.keys(stepsByDate).length
      } dni kroków.`,
    };
  }

  // CSV handling (Samsung Health often has a metadata line on row 0 and headers on row 1)
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('Plik CSV jest pusty lub nie zawiera wierszy danych.');
  }

  let headerIdx = 0;
  if (
    lines[0].startsWith('com.samsung.') &&
    lines.length >= 2 &&
    (lines[1].includes('weight') || lines[1].includes('count') || lines[1].includes('create_time'))
  ) {
    headerIdx = 1;
  }

  const delimiter = lines[headerIdx].includes(';') && !lines[headerIdx].includes(',') ? ';' : ',';
  const rawHeaders = splitCsvLine(lines[headerIdx], delimiter).map((h) =>
    h.replace(/^.*\./, '').toLowerCase()
  );

  const findCol = (candidates: string[]) =>
    rawHeaders.findIndex((h) => candidates.some((c) => h === c || h.endsWith(c)));

  const colDate = findCol(['start_time', 'day_time', 'create_time', 'update_time', 'date']);
  const colWeight = findCol(['weight', 'weight_kg']);
  const colMuscle = findCol(['skeletal_muscle', 'muscle_mass']);
  const colFatPct = findCol(['body_fat', 'fat_ratio', 'body_fat_percent']);
  const colFatMass = findCol(['body_fat_mass']);
  const colWater = findCol(['total_body_water', 'body_water']);
  const colBmr = findCol(['basal_metabolic_rate', 'bmr']);
  const colSteps = findCol(['step_count', 'count', 'steps']);

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    if (cols.length < 2) continue;

    const date = (colDate >= 0 ? normalizeSamsungDate(cols[colDate]) : null) || toLocalDateString();
    const numAt = (idx: number): number | undefined => {
      if (idx < 0 || idx >= cols.length) return undefined;
      const v = parseFloat(cols[idx].replace(',', '.'));
      return Number.isFinite(v) && v > 0 ? Math.round(v * 10) / 10 : undefined;
    };

    const weightKg = numAt(colWeight);
    if (weightKg && weightKg > 30) {
      biaEntries.push({
        id: `sh_csv_${date}_${i}`,
        date,
        weightKg,
        skeletalMuscleKg: numAt(colMuscle),
        bodyFatPercent: numAt(colFatPct),
        bodyFatMassKg: numAt(colFatMass),
        bodyWaterKg: numAt(colWater),
        bmrKcal: numAt(colBmr) ? Math.round(numAt(colBmr)!) : undefined,
        source: 'samsung_csv',
      });
    }

    const steps = numAt(colSteps);
    if (steps && steps > 0) {
      stepsByDate[date] = Math.max(stepsByDate[date] || 0, Math.round(steps));
    }
  }

  if (biaEntries.length === 0 && Object.keys(stepsByDate).length === 0) {
    throw new Error(
      'Nie rozpoznano kolumn Samsung Health (szukano: weight, skeletal_muscle, body_fat, step_count/count).'
    );
  }

  return {
    biaEntries,
    stepsByDate,
    summaryMessage: `Zaimportowano z Samsung Health: ${biaEntries.length} pomiarów BIA oraz ${
      Object.keys(stepsByDate).length
    } dni kroków.`,
  };
}
