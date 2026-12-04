import type {
  ExerciseTemplate,
  WorkoutDayId,
  WorkoutSession,
} from '../types/app';

export interface WorkoutDayMeta {
  id: WorkoutDayId;
  title: string;
  subtitle: string;
  focusBadge: string;
  estimatedMinutes: number;
}

export const WORKOUT_DAYS_META: Record<WorkoutDayId, WorkoutDayMeta> = {
  A: {
    id: 'A',
    title: 'Dzień A — Mocna Góra',
    subtitle: 'Siła klatki, grubość i szerokość pleców, barki 3D + superseria ramion',
    focusBadge: 'GÓRA SIŁA + DROP-SET',
    estimatedMinutes: 65,
  },
  B: {
    id: 'B',
    title: 'Dzień B — Ciężki Dół + Korpus',
    subtitle: 'Fundament nóg, taśma tylna (RDL), łydki z pauzą i stalowy brzuch',
    focusBadge: 'NOGI + CORE',
    estimatedMinutes: 65,
  },
  C: {
    id: 'C',
    title: 'Dzień C — Full Body pod rzeźbę',
    subtitle: 'Gęstość mięśniowa całego ciała, spacer farmera i palenie tłuszczu HIIT',
    focusBadge: 'FBW RZEŹBA + HIIT 8×',
    estimatedMinutes: 70,
  },
};

