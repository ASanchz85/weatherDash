import { localClock } from './news.retention.js';

export interface FetchWindow {
  /** Días de la semana en que rige (0 es domingo). */
  days: readonly number[];
  /** Minutos desde las 00:00 locales; el fin es exclusivo y 1440 equivale a las 24:00. */
  startMinute: number;
  endMinute: number;
}

/** `always` desactiva la restricción horaria. */
export type FetchWindows = 'always' | readonly FetchWindow[];

/** Cuándo se consulta un endpoint y cada cuánto como mínimo. */
export interface FetchSchedule {
  windows: FetchWindows;
  minIntervalMs: number;
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6] as const;
const MINUTES_PER_DAY = 24 * 60;
const WINDOW_PATTERN = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/;

function parseDays(text: string): number[] | null {
  if (text === 'daily') return [...ALL_DAYS];
  const days = text.split(',').map((name) => WEEKDAYS.indexOf(name as (typeof WEEKDAYS)[number]));
  return days.includes(-1) ? null : days;
}

function parseWindow(text: string): FetchWindow | null {
  const [daysText, range, ...rest] = text.trim().split(/\s+/);
  if (!daysText || !range || rest.length > 0) return null;

  const days = parseDays(daysText.toLowerCase());
  const match = WINDOW_PATTERN.exec(range);
  if (!days || !match) return null;

  const [startHour, startMin, endHour, endMin] = match.slice(1).map(Number) as [number, number, number, number];
  const startMinute = startHour * 60 + startMin;
  const endMinute = endHour * 60 + endMin;
  const valid =
    startMin < 60 && endMin < 60 && startMinute < endMinute && endMinute <= MINUTES_PER_DAY && startHour < 24;
  return valid ? { days, startMinute, endMinute } : null;
}

/** Lee `daily 00:00-09:00; sat,sun 17:00-24:00` o `always`; devuelve null si el texto no es válido. */
export function parseFetchWindows(text: string): FetchWindows | null {
  const trimmed = text.trim();
  if (trimmed.toLowerCase() === 'always') return 'always';

  const windows = trimmed.split(';').map(parseWindow);
  return windows.every((window): window is FetchWindow => window !== null) ? windows : null;
}

export function isWithinWindows(nowMs: number, timeZone: string, windows: FetchWindows): boolean {
  if (windows === 'always') return true;
  const { weekday, minutes } = localClock(nowMs, timeZone);
  return windows.some(
    (window) => window.days.includes(weekday) && minutes >= window.startMinute && minutes < window.endMinute,
  );
}
