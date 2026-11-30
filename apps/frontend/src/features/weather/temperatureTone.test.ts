import { describe, expect, it } from 'vitest';

import { temperatureStyle, temperatureTone } from './temperatureTone';

describe('temperatureTone', () => {
  it.each([
    [44, 'extreme-heat'],
    [40, 'extreme-heat'],
    [39, 'very-hot'],
    [35, 'very-hot'],
    [34, 'hot'],
    [30, 'hot'],
    [29, 'warm'],
    [25, 'warm'],
    [24, 'pleasant'],
    [18, 'pleasant'],
    [17, 'cool'],
    [10, 'cool'],
    [9, 'cold'],
    [0, 'cold'],
    [-1, 'freezing'],
    [-10, 'freezing'],
    [-11, 'extreme-cold'],
  ] as const)('%d° es %s', (value, tone) => {
    expect(temperatureTone(value)).toBe(tone);
  });

  it('usa el valor redondeado que se muestra', () => {
    expect(temperatureTone(34.6)).toBe('very-hot');
    expect(temperatureTone(17.4)).toBe('cool');
    expect(temperatureTone(-0.4)).toBe('cold');
    expect(temperatureTone(-0.6)).toBe('freezing');
  });

  it('no colorea la ausencia de dato', () => {
    expect(temperatureTone(null)).toBe('neutral');
  });
});

describe('temperatureStyle', () => {
  it('devuelve el color del tramo y nada cuando no hay dato', () => {
    expect(temperatureStyle(40)).toEqual({ color: 'var(--temp-extreme-heat)' });
    expect(temperatureStyle(-3)).toEqual({ color: 'var(--temp-freezing)' });
    expect(temperatureStyle(18)).toEqual({ color: 'var(--temp-pleasant)' });
    expect(temperatureStyle(null)).toBeUndefined();
  });
});