export const WORKOUT_TEMPLATES: ExerciseTemplate[] = [
  // ===================== DZIEŃ A — MOCNA GÓRA =====================
  {
    id: 'a1_bench',
    dayId: 'A',
    order: 1,
    name: 'Wyciskanie sztangi lub ciężkich hantli na ławce poziomej',
    setsCount: 4,
    minReps: 6,
    maxReps: 10,
    repUnit: 'powt.',
    tempo: '3-0-1-0 (3s w dół)',
    restSeconds: 90,
    isMainLift: true,
    muscleGroup: 'Klatka',
    secondaryMuscles: ['Triceps', 'Barki'],
    coachingTip: 'Ściągnij łopatki w dół i do siebie, kontroluj opuszczanie przez pełne 3 sekundy, stopy wbij mocno w podłogę.',
    alternatives: [
      { id: 'alt_db_flat', name: 'Wyciskanie ciężkich hantli na ławce poziomej', equipmentNote: 'Większy zakres ruchu dla klatki' },
      { id: 'alt_hammer_flat', name: 'Wyciskanie na maszynie Hammer Strength siedząc', equipmentNote: 'Gdy wszystkie ławki są zajęte' },
    ],
  },
  {
    id: 'a2_row',
    dayId: 'A',
    order: 2,
    name: 'Wiosłowanie sztangą w opadzie lub ciężkim hantlem',
    setsCount: 4,
    minReps: 8,
    maxReps: 10,
    repUnit: 'powt./str.',
    tempo: '2-0-1-1 (1s spięcia)',
    restSeconds: 90,
    isMainLift: true,
    muscleGroup: 'Plecy',
    secondaryMuscles: ['Biceps'],
    coachingTip: 'Prowadź łokieć blisko biodra, zatrzymaj ruch na pełną 1 sekundę mocnego spięcia w górze bez szarpania tułowiem.',
    alternatives: [
      { id: 'alt_tbar', name: 'Wiosłowanie półsztangą (T-Bar) z podparciem klatki', equipmentNote: 'Odciąża dół pleców' },
      { id: 'alt_cable_row', name: 'Przyciąganie uchwytu V wyciągu dolnego siedząc', equipmentNote: 'Stałe napięcie mięśni grzbietu' },
    ],
  },
  {
    id: 'a3_ohp',
    dayId: 'A',
    order: 3,
    name: 'Wyciskanie hantli nad głowę siedząc',
    setsCount: 3,
    minReps: 8,
    maxReps: 12,
    repUnit: 'powt.',
    tempo: '2-0-1-0',
    restSeconds: 90,
    isMainLift: true,
    muscleGroup: 'Barki',
    secondaryMuscles: ['Triceps'],
    coachingTip: 'Ustaw oparcie ławki na ok. 75–80°, łokcie lekko przed linią tułowia (płaszczyzna łopatki) dla zdrowia barków.',
    alternatives: [
      { id: 'alt_shoulder_press_machine', name: 'Wyciskanie na maszynie na barki siedząc', equipmentNote: 'Stabilny tor ruchu' },
      { id: 'alt_barbell_ohp', name: 'Żołnierskie wyciskanie sztangi stojąc (OHP)', equipmentNote: 'Większa praca korpusu' },
    ],
  },
  {
    id: 'a4_lat_pulldown',
    dayId: 'A',
    order: 4,
    name: 'Ściąganie drążka wyciągu szeroko / podciąganie',
    setsCount: 3,
    minReps: 8,
    maxReps: 12,
    repUnit: 'powt.',
    tempo: '2-0-1-1',
    restSeconds: 60,
    isMainLift: false,
    muscleGroup: 'Plecy',
    secondaryMuscles: ['Biceps'],
    coachingTip: 'Inicjuj ruch depresją łopatek, ciągnij drążek w stronę górnej części klatki myśląc o łokciach idących w dół.',
    alternatives: [
      { id: 'alt_neutral_pulldown', name: 'Ściąganie drążka chwytem neutralnym (MAG Grip)', equipmentNote: 'Mocniejsze rozciągnięcie najszerszego' },
      { id: 'alt_assisted_pullup', name: 'Podciąganie na drążku z gumą oporową / maszyną', equipmentNote: 'Klasyczna budowa V-taper' },
    ],
  },
  {
    id: 'a5_biceps_ss',
    dayId: 'A',
    order: 5,
    name: 'Superseria 5A: Uginanie ramion ze sztangą łamaną / hantlami',
    setsCount: 3,
    minReps: 10,
    maxReps: 12,
    repUnit: 'powt.',
    tempo: '2-0-1-1',
    restSeconds: 15,
    isMainLift: false,
    muscleGroup: 'Biceps',
    supersetGroup: 'Superseria Ramion (5A + 5B)',
    coachingTip: 'Wykonaj serię na biceps i od razu przejdź do tricepsu (5B). Dopiero po 5B odpocznij 60 sekund.',
    alternatives: [
      { id: 'alt_incline_curl', name: 'Uginanie hantli na ławce skośnej 45°', equipmentNote: 'Maksymalne rozciągnięcie głowy długiej' },
      { id: 'alt_cable_curl', name: 'Uginanie ramion z drążkiem wyciągu dolnego', equipmentNote: 'Stałe napięcie w całym zakresie' },
    ],
  },
  {
    id: 'a5_triceps_ss',
    dayId: 'A',
    order: 6,
    name: 'Superseria 5B: Wyciskanie francuskie / prostowanie na wyciągu',
    setsCount: 3,
    minReps: 12,
    maxReps: 15,
    repUnit: 'powt.',
    tempo: '2-0-1-1',
    restSeconds: 60,
    isMainLift: false,
    muscleGroup: 'Triceps',
    supersetGroup: 'Superseria Ramion (5A + 5B)',
    coachingTip: 'Zablokuj łokcie w jednej pozycji, na dole wyciągu rozdziel sznur na zewnątrz i dopnij triceps na 1s.',
    alternatives: [
      { id: 'alt_overhead_rope', name: 'Prostowanie ramion ze sznurem zza głowy na wyciągu', equipmentNote: 'Priorytet głowy długiej tricepsu' },
    ],
  },
  {
    id: 'a6_lateral_dropset',
    dayId: 'A',
    order: 7,
    name: 'Finisz barki: Wznosy hantli bokiem — Drop-Set 20-15-10',
    setsCount: 3,
    minReps: 10,
    maxReps: 20,
    repUnit: 'powt.',
    tempo: 'Kontrolowane bez bujania',
    restSeconds: 60,
    isMainLift: false,
    muscleGroup: 'Barki',
    finisherType: 'DROPSET_20_15_10',
    coachingTip: 'Seria 1: ciężar na 20 powt. -> natychmiast zrzuć ciężar o ~25% i zrób 15 powt. -> zrzuć kolejny raz i dobij 10 powt. z 1s zatrzymaniem!',
    alternatives: [
      { id: 'alt_cable_lat', name: 'Wznosy bokiem z linką wyciągu dolnego (Drop-Set na stosie)', equipmentNote: 'Błyskawiczna zmiana szpilki w stosie!' },
    ],
  },

  // ===================== DZIEŃ B — CIĘŻKI DÓŁ + KORPUS =====================
  {
    id: 'b1_squat',
    dayId: 'B',
    order: 1,
    name: 'Przysiady ze sztangą / Hack Squat / Goblet Squat',
    setsCount: 4,
    minReps: 6,
    maxReps: 10,
    repUnit: 'powt.',
    tempo: '3-0-1-0 (3s w dół)',
    restSeconds: 90,
    isMainLift: true,
    muscleGroup: 'Czworogłowe',
    secondaryMuscles: ['Dwugłowe / Pośladki', 'Brzuch / Core'],
    coachingTip: 'Nabierz powietrza w brzuch (bracing 360°) przed każdym powtórzeniem, schodź 3 sekundy w dół pełnym zakresem, kolana w linii palców stóp.',
    alternatives: [
      { id: 'alt_hack_squat', name: 'Hack Squat na maszynie', equipmentNote: 'Bezpieczniejszy dla kręgosłupa lędźwiowego' },
      { id: 'alt_pendulum', name: 'Przysiad na maszynie Pendulum / Suwnica Smitha', equipmentNote: 'Maksymalna izolacja czworogłowych' },
    ],
  },
  {
    id: 'b2_rdl',
    dayId: 'B',
    order: 2,
    name: 'Rumuński martwy ciąg (RDL) ze sztangą lub hantlami',
    setsCount: 4,
    minReps: 8,
    maxReps: 10,
    repUnit: 'powt.',
    tempo: '3-1-1-0',
    restSeconds: 90,
    isMainLift: true,
    muscleGroup: 'Dwugłowe / Pośladki',
    secondaryMuscles: ['Plecy'],
    coachingTip: 'Cofaj biodro daleko w tył jakbyś chciał zamknąć nim drzwi, prowadź gryf po udach i zatrzymaj ruch gdy biodro przestaje się cofać.',
    alternatives: [
      { id: 'alt_db_rdl', name: 'RDL z ciężkimi hantlami (paski treningowe)', equipmentNote: 'Bardzo naturalny tor prowadzenia' },
      { id: 'alt_hip_thrust', name: 'Hip Thrust ze sztangą / na maszynie', equipmentNote: 'Gdy prostowniki są zmęczone po zmianach stojących' },
    ],
  },
  {
    id: 'b3_lunges',
    dayId: 'B',
    order: 3,
    name: 'Wykroki chodzone lub zakroki z obciążeniem',
    setsCount: 3,
    minReps: 10,
    maxReps: 12,
    repUnit: 'powt./str.',
    tempo: '2-0-1-0',
    restSeconds: 75,
    isMainLift: false,
    muscleGroup: 'Czworogłowe',
    secondaryMuscles: ['Dwugłowe / Pośladki'],
    coachingTip: 'Lekko pochyl tułów w przód, odpychaj się z całej stopy nogi wykrocznej. Zakroki w miejscu dają lepszą kontrolę kolana.',
    alternatives: [
      { id: 'alt_split_squat', name: 'Przysiad wykroczny w miejscu z hantlami', equipmentNote: 'Nie wymaga długiego korytarza na siłowni' },
    ],
  },
  {
    id: 'b4_leg_curl',
    dayId: 'B',
    order: 4,
    name: 'Uginanie nóg leżąc lub siedząc na maszynie',
    setsCount: 3,
    minReps: 12,
    maxReps: 15,
    repUnit: 'powt.',
    tempo: '2-0-1-1',
    restSeconds: 60,
    isMainLift: false,
    muscleGroup: 'Dwugłowe / Pośladki',
    coachingTip: 'Wbij biodra mocno w tapicerkę (nie odrywaj pośladków przy uginaniu), przytrzymaj 1s w pełnym zgięciu.',
    alternatives: [
      { id: 'alt_seated_curl', name: 'Uginanie nóg siedząc (Seated Leg Curl)', equipmentNote: 'Jeszcze mocniejsze rozciągnięcie dwugłowych' },
    ],
  },
  {
    id: 'b5_calves',
    dayId: 'B',
    order: 5,
    name: 'Wspięcia na palce stojąc',
    setsCount: 4,
    minReps: 12,
    maxReps: 15,
    repUnit: 'powt.',
    tempo: '2-2-1-2 (pauza 2s góra/dół)',
    restSeconds: 60,
    isMainLift: false,
    muscleGroup: 'Łydki',
    coachingTip: 'Zero sprężynowania ścięgnem Achillesa! Pełne 2 sekundy rozciągnięcia na dole i 2 sekundy maksymalnego wspięcia na dużym palcu.',
    alternatives: [
      { id: 'alt_legpress_calves', name: 'Wypychanie palcami na suwnicy (Leg Press Calf Raise)', equipmentNote: 'Gdy brak maszyny do wspięć stojąc' },
    ],
  },
  {
    id: 'b6_abs_raise',
    dayId: 'B',
    order: 6,
    name: 'Blok brzucha 6A: Unoszenie nóg w zwisie / Allahy na wyciągu',
    setsCount: 3,
    minReps: 12,
    maxReps: 15,
    repUnit: 'powt.',
    tempo: '2-0-1-1',
    restSeconds: 15,
    isMainLift: false,
    muscleGroup: 'Brzuch / Core',
    supersetGroup: 'Blok Brzucha (3 rundy: 6A + 6B)',
    coachingTip: 'Podwijaj miednicę do mostka (ruch kręgosłupa, a nie tylko zginaczy bioder). Po serii od razu przejdź do Planka!',
    alternatives: [
      { id: 'alt_ab_wheel', name: 'Kółko gimnastyczne (Ab Wheel Rollout)', equipmentNote: 'Brutalne wzmocnienie anty-wyprostne' },
    ],
  },
  {
    id: 'b6_plank',
    dayId: 'B',
    order: 7,
    name: 'Blok brzucha 6B: Plank izometryczny (RKC Plank)',
    setsCount: 3,
    minReps: 30,
    maxReps: 60,
    repUnit: 'sek.',
    tempo: 'Izometria 30–60s',
    restSeconds: 60,
    isMainLift: false,
    muscleGroup: 'Brzuch / Core',
    supersetGroup: 'Blok Brzucha (3 rundy: 6A + 6B)',
    finisherType: 'PLANK_CORE',
    coachingTip: 'Napnij mocno pośladki, uda i przyciągaj izometrycznie łokcie w stronę palców stóp. Wpisz czas w sekundach w pole powtórzeń!',
    alternatives: [
      { id: 'alt_deadbug', name: 'Dead Bug z hantlem / talerzem (powolny)', equipmentNote: 'Świetna kontrola dolnego brzucha' },
    ],
  },

  // ===================== DZIEŃ C — FULL BODY POD RZEŹBĘ =====================
  {
    id: 'c1_incline_db',
    dayId: 'C',
    order: 1,
    name: 'Wyciskanie hantli na ławce skośnej dodatniej (30°)',
    setsCount: 4,
    minReps: 8,
    maxReps: 12,
    repUnit: 'powt.',
    tempo: '3-0-1-0',
    restSeconds: 90,
    isMainLift: true,
    muscleGroup: 'Klatka',
    secondaryMuscles: ['Barki', 'Triceps'],
    coachingTip: 'Skos 30° (drugi ząbek ławki) idealnie buduje górę klatki bez przeciążania przedniego aktonu barków.',
    alternatives: [
      { id: 'alt_incline_smith', name: 'Wyciskanie na skosie dodatnim na maszynie Smitha', equipmentNote: 'Wysoka stabilność przy upadku mięśniowym' },
    ],
  },
  {
    id: 'c2_one_arm_row',
    dayId: 'C',
    order: 2,
    name: 'Wiosłowanie jednorącz na maszynie lub hantlem w podparciu',
    setsCount: 4,
    minReps: 10,
    maxReps: 12,
    repUnit: 'powt./str.',
    tempo: '2-0-1-1',
    restSeconds: 75,
    isMainLift: true,
    muscleGroup: 'Plecy',
    secondaryMuscles: ['Biceps'],
    coachingTip: 'Pozwól łopatce mocno rozciągnąć się na dole, a następnie ciągnij po łuku w stronę biodra.',
    alternatives: [
      { id: 'alt_chest_supported_row', name: 'Wiosłowanie oburącz leżąc na ławce skośnej (Seal Row)', equipmentNote: 'Zero bujania, 100% pracy pleców' },
    ],
  },
  {
    id: 'c3_legpress_bulgarian',
    dayId: 'C',
    order: 3,
    name: 'Wypychanie nóg na suwnicy (Leg Press) lub przysiady bułgarskie',
    setsCount: 3,
    minReps: 10,
    maxReps: 12,
    repUnit: 'powt./str.',
    tempo: '3-0-1-0',
    restSeconds: 90,
    isMainLift: true,
    muscleGroup: 'Czworogłowe',
    secondaryMuscles: ['Dwugłowe / Pośladki'],
    coachingTip: 'Na suwnicy nie blokuj kolan do przeprostu na górze i pilnuj, by dół pleców cały czas przylegał do oparcia.',
    alternatives: [
      { id: 'alt_bulgarian', name: 'Przysiady bułgarskie z hantlami', equipmentNote: 'Kapitalna rzeźba ud i pośladków' },
    ],
  },
  {
    id: 'c4_ss_lat',
    dayId: 'C',
    order: 4,
    name: 'Superseria 4A: Wznosy hantli bokiem',
    setsCount: 3,
    minReps: 12,
    maxReps: 15,
    repUnit: 'powt.',
    tempo: '2-0-1-1',
    restSeconds: 15,
    isMainLift: false,
    muscleGroup: 'Barki',
    supersetGroup: 'Superseria Barki 3D (4A + 4B)',
    coachingTip: 'Prowadź ruch łokciem lekko przed linią ciała, mały palec nie wyżej niż kciuk. Od razu przejdź do 4B!',
    alternatives: [
      { id: 'alt_machine_lat', name: 'Wznosy bokiem na maszynie (Lateral Raise Machine)', equipmentNote: 'Stałe napięcie bocznego aktonu' },
    ],
  },
  {
    id: 'c4_ss_rear',
    dayId: 'C',
    order: 5,
    name: 'Superseria 4B: Odwrotne rozpiętki (maszyna Butterfly / hantle)',
    setsCount: 3,
    minReps: 12,
    maxReps: 15,
    repUnit: 'powt.',
    tempo: '2-0-1-1',
    restSeconds: 60,
    isMainLift: false,
    muscleGroup: 'Barki',
    secondaryMuscles: ['Plecy'],
    supersetGroup: 'Superseria Barki 3D (4A + 4B)',
    coachingTip: 'Nie ściągaj mocno łopatek na starcie — otwieraj ramiona szeroko na zewnątrz, by zapracował tylny akton barku.',
    alternatives: [
      { id: 'alt_face_pull', name: 'Face Pull ze sznurem na wyciągu górnym', equipmentNote: 'Zdrowe stożki rotatorów i postawa w pracy' },
    ],
  },
  {
    id: 'c5_farmers_walk',
    dayId: 'C',
    order: 6,
    name: 'Spacer farmera z ciężkimi hantlami / Trap Barem',
    setsCount: 4,
    minReps: 30,
    maxReps: 40,
    repUnit: 'm',
    tempo: 'Dynamiczny marsz, dumna sylwetka',
    restSeconds: 75,
    isMainLift: false,
    muscleGroup: 'Brzuch / Core',
    secondaryMuscles: ['Plecy', 'Barki'],
    coachingTip: 'Wpisz ciężar 1 hantla (lub łączny) w kg oraz dystans w metrach (30–40m). Ściągnij barki, napnij brzuch i idź równym krokiem!',
    alternatives: [
      { id: 'alt_suitcase_carry', name: 'Spacer walizkowy jednorącz (Suitcase Carry)', equipmentNote: 'Jeszcze mocniejsza praca skosów brzucha' },
    ],
  },
  {
    id: 'c6_hiit',
    dayId: 'C',
    order: 7,
    name: 'Finisz metaboliczny: HIIT 40s pracy / 20s przerwy × 8 rund',
    setsCount: 1,
    minReps: 8,
    maxReps: 8,
    repUnit: 'powt.',
    tempo: '40s ogień / 20s tlen (8 min)',
    restSeconds: 60,
    isMainLift: false,
    muscleGroup: 'Brzuch / Core',
    finisherType: 'HIIT_40_20_8',
    coachingTip: 'Wybierz AirBike, ergometr wioślarski, liny (Battle Ropes) lub bieg pod górę. Odpal wbudowany Timer HIIT poniżej!',
    alternatives: [
      { id: 'alt_sled_push', name: 'Pchanie sań (Prowler Sled) 8 odcinków co minutę', equipmentNote: 'Zero bólu mięśniowego DOMS, czyste spalanie' },
    ],
  },
];

