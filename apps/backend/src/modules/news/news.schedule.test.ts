import { describe, expect, it } from 'vitest';

import { isWithinWindows, parseFetchWindows, type FetchWindows } from './news.schedule.js';

const MADRID = 'Europe/Madrid';
const DEFAULT_WINDOWS = parseFetchWindows('daily 00:00-09:00; sat,sun 17:00-24:00') as FetchWindows;

describe('parseFetchWindows', () => {
  it('lee ventanas diarias y de días concretos', () => {
    expect(DEFAULT_WINDOWS).toEqual([
      { days: [0, 1, 2, 3, 4, 5, 6], startMinute: 0, endMinute: 540 },
      { days: [6, 0], startMinute: 1020, endMinute: 1440 },
    ]);
  });

  it('acepta always sin distinguir mayúsculas', () => {
    expect(parseFetchWindows(' ALWAYS ')).toBe('always');
  });

  it.each(['', 'daily', 'daily 09:00-08:00', 'daily 00:00-25:00', 'someday 00:00-01:00', 'daily 0-1', 'daily 00:60-01:00'])(
    'rechaza «%s»',
    (text) => {
      expect(parseFetchWindows(text)).toBeNull();
    },
  );
});

describe('isWithinWindows', () => {
  // 2026-11-25 es miércoles y 2026-11-28 sábado; en noviembre Madrid va una hora por delante de UTC.
  it('entre semana solo rige la ventana nocturna', () => {
    expect(isWithinWindows(Date.UTC(2026, 10, 25, 23, 30), MADRID, DEFAULT_WINDOWS)).toBe(true); // 00:30 del jueves
    expect(isWithinWindows(Date.UTC(2026, 10, 26, 7, 59), MADRID, DEFAULT_WINDOWS)).toBe(true); // 08:59
    expect(isWithinWindows(Date.UTC(2026, 10, 26, 8, 0), MADRID, DEFAULT_WINDOWS)).toBe(false); // 09:00
    expect(isWithinWindows(Date.UTC(2026, 10, 25, 17, 0), MADRID, DEFAULT_WINDOWS)).toBe(false); // 18:00 del miércoles
  });

  it('sábados y domingos añade la tarde y la noche', () => {
    expect(isWithinWindows(Date.UTC(2026, 10, 28, 16, 0), MADRID, DEFAULT_WINDOWS)).toBe(true); // 17:00 del sábado
    expect(isWithinWindows(Date.UTC(2026, 10, 28, 22, 59), MADRID, DEFAULT_WINDOWS)).toBe(true); // 23:59
    expect(isWithinWindows(Date.UTC(2026, 10, 28, 15, 59), MADRID, DEFAULT_WINDOWS)).toBe(false); // 16:59
    expect(isWithinWindows(Date.UTC(2026, 10, 29, 16, 0), MADRID, DEFAULT_WINDOWS)).toBe(true); // domingo
  });

  it('usa la hora local aunque cambie el desfase con UTC', () => {
    // 2026-07-01 es miércoles y Madrid va dos horas por delante de UTC: 07:30 UTC son las 09:30 locales.
    expect(isWithinWindows(Date.UTC(2026, 6, 1, 7, 30), MADRID, DEFAULT_WINDOWS)).toBe(false);
    expect(isWithinWindows(Date.UTC(2026, 6, 1, 6, 30), MADRID, DEFAULT_WINDOWS)).toBe(true);
  });

  it('always siempre está dentro', () => {
    expect(isWithinWindows(Date.UTC(2026, 10, 25, 14), MADRID, 'always')).toBe(true);
  });
});
