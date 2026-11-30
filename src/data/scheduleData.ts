import type { DaySchedule, ShiftCode, WorkoutDayId } from '../types/app';

export const POLISH_WEEKDAYS_SHORT = ['PN', 'WT', 'ŚR', 'CZW', 'PT', 'SOB', 'ND'];
export const POLISH_MONTHS = [
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
  'Grudzień',
];

export function toLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDays(dateStr: string, delta: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + delta);
  return toLocalDateString(dt);
}

export function formatPolishDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  const day = dt.getDate();
  const monthGenitive = [
    'stycznia',
    'lutego',
    'marca',
    'kwietnia',
    'maja',
    'czerwca',
    'lipca',
    'sierpnia',
    'września',
    'października',
    'listopada',
    'grudnia',
  ][dt.getMonth()];
  const weekdayNames = [
    'Niedziela',
    'Poniedziałek',
    'Wtorek',
    'Środa',
    'Czwartek',
    'Piątek',
    'Sobota',
  ];
  return `${weekdayNames[dt.getDay()]}, ${day} ${monthGenitive} ${dt.getFullYear()}`;
}

export function formatShortDayMonth(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][(m || 1) - 1];
  return `${d} ${roman}`;
}

export function isWorkShift(shiftCode: ShiftCode): boolean {
  return (
    shiftCode === 'WORK_11_5' ||
    shiftCode === 'WORK_11' ||
    shiftCode === 'WORK_8' ||
    shiftCode === 'WORK_7' ||
    shiftCode === 'CUSTOM_WORK'
  );
}

export function isLongShift(day: DaySchedule): boolean {
  return isWorkShift(day.shiftCode) && day.hours >= 10;
}

export function isFreeTrainingDay(shiftCode: ShiftCode): boolean {
  return shiftCode === 'WOL' || shiftCode === 'ODB' || shiftCode === 'URLOP' || shiftCode === 'SW_ZAMK';
}

export function getShiftBadgeText(day: DaySchedule): string {
  switch (day.shiftCode) {
    case 'WOL':
      return 'WOL';
    case 'ODB':
      return 'ODB';
    case 'SW_ZAMK':
      return 'ŚW ZAMK';
    case 'URLOP':
      return 'URLOP';
    case 'WORK_11_5':
      return `${day.startTime || '9:30'} (11,5h)`;
    case 'WORK_11':
      return `${day.startTime || '10:00'} (11h)`;
    case 'WORK_8':
      return `${day.startTime || '10:00'} (8h)`;
    case 'WORK_7':
      return `${day.startTime || '14:00'} (7h)`;
    case 'CUSTOM_WORK':
      return `${day.startTime || '9:30'} (${String(day.hours).replace('.', ',')}h)`;
  }
}