export interface GhostStatSuggestion {
  hasHistory: boolean;
  lastSummary: string; // e.g. "Ostatnio: 80kg × 8"
  targetSummary: string; // e.g. "Cel: 80kg × 9 lub 82.5kg × 8"
  suggestedWeight: number;
  suggestedReps: number;
  placeholderWeight: string;
  placeholderReps: string;
  bestHistoricalE1RM: number;
}

export function calculateE1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function computeGhostStatForSet(
  template: ExerciseTemplate,
  setIndex: number,
  sessions: WorkoutSession[]
): GhostStatSuggestion {
  const matchingSessions = sessions
    .filter((s) => s.exercises.some((ex) => ex.exerciseId === template.id))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  let bestHistoricalE1RM = 0;
  for (const s of matchingSessions) {
    const ex = s.exercises.find((e) => e.exerciseId === template.id);
    if (!ex) continue;
    for (const st of ex.sets) {
      if (st.completed && st.weightKg > 0 && st.reps > 0) {
        const e1rm = calculateE1RM(st.weightKg, st.reps);
        if (e1rm > bestHistoricalE1RM) bestHistoricalE1RM = e1rm;
      }
    }
  }

  const latestSession = matchingSessions[0];
  const latestEx = latestSession?.exercises.find((e) => e.exerciseId === template.id);
  const refSet =
    latestEx?.sets[setIndex] ||
    (latestEx?.sets.length ? latestEx.sets[latestEx.sets.length - 1] : undefined);

  if (!refSet || (refSet.weightKg === 0 && refSet.reps === 0)) {
    return {
      hasHistory: false,
      lastSummary: 'Brak zapisu bazowego',
      targetSummary: `Cel: dobierz ciężar na ${template.minReps}–${template.maxReps} ${template.repUnit || 'powt.'} (RIR 1–2)`,
      suggestedWeight: 0,
      suggestedReps: template.minReps,
      placeholderWeight: 'kg',
      placeholderReps: `${template.minReps}`,
      bestHistoricalE1RM,
    };
  }

  const lastW = refSet.weightKg;
  const lastR = refSet.reps;
  const increment = lastW >= 40 ? 2.5 : lastW > 0 ? 1 : 0;

  if (lastW === 0) {
    // Bodyweight / Timed exercise (e.g. Plank or HIIT)
    const nextR = Math.min(template.maxReps, lastR + (template.repUnit === 'sek.' ? 5 : 1));
    return {
      hasHistory: true,
      lastSummary: `Ostatnio: ${lastR} ${template.repUnit || 'powt.'}`,
      targetSummary: `Cel: ${nextR} ${template.repUnit || 'powt.'}`,
      suggestedWeight: 0,
      suggestedReps: nextR,
      placeholderWeight: '0',
      placeholderReps: String(lastR),
      bestHistoricalE1RM,
    };
  }

  if (lastR >= template.maxReps) {
    const nextW = Math.round((lastW + increment) * 10) / 10;
    const resetR = Math.max(template.minReps, template.maxReps - 2);
    return {
      hasHistory: true,
      lastSummary: `Ostatnio: ${lastW}kg × ${lastR}`,
      targetSummary: `Cel PROGRES: ${nextW}kg × ${resetR} (+${increment}kg!)`,
      suggestedWeight: nextW,
      suggestedReps: resetR,
      placeholderWeight: String(lastW),
      placeholderReps: String(lastR),
      bestHistoricalE1RM,
    };
  }

  const nextR = lastR + 1;
  const altW = Math.round((lastW + increment) * 10) / 10;
  return {
    hasHistory: true,
    lastSummary: `Ostatnio: ${lastW}kg × ${lastR}`,
    targetSummary: `Cel: ${lastW}kg × ${nextR} lub ${altW}kg × ${Math.max(template.minReps, lastR - 1)}`,
    suggestedWeight: lastW,
    suggestedReps: nextR,
    placeholderWeight: String(lastW),
    placeholderReps: String(lastR),
    bestHistoricalE1RM,
  };
}

