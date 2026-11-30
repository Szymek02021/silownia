import type { CustomSavedFood, MealPlanMode } from '../types/app';

export interface MealSlotDef {
  id: string;
  time: string;
  title: string;
  hint: string;
}

export const MEAL_SLOTS_BY_MODE: Record<MealPlanMode, MealSlotDef[]> = {
  WORK_11_5: [
    {
      id: 'w_0800',
      time: '08:00',
      title: 'Śniadanie przed zmianą',
      hint: 'Solidne 45–50g białka + tłuszcze/węgle złożone na stabilny cukier w salonie',
    },
    {
      id: 'w_1330',
      time: '13:30',
      title: 'Pudełko 1 — Przerwa w pracy',
      hint: 'Główny posiłek obiadowy w FA141 (~600–700 kcal, 50g+ białka)',
    },
    {
      id: 'w_1730',
      time: '17:30',
      title: 'Przekąska / Pudełko 2',
      hint: 'Szybki strzał białka w drugiej połowie zmiany (Skyr / szejk / sałatka)',
    },
    {
      id: 'w_2145',
      time: '21:45',
      title: 'Kolacja po zmianie 11,5h',
      hint: 'Sycąca kolacja regeneracyjna na dobry sen i domknięcie 190g białka',
    },
  ],
  FREE_TRAINING: [
    {
      id: 'f_0900',
      time: '09:00',
      title: 'Śniadanie',
      hint: 'Wysokobiałkowy start dnia wolnego (~45g B)',
    },
    {
      id: 'f_1230',
      time: '12:30',
      title: 'Posiłek przedtreningowy',
      hint: 'Lekkostrawne węglowodany + chude białko 90–120 min przed siłownią',
    },
    {
      id: 'f_1630',
      time: '16:30',
      title: 'Posiłek potreningowy (Rzeźba)',
      hint: 'Największa pula węgli i 50–60g białka na odbudowę glikogenu i mięśni',
    },
    {
      id: 'f_2030',
      time: '20:30',
      title: 'Kolacja / Domknięcie makro',
      hint: 'Domknięcie dziennego bilansu 2300 kcal i 190g białka',
    },
  ],
};

export interface RescueMealSet {
  id: string;
  storeBadge: string;
  name: string;
  items: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const RESCUE_11_5_SETS: RescueMealSet[] = [
  {
    id: 'res_zabka_wrap',
    storeBadge: 'Żabka • 2 min',
    name: 'Skyr pitny + Wrap z kurczakiem',
    items: 'Skyr pitny Piątnica 330g + Wrap z grillowanym kurczakiem (Szamamm)',
    grams: 540,
    kcal: 610,
    protein: 52,
    carbs: 64,
    fat: 15,
  },
  {
    id: 'res_shake_kabanos',
    storeBadge: 'Żabka / Biedronka',
    name: 'Szejk proteinowy + Kabanosy drobiowe',
    items: 'High Protein Shake 330ml (30g B) + Kabanosy drobiowe Protein 90g',
    grams: 420,
    kcal: 565,
    protein: 58,
    carbs: 18,
    fat: 29,
  },
  {
    id: 'res_salad_bun',
    storeBadge: 'Biedronka / Lidl',
    name: 'Sałatka z kurczakiem + Bułka proteinowa + Skyr',
    items: 'Sałatka Cezar/Gyros z kurczakiem (bez ciężkiego sosu) + Bułka proteinowa + Skyr 150g',
    grams: 510,
    kcal: 580,
    protein: 54,
    carbs: 42,
    fat: 20,
  },
  {
    id: 'res_twarog_fruit',
    storeBadge: 'Każdy sklep',
    name: 'Twaróg chudy + Banan + Orzechy',
    items: 'Twaróg chudy klinek 250g + Banan 120g + Garść migdałów/orzechów 15g',
    grams: 385,
    kcal: 430,
    protein: 50,
    carbs: 33,
    fat: 10,
  },
  {
    id: 'res_galeria_box',
    storeBadge: 'Galeria / Foodcourt',
    name: 'Box Kurczak z warzywami (bez frytek)',
    items: 'Mięso drobiowe z rożna 200g + surówki + sos pomidorowy/ostry zamiast majonezu',
    grams: 450,
    kcal: 530,
    protein: 55,
    carbs: 36,
    fat: 18,
  },
  {
    id: 'res_pudding_mozzarella',
    storeBadge: 'Kolacja po 21:45',
    name: 'Mozzarella Light + Pudding Proteinowy',
    items: 'Mozzarella Light 125g + pomidory + Go Active Pudding Proteinowy 200g',
    grams: 450,
    kcal: 415,
    protein: 46,
    carbs: 20,
    fat: 16,
  },
  {
    id: 'res_whey_emergency',
    storeBadge: 'Szafka w salonie FA141',
    name: 'Podwójny Szejk WPC + Jabłko',
    items: '2 miarki odżywki białkowej WPC (60g na wodzie) + duże jabłko',
    grams: 240,
    kcal: 315,
    protein: 47,
    carbs: 25,
    fat: 3,
  },
];

export const DEFAULT_CUSTOM_FOODS: CustomSavedFood[] = [
  {
    id: 'cf_chicken',
    name: 'Pierś z kurczaka (surowa waga)',
    kcalPer100g: 105,
    proteinPer100g: 22.5,
    carbsPer100g: 0,
    fatPer100g: 1.5,
    defaultGrams: 250,
  },
  {
    id: 'cf_skyr',
    barcode: '5900512321011',
    name: 'Skyr naturalny Piątnica',
    kcalPer100g: 64,
    proteinPer100g: 12,
    carbsPer100g: 4.1,
    fatPer100g: 0,
    defaultGrams: 150,
  },
  {
    id: 'cf_eggs',
    name: 'Jajka kurze całe (3 szt. M/L)',
    kcalPer100g: 143,
    proteinPer100g: 12.5,
    carbsPer100g: 0.7,
    fatPer100g: 9.7,
    defaultGrams: 165,
  },
  {
    id: 'cf_wpc',
    name: 'Odżywka białkowa WPC 80 (1 miarka)',
    kcalPer100g: 390,
    proteinPer100g: 78,
    carbsPer100g: 6,
    fatPer100g: 6,
    defaultGrams: 30,
  },
  {
    id: 'cf_rice',
    name: 'Ryż basmati / jaśminowy (suchy)',
    kcalPer100g: 350,
    proteinPer100g: 7.5,
    carbsPer100g: 78,
    fatPer100g: 0.8,
    defaultGrams: 80,
  },
];