export function getShiftEndTime(startTime?: string, hours?: number): string {
  if (!startTime || !hours) return '';
  const [h, m] = startTime.split(':').map(Number);
  const totalMinutes = h * 60 + (m || 0) + Math.round(hours * 60);
  const endH = Math.floor((totalMinutes / 60) % 24);
  const endM = totalMinutes % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

export function createInitialSchedule(): Record<string, DaySchedule> {
  const entries: DaySchedule[] = [
    // Late November 2026 context
    { date: '2026-11-28', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: false },
    { date: '2026-11-29', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'A' },
    { date: '2026-11-30', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: false },

    // Exact December 2026 (160h: 152h przepracowane + 8h ODB = 160h)
    { date: '2026-12-01', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'A' },
    { date: '2026-12-02', shiftCode: 'ODB', hours: 8, hasLive: true, plannedWorkout: 'NONE', note: 'Odbiór dnia wolnego (8h do normy 160h)' },
    { date: '2026-12-03', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: false },
    { date: '2026-12-04', shiftCode: 'WORK_11', startTime: '10:00', hours: 11, hasLive: false },
    { date: '2026-12-05', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'B' },
    { date: '2026-12-06', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'C' },
    { date: '2026-12-07', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: false },
    { date: '2026-12-08', shiftCode: 'WORK_8', startTime: '10:00', hours: 8, hasLive: true },
    { date: '2026-12-09', shiftCode: 'WORK_11', startTime: '10:00', hours: 11, hasLive: false },
    { date: '2026-12-10', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'A' },
    { date: '2026-12-11', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: false },
    { date: '2026-12-12', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: true },
    { date: '2026-12-13', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'B' },
    { date: '2026-12-14', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'C' },
    { date: '2026-12-15', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: false },
    { date: '2026-12-16', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: true },
    { date: '2026-12-17', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'A' },
    { date: '2026-12-18', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'B' },
    { date: '2026-12-19', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: false },
    { date: '2026-12-20', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: true },
    { date: '2026-12-21', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'C' },
    { date: '2026-12-22', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'A' },
    { date: '2026-12-23', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: false },
    { date: '2026-12-24', shiftCode: 'SW_ZAMK', hours: 0, hasLive: false, plannedWorkout: 'NONE', note: 'Wigilia — Salon zamknięty' },
    { date: '2026-12-25', shiftCode: 'SW_ZAMK', hours: 0, hasLive: false, plannedWorkout: 'B', note: 'Święta — opcjonalny trening lub spacer 10k kroków' },
    { date: '2026-12-26', shiftCode: 'SW_ZAMK', hours: 0, hasLive: false, plannedWorkout: 'NONE' },
    { date: '2026-12-27', shiftCode: 'SW_ZAMK', hours: 0, hasLive: false, plannedWorkout: 'C' },
    { date: '2026-12-28', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'A' },
    { date: '2026-12-29', shiftCode: 'WORK_7', startTime: '14:00', hours: 7, hasLive: false },
    { date: '2026-12-30', shiftCode: 'WORK_11_5', startTime: '09:30', hours: 11.5, hasLive: false },
    { date: '2026-12-31', shiftCode: 'WOL', hours: 0, hasLive: true, plannedWorkout: 'B' },
  ];

  const map: Record<string, DaySchedule> = {};
  for (const item of entries) {
    map[item.date] = item;
  }
  return map;
}

export function getOrFallbackDaySchedule(
  scheduleMap: Record<string, DaySchedule>,
  dateStr: string
): DaySchedule {
  if (scheduleMap[dateStr]) {
    return scheduleMap[dateStr];
  }
  return {
    date: dateStr,
    shiftCode: 'WOL',
    hours: 0,
    hasLive: false,
  };
}

export interface WorkMarathonAlert {
  marathonKey: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  totalHours: number;
  days: DaySchedule[];
}

/**
 * Checks if TOMORROW starts a consecutive block of 2+ work shifts (while today is not part of it,
 * or even if today is the prep day right before the marathon).
 */
export function detectUpcomingWorkMarathon(
  scheduleMap: Record<string, DaySchedule>,
  todayStr: string
): WorkMarathonAlert | null {
  const today = getOrFallbackDaySchedule(scheduleMap, todayStr);
  // Meal Prep Alert triggers on the day BEFORE a 2+ day work streak starts
  if (isWorkShift(today.shiftCode)) {
    return null;
  }

  const streak: DaySchedule[] = [];
  let cursor = addDays(todayStr, 1);
  for (let i = 0; i < 6; i++) {
    const day = getOrFallbackDaySchedule(scheduleMap, cursor);
    if (isWorkShift(day.shiftCode)) {
      streak.push(day);
      cursor = addDays(cursor, 1);
    } else {
      break;
    }
  }

  if (streak.length < 2) {
    return null;
  }

  const startDate = streak[0].date;
  const endDate = streak[streak.length - 1].date;
  const totalHours = streak.reduce((acc, d) => acc + (d.hours || 0), 0);

  return {
    marathonKey: `${startDate}_${endDate}`,
    startDate,
    endDate,
    daysCount: streak.length,
    totalHours,
    days: streak,
  };
}

export const DEFAULT_MEAL_PREP_ITEMS = [
  { id: 'mp_meat', label: 'Mięso bazowe (kurczak / indyk / wołowina): 1,2 – 1,5 kg' },
  { id: 'mp_carbs', label: 'Węgle do pudełek (ryż jaśminowy / makaron / ziemniaki)' },
  { id: 'mp_dairy', label: 'Skyry pitne + twaróg chudy na przekąski o 17:30' },
  { id: 'mp_veggies', label: 'Warzywa (mix sałat, pomidorki, ogórek, mrożonka na patelnię)' },
  { id: 'mp_whey', label: 'Odżywka białkowa WPC — odmierzone porcje do szejkera' },
  { id: 'mp_boxes', label: 'Zapakowane pudełka 13:30 + 17:30 do lodówki na jutro rano' },
];

export function suggestWorkoutForDay(
  scheduleMap: Record<string, DaySchedule>,
  dateStr: string,
  lastWorkoutDayId?: WorkoutDayId
): WorkoutDayId | null {
  const day = getOrFallbackDaySchedule(scheduleMap, dateStr);
  if (day.plannedWorkout && day.plannedWorkout !== 'NONE') {
    return day.plannedWorkout;
  }
  if (day.plannedWorkout === 'NONE' || isWorkShift(day.shiftCode)) {
    return null;
  }
  if (!lastWorkoutDayId) return 'A';
  if (lastWorkoutDayId === 'A') return 'B';
  if (lastWorkoutDayId === 'B') return 'C';
  return 'A';
}