export interface PlateBreakdown {
  barWeight: number;
  perSide: { plate: number; count: number; color: string }[];
  achievableTotal: number;
}

export function calculateOlympicPlates(totalWeightKg: number, barWeight = 20): PlateBreakdown {
  const available = [
    { plate: 25, color: '#ef4444' },
    { plate: 20, color: '#3b82f6' },
    { plate: 15, color: '#eab308' },
    { plate: 10, color: '#10b981' },
    { plate: 5, color: '#f8fafc' },
    { plate: 2.5, color: '#ff7900' },
    { plate: 1.25, color: '#a1a1aa' },
  ];

  if (totalWeightKg <= barWeight) {
    return { barWeight, perSide: [], achievableTotal: barWeight };
  }

  let remSide = (totalWeightKg - barWeight) / 2;
  const perSide: { plate: number; count: number; color: string }[] = [];

  for (const item of available) {
    const count = Math.floor((remSide + 0.001) / item.plate);
    if (count > 0) {
      perSide.push({ plate: item.plate, count, color: item.color });
      remSide -= count * item.plate;
    }
  }

  const sideSum = perSide.reduce((acc, p) => acc + p.plate * p.count, 0);
  return {
    barWeight,
    perSide,
    achievableTotal: barWeight + sideSum * 2,
  };
}

