import { describe, expect, it } from 'vitest';

import { humiditySeverity } from './weatherSeverity';

describe('humiditySeverity', () => {
  it.each([
    [0, 'high'],
    [19, 'high'],
    [20, 'moderate'],
    [29, 'moderate'],
    [30, 'low'],
    [50, 'low'],
    [70, 'low'],
    [71, 'moderate'],
    [85, 'moderate'],
    [86, 'moderate'],
    [100, 'moderate'],
  ] as const)('%d %% es %s', (humidity, expected) => {
    expect(humiditySeverity(humidity)).toBe(expected);
  });

  it('evalúa el valor redondeado que se muestra', () => {
    expect(humiditySeverity(19.4)).toBe('high');
    expect(humiditySeverity(19.5)).toBe('moderate');
    expect(humiditySeverity(70.4)).toBe('low');
    expect(humiditySeverity(70.5)).toBe('moderate');
  });

  it('no clasifica sin dato', () => {
    expect(humiditySeverity(null)).toBeNull();
  });

  it('nunca llega a alerta por exceso de humedad', () => {
    expect(humiditySeverity(100)).not.toBe('high');
  });
});
