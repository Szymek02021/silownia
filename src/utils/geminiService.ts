export type GeminiThinkingLevel = 'low' | 'medium' | 'high' | 'xhigh';

export const TOP_FREE_GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
] as const;

export class GeminiMissingKeyError extends Error {
  constructor() {
    super('Brak skonfigurowanego klucza Gemini API. Dodaj darmowy klucz z Google AI Studio w Ustawieniach.');
    this.name = 'GeminiMissingKeyError';
  }
}

interface GeminiPart {
  text?: string;
  thought?: boolean;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

function cleanJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.search(/[{[]/);
  if (firstBrace > 0) {
    return trimmed.slice(firstBrace);
  }
  return trimmed;
}

function resolveThinkingLevelForModel(
  model: string,
  requested: GeminiThinkingLevel
): string | null {
  const m = model.toLowerCase();
  if (!m.startsWith('gemini-3') && !m.startsWith('gemini-4')) {
    return null;
  }
  // Only Gemini 4 Hydrogen and Gemini 4 Neon support 'xhigh'; clamp to 'high' for 3.x models
  if (requested === 'xhigh' && !m.includes('gemini-4-hydrogen') && !m.includes('gemini-4-neon')) {
    return 'high';
  }
  return requested || (m.startsWith('gemini-4') ? 'high' : 'medium');
}

async function callSingleModelJson<T>(
  apiKey: string,
  model: string,
  parts: GeminiPart[],
  thinkingLevel: GeminiThinkingLevel
): Promise<{ data: T; usedModel: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const generationConfig: Record<string, unknown> = {
    responseMimeType: 'application/json',
  };

  const effectiveThinking = resolveThinkingLevelForModel(model, thinkingLevel);
  if (effectiveThinking) {
    generationConfig.thinkingConfig = {
      thinkingLevel: effectiveThinking,
    };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig,
    }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const apiMessage = errBody?.error?.message || `Kod HTTP ${res.status}`;
    const err = new Error(`Błąd API (${model}): ${apiMessage}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const body = await res.json();
  const responseParts: GeminiPart[] = body?.candidates?.[0]?.content?.parts || [];
  const outputPart =
    [...responseParts].reverse().find((p) => !p.thought && typeof p.text === 'string') ||
    responseParts[responseParts.length - 1];
  const text: string | undefined = outputPart?.text;

  if (!text) {
    throw new Error(`Model ${model} nie zwrócił odpowiedzi JSON.`);
  }

  return {
    data: JSON.parse(cleanJsonString(text)) as T,
    usedModel: model,
  };
}

async function callGeminiJson<T>(
  apiKey: string,
  model: string,
  parts: GeminiPart[],
  thinkingLevel: GeminiThinkingLevel = 'high',
  autoFallbackFree = true
): Promise<T> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new GeminiMissingKeyError();
  }

  const primary = (model || 'gemini-4-hydrogen').trim();
  const candidateChain = autoFallbackFree
    ? [primary, ...TOP_FREE_GEMINI_MODELS.filter((m) => m !== primary)]
    : [primary];

  let lastError: (Error & { status?: number }) | null = null;

  for (const candidateModel of candidateChain) {
    try {
      const result = await callSingleModelJson<T>(
        trimmedKey,
        candidateModel,
        parts,
        thinkingLevel
      );
      return result.data;
    } catch (err) {
      const typedErr = err as Error & { status?: number };
      lastError = typedErr;
      const status = typedErr.status;
      // Retry next free model on rate limit (429), model unavailable/not found (404/503), or paid-only block (403 on paid model)
      const canFallback = status === 429 || status === 503 || status === 404;
      if (!autoFallbackFree || !canFallback) {
        break;
      }
    }
  }

  throw lastError || new Error('Nie udało się połączyć z modelami Gemini API.');
}

export interface PlateVisionIngredient {
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface PlateVisionResult {
  mealName: string;
  totalGrams: number;
  totalKcal: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  confidenceNote: string;
  ingredients: PlateVisionIngredient[];
}

export async function analyzePlatePhoto(
  apiKey: string,
  model: string,
  base64Raw: string,
  mimeType: string,
  thinkingLevel: GeminiThinkingLevel = 'high',
  autoFallbackFree = true
): Promise<PlateVisionResult> {
  const prompt = `Jesteś precyzyjnym dietetykiem sportowym. Przeanalizuj zdjęcie posiłku na talerzu/w pudełku i oszacuj składniki, gramaturę oraz makroskładniki.
Zwróć WYŁĄCZNIE poprawny obiekt JSON w języku polskim dokładnie o strukturze:
{
  "mealName": "Krótka nazwa posiłku po polsku",
  "totalGrams": 450,
  "totalKcal": 620,
  "totalProtein": 48,
  "totalCarbs": 65,
  "totalFat": 16,
  "confidenceNote": "Krótki komentarz dietetyczny (1 zdanie pod redukcję)",
  "ingredients": [
    { "name": "Pierś z kurczaka pieczona", "grams": 180, "kcal": 270, "protein": 42, "carbs": 0, "fat": 6 }
  ]
}`;

  return callGeminiJson<PlateVisionResult>(
    apiKey,
    model,
    [
      { text: prompt },
      { inline_data: { mime_type: mimeType, data: base64Raw } },
    ],
    thinkingLevel,
    autoFallbackFree
  );
}

export interface QuickAiRecipe {
  title: string;
  prepMinutes: number;
  ingredientsSummary: string;
  stepsShort: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export async function generateRemainingMacroRecipes(
  apiKey: string,
  model: string,
  remainingKcal: number,
  remainingProtein: number,
  remainingCarbs: number,
  remainingFat: number,
  isLateShift: boolean,
  thinkingLevel: GeminiThinkingLevel = 'medium',
  autoFallbackFree = true
): Promise<{ recipes: QuickAiRecipe[] }> {
  const targetKcal = Math.max(180, Math.round(remainingKcal));
  const targetProt = Math.max(25, Math.round(remainingProtein));

  const prompt = `Użytkownik jest na redukcji i rzeźbie (waga startowa 108 kg -> rekompozycja).
Do końca dnia zostało mu: ${targetKcal} kcal oraz ${targetProt} g białka (orientacyjnie ${Math.max(
    10,
    Math.round(remainingCarbs)
  )}g węgli i ${Math.max(5, Math.round(remainingFat))}g tłuszczu).
Kontekst: ${
    isLateShift
      ? 'Wrócił po zmianie 11,5h w salonie po godz. 21:45 — potrzebuje ultra szybkiej kolacji w max 5 minut.'
      : 'Potrzebuje szybkiego posiłku w 5 minut z prostych produktów z Biedronki/Żabki/lodówki (skyr, twaróg, jajka, WPC, tortilla, tuńczyk, indyk, mozzarella light, płatki owsiane).'
  }
Wygeneruj 3 konkretne, pyszne przepisy na 5 minut idealnie trafiające w ok. ${targetKcal} kcal i ${targetProt}g białka.
Zwróć WYŁĄCZNIE JSON o strukturze:
{
  "recipes": [
    {
      "title": "Nazwa posiłku",
      "prepMinutes": 5,
      "ingredientsSummary": "Dokładne składniki z gramaturą",
      "stepsShort": "Krótka instrukcja w 2 zdaniach",
      "grams": 380,
      "kcal": ${targetKcal},
      "protein": ${targetProt},
      "carbs": 35,
      "fat": 12
    }
  ]
}`;

  return callGeminiJson<{ recipes: QuickAiRecipe[] }>(
    apiKey,
    model,
    [{ text: prompt }],
    thinkingLevel,
    autoFallbackFree
  );
}

export interface BiaOcrResult {
  date?: string;
  weightKg: number;
  skeletalMuscleKg?: number;
  bodyFatPercent?: number;
  bodyFatMassKg?: number;
  bodyWaterKg?: number;
  bmrKcal?: number;
  summaryNote: string;
}

export async function extractBiaFromScreenshot(
  apiKey: string,
  model: string,
  base64Raw: string,
  mimeType: string,
  thinkingLevel: GeminiThinkingLevel = 'high',
  autoFallbackFree = true
): Promise<BiaOcrResult> {
  const prompt = `Odczytaj dane pomiaru składu ciała BIA ze zrzutu ekranu Samsung Health / Galaxy Watch Ultra (lub wagi analitycznej).
Wyciągnij liczby (jako number z kropką dziesiętną):
- weightKg: Waga / Masa ciała (kg)
- skeletalMuscleKg: Mięśnie szkieletowe / Masa mięśni szkieletowych (kg)
- bodyFatPercent: Tkanka tłuszczowa (%)
- bodyFatMassKg: Masa tkanki tłuszczowej (kg)
- bodyWaterKg: Woda w organizmie (kg)
- bmrKcal: Podstawowa przemiana materii BMR (kcal)
- date: Data pomiaru w formacie YYYY-MM-DD jeśli widoczna na ekranie, w przeciwnym razie null.
Zwróć WYŁĄCZNIE JSON:
{
  "date": "2026-12-01",
  "weightKg": 106.8,
  "skeletalMuscleKg": 44.3,
  "bodyFatPercent": 26.8,
  "bodyFatMassKg": 28.6,
  "bodyWaterKg": 57.4,
  "bmrKcal": 2195,
  "summaryNote": "Krótki wniosek w 1 zdaniu po polsku"
}`;

  return callGeminiJson<BiaOcrResult>(
    apiKey,
    model,
    [
      { text: prompt },
      { inline_data: { mime_type: mimeType, data: base64Raw } },
    ],
    thinkingLevel,
    autoFallbackFree
  );
}

export interface AiCoachResponse {
  headline: string;
  focusPoints: string[];
  warmupCue: string;
  finisherStrategy: string;
}

export async function getAiWorkoutCoachAdvice(
  apiKey: string,
  model: string,
  dayTitle: string,
  recentTonnages: string,
  proteinYesterday: number,
  currentWeight: number,
  thinkingLevel: GeminiThinkingLevel = 'medium',
  autoFallbackFree = true
): Promise<AiCoachResponse> {
  const prompt = `Jesteś elitarnym trenerem przygotowania motorycznego i sylwetkowego.
Zawodnik (${currentWeight} kg, 180 cm, cel: redukcja + rzeźba, pracuje w systemie zmian 11,5h, a trenuje 3x/tydz. w dni wolne) odpala dzisiaj: "${dayTitle}".
Ostatnie tonaże sesji: ${recentTonnages || 'początek cyklu'}. Białko z ostatniego dnia: ${proteinYesterday}g (cel 190g).
Daj krótką, konkretną odprawę przedtreningową w JSON po polsku:
{
  "headline": "Mocne hasło przewodnie na dzisiejszą sesję",
  "focusPoints": ["Wskazówka 1 pod podwójną progresję", "Wskazówka 2 pod kontrolę tempa 3s", "Wskazówka 3 pod regenerację"],
  "warmupCue": "Konkretna wskazówka rozgrzewkowa na dziś (1 zdanie)",
  "finisherStrategy": "Jak rozegrać dzisiejszy finiszer (Drop-set / Core / HIIT)"
}`;

  return callGeminiJson<AiCoachResponse>(
    apiKey,
    model,
    [{ text: prompt }],
    thinkingLevel,
    autoFallbackFree
  );
}

export async function testGeminiConnection(
  apiKey: string,
  model: string,
  thinkingLevel: GeminiThinkingLevel = 'low',
  autoFallbackFree = false
): Promise<string> {
  const chosen = (model || 'gemini-4-hydrogen').trim();
  const res = await callGeminiJson<{ status: string; message: string }>(
    apiKey,
    chosen,
    [
      {
        text: `Odpowiedz wyłącznie w JSON: {"status":"OK","message":"Połączenie z ${chosen} aktywne! Najmocniejszy darmowy silnik AI gotowy."}`,
      },
    ],
    thinkingLevel,
    autoFallbackFree
  );
  return res.message || `Połączenie z ${chosen} aktywne!`;
}