export function generateWarmupRamp(workingWeightKg: number): { label: string; weight: number; reps: string; rest: string }[] {
  if (workingWeightKg <= 25) {
    return [{ label: 'Seria wstępna', weight: Math.max(10, Math.round(workingWeightKg * 0.6)), reps: '12 powt.', rest: '45s' }];
  }
  const round25 = (val: number) => Math.max(20, Math.round(val / 2.5) * 2.5);
  return [
    { label: 'Rozgrzewka 1 (Pusty gryf / stawy)', weight: 20, reps: '12 powt.', rest: '45s' },
    { label: 'Rozgrzewka 2 (~50% ciężaru)', weight: round25(workingWeightKg * 0.5), reps: '8 powt.', rest: '60s' },
    { label: 'Rozgrzewka 3 (~70% ciężaru)', weight: round25(workingWeightKg * 0.72), reps: '4 powt.', rest: '75s' },
    { label: 'Aktywacja CUN (~88% ciężaru)', weight: round25(workingWeightKg * 0.88), reps: '2 powt.', rest: '90s' },
  ];
}

/**
 * Provides realistic baseline reference workouts (from the week prior) so Ghost Stats
 * immediately show "Ostatnio: 80kg × 8 | Cel: 80kg × 9 lub 82.5kg × 7" on first launch!
 */
export function createSeedBaselineSessions(): WorkoutSession[] {
  return [
    {
      id: 'seed_session_a',
      date: '2026-11-22',
      timestamp: '2026-11-22T15:00:00.000Z',
      dayId: 'A',
      dayTitle: 'Dzień A — Mocna Góra (Baza odniesienia)',
      durationMinutes: 64,
      totalTonnageKg: 8740,
      completedSets: 23,
      prCount: 0,
      isBaselineSeed: true,
      exercises: [
        {
          exerciseId: 'a1_bench',
          exerciseName: 'Wyciskanie sztangi lub ciężkich hantli na ławce poziomej',
          muscleGroup: 'Klatka',
          sets: [
            { setNumber: 1, weightKg: 80, reps: 8, rir: 2, completed: true },
            { setNumber: 2, weightKg: 80, reps: 8, rir: 1, completed: true },
            { setNumber: 3, weightKg: 80, reps: 7, rir: 1, completed: true },
            { setNumber: 4, weightKg: 77.5, reps: 8, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'a2_row',
          exerciseName: 'Wiosłowanie sztangą w opadzie lub ciężkim hantlem',
          muscleGroup: 'Plecy',
          sets: [
            { setNumber: 1, weightKg: 75, reps: 9, rir: 2, completed: true },
            { setNumber: 2, weightKg: 75, reps: 9, rir: 1, completed: true },
            { setNumber: 3, weightKg: 75, reps: 8, rir: 1, completed: true },
            { setNumber: 4, weightKg: 75, reps: 8, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'a3_ohp',
          exerciseName: 'Wyciskanie hantli nad głowę siedząc',
          muscleGroup: 'Barki',
          sets: [
            { setNumber: 1, weightKg: 26, reps: 10, rir: 2, completed: true },
            { setNumber: 2, weightKg: 26, reps: 9, rir: 1, completed: true },
            { setNumber: 3, weightKg: 26, reps: 8, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'a4_lat_pulldown',
          exerciseName: 'Ściąganie drążka wyciągu szeroko / podciąganie',
          muscleGroup: 'Plecy',
          sets: [
            { setNumber: 1, weightKg: 65, reps: 10, rir: 2, completed: true },
            { setNumber: 2, weightKg: 65, reps: 10, rir: 1, completed: true },
            { setNumber: 3, weightKg: 65, reps: 9, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'a5_biceps_ss',
          exerciseName: 'Superseria 5A: Uginanie ramion ze sztangą łamaną / hantlami',
          muscleGroup: 'Biceps',
          sets: [
            { setNumber: 1, weightKg: 35, reps: 11, rir: 1, completed: true },
            { setNumber: 2, weightKg: 35, reps: 10, rir: 1, completed: true },
            { setNumber: 3, weightKg: 32.5, reps: 11, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'a5_triceps_ss',
          exerciseName: 'Superseria 5B: Wyciskanie francuskie / prostowanie na wyciągu',
          muscleGroup: 'Triceps',
          sets: [
            { setNumber: 1, weightKg: 30, reps: 14, rir: 1, completed: true },
            { setNumber: 2, weightKg: 30, reps: 13, rir: 1, completed: true },
            { setNumber: 3, weightKg: 30, reps: 12, rir: 0, completed: true },
          ],
        },
        {
          exerciseId: 'a6_lateral_dropset',
          exerciseName: 'Finisz barki: Wznosy hantli bokiem — Drop-Set 20-15-10',
          muscleGroup: 'Barki',
          sets: [
            { setNumber: 1, weightKg: 12, reps: 20, rir: 0, completed: true },
            { setNumber: 2, weightKg: 9, reps: 15, rir: 0, completed: true },
            { setNumber: 3, weightKg: 6, reps: 10, rir: 0, completed: true },
          ],
        },
      ],
    },
    {
      id: 'seed_session_b',
      date: '2026-11-24',
      timestamp: '2026-11-24T15:30:00.000Z',
      dayId: 'B',
      dayTitle: 'Dzień B — Ciężki Dół + Korpus (Baza odniesienia)',
      durationMinutes: 66,
      totalTonnageKg: 10420,
      completedSets: 24,
      prCount: 0,
      isBaselineSeed: true,
      exercises: [
        {
          exerciseId: 'b1_squat',
          exerciseName: 'Przysiady ze sztangą / Hack Squat / Goblet Squat',
          muscleGroup: 'Czworogłowe',
          sets: [
            { setNumber: 1, weightKg: 100, reps: 8, rir: 2, completed: true },
            { setNumber: 2, weightKg: 100, reps: 8, rir: 1, completed: true },
            { setNumber: 3, weightKg: 100, reps: 7, rir: 1, completed: true },
            { setNumber: 4, weightKg: 95, reps: 8, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'b2_rdl',
          exerciseName: 'Rumuński martwy ciąg (RDL) ze sztangą lub hantlami',
          muscleGroup: 'Dwugłowe / Pośladki',
          sets: [
            { setNumber: 1, weightKg: 95, reps: 9, rir: 2, completed: true },
            { setNumber: 2, weightKg: 95, reps: 9, rir: 1, completed: true },
            { setNumber: 3, weightKg: 95, reps: 8, rir: 1, completed: true },
            { setNumber: 4, weightKg: 95, reps: 8, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'b3_lunges',
          exerciseName: 'Wykroki chodzone lub zakroki z obciążeniem',
          muscleGroup: 'Czworogłowe',
          sets: [
            { setNumber: 1, weightKg: 20, reps: 10, rir: 2, completed: true },
            { setNumber: 2, weightKg: 20, reps: 10, rir: 1, completed: true },
            { setNumber: 3, weightKg: 20, reps: 10, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'b4_leg_curl',
          exerciseName: 'Uginanie nóg leżąc lub siedząc na maszynie',
          muscleGroup: 'Dwugłowe / Pośladki',
          sets: [
            { setNumber: 1, weightKg: 50, reps: 13, rir: 1, completed: true },
            { setNumber: 2, weightKg: 50, reps: 12, rir: 1, completed: true },
            { setNumber: 3, weightKg: 45, reps: 14, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'b5_calves',
          exerciseName: 'Wspięcia na palce stojąc',
          muscleGroup: 'Łydki',
          sets: [
            { setNumber: 1, weightKg: 70, reps: 14, rir: 1, completed: true },
            { setNumber: 2, weightKg: 70, reps: 13, rir: 1, completed: true },
            { setNumber: 3, weightKg: 70, reps: 12, rir: 1, completed: true },
            { setNumber: 4, weightKg: 65, reps: 14, rir: 0, completed: true },
          ],
        },
        {
          exerciseId: 'b6_abs_raise',
          exerciseName: 'Blok brzucha 6A: Unoszenie nóg w zwisie / Allahy na wyciągu',
          muscleGroup: 'Brzuch / Core',
          sets: [
            { setNumber: 1, weightKg: 40, reps: 14, rir: 1, completed: true },
            { setNumber: 2, weightKg: 40, reps: 13, rir: 1, completed: true },
            { setNumber: 3, weightKg: 40, reps: 12, rir: 0, completed: true },
          ],
        },
        {
          exerciseId: 'b6_plank',
          exerciseName: 'Blok brzucha 6B: Plank izometryczny (RKC Plank)',
          muscleGroup: 'Brzuch / Core',
          sets: [
            { setNumber: 1, weightKg: 0, reps: 45, rir: 1, completed: true },
            { setNumber: 2, weightKg: 0, reps: 45, rir: 1, completed: true },
            { setNumber: 3, weightKg: 0, reps: 40, rir: 0, completed: true },
          ],
        },
      ],
    },
    {
      id: 'seed_session_c',
      date: '2026-11-26',
      timestamp: '2026-11-26T16:00:00.000Z',
      dayId: 'C',
      dayTitle: 'Dzień C — Full Body pod rzeźbę (Baza odniesienia)',
      durationMinutes: 68,
      totalTonnageKg: 9380,
      completedSets: 22,
      prCount: 0,
      hiitCompleted: true,
      isBaselineSeed: true,
      exercises: [
        {
          exerciseId: 'c1_incline_db',
          exerciseName: 'Wyciskanie hantli na ławce skośnej dodatniej (30°)',
          muscleGroup: 'Klatka',
          sets: [
            { setNumber: 1, weightKg: 30, reps: 10, rir: 2, completed: true },
            { setNumber: 2, weightKg: 30, reps: 10, rir: 1, completed: true },
            { setNumber: 3, weightKg: 30, reps: 9, rir: 1, completed: true },
            { setNumber: 4, weightKg: 28, reps: 10, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'c2_one_arm_row',
          exerciseName: 'Wiosłowanie jednorącz na maszynie lub hantlem w podparciu',
          muscleGroup: 'Plecy',
          sets: [
            { setNumber: 1, weightKg: 34, reps: 11, rir: 1, completed: true },
            { setNumber: 2, weightKg: 34, reps: 11, rir: 1, completed: true },
            { setNumber: 3, weightKg: 34, reps: 10, rir: 1, completed: true },
            { setNumber: 4, weightKg: 32, reps: 11, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'c3_legpress_bulgarian',
          exerciseName: 'Wypychanie nóg na suwnicy (Leg Press) lub przysiady bułgarskie',
          muscleGroup: 'Czworogłowe',
          sets: [
            { setNumber: 1, weightKg: 160, reps: 11, rir: 2, completed: true },
            { setNumber: 2, weightKg: 160, reps: 10, rir: 1, completed: true },
            { setNumber: 3, weightKg: 160, reps: 10, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'c4_ss_lat',
          exerciseName: 'Superseria 4A: Wznosy hantli bokiem',
          muscleGroup: 'Barki',
          sets: [
            { setNumber: 1, weightKg: 12, reps: 14, rir: 1, completed: true },
            { setNumber: 2, weightKg: 12, reps: 13, rir: 1, completed: true },
            { setNumber: 3, weightKg: 10, reps: 15, rir: 0, completed: true },
          ],
        },
        {
          exerciseId: 'c4_ss_rear',
          exerciseName: 'Superseria 4B: Odwrotne rozpiętki (maszyna Butterfly / hantle)',
          muscleGroup: 'Barki',
          sets: [
            { setNumber: 1, weightKg: 45, reps: 14, rir: 1, completed: true },
            { setNumber: 2, weightKg: 45, reps: 13, rir: 1, completed: true },
            { setNumber: 3, weightKg: 40, reps: 15, rir: 0, completed: true },
          ],
        },
        {
          exerciseId: 'c5_farmers_walk',
          exerciseName: 'Spacer farmera z ciężkimi hantlami / Trap Barem',
          muscleGroup: 'Brzuch / Core',
          sets: [
            { setNumber: 1, weightKg: 36, reps: 35, rir: 2, completed: true },
            { setNumber: 2, weightKg: 36, reps: 35, rir: 1, completed: true },
            { setNumber: 3, weightKg: 36, reps: 35, rir: 1, completed: true },
            { setNumber: 4, weightKg: 36, reps: 30, rir: 1, completed: true },
          ],
        },
        {
          exerciseId: 'c6_hiit',
          exerciseName: 'Finisz metaboliczny: HIIT 40s pracy / 20s przerwy × 8 rund',
          muscleGroup: 'Brzuch / Core',
          sets: [{ setNumber: 1, weightKg: 0, reps: 8, rir: 0, completed: true }],
        },
      ],
    },
  ];
}
