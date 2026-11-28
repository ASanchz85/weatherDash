import { describe, expect, it } from 'vitest';

import {
  airQualitySeverity,
  pm10Severity,
  pm25Severity,
  uvIndexSeverity,
  windSeverity,
} from './windAirSeverity';
import { airQualityLevel } from './windAirFormat';

describe('windSeverity', () => {
  it.each([
    [0, 'low'],
    [19, 'low'],
    [20, 'moderate'],
    [38, 'moderate'],
    [39, 'high'],
    [61, 'high'],
    [62, 'very-high'],
    [88, 'very-high'],
    [89, 'extreme'],
    [140, 'extreme'],
  ] as const)('%d km/h es %s', (speed, expected) => {
    expect(windSeverity(speed)).toBe(expected);
  });

  it('evalúa el valor redondeado que se muestra', () => {
    expect(windSeverity(19.4)).toBe('low');
    expect(windSeverity(19.5)).toBe('moderate');
    expect(windSeverity(61.4)).toBe('high');
    expect(windSeverity(61.5)).toBe('very-high');
  });

  it('no clasifica sin dato', () => {
    expect(windSeverity(null)).toBeNull();
  });
});

describe('uvIndexSeverity', () => {
  it.each([
    [0, 'low'],
    [2, 'low'],
    [3, 'moderate'],
    [5, 'moderate'],
    [6, 'high'],
    [7, 'high'],
    [8, 'very-high'],
    [10, 'very-high'],
    [11, 'extreme'],
  ] as const)('UV %d es %s', (index, expected) => {
    expect(uvIndexSeverity(index)).toBe(expected);
  });

  it('evalúa el valor redondeado y admite null', () => {
    expect(uvIndexSeverity(2.4)).toBe('low');
    expect(uvIndexSeverity(2.5)).toBe('moderate');
    expect(uvIndexSeverity(null)).toBeNull();
  });
});

describe('pm25Severity', () => {
  it.each([
    [0, 'low'],
    [15, 'low'],
    [15.1, 'moderate'],
    [50, 'moderate'],
    [50.1, 'high'],
    [90, 'high'],
    [90.1, 'very-high'],
    [140, 'very-high'],
    [140.1, 'extreme'],
  ] as const)('%d µg/m³ es %s', (micrograms, expected) => {
    expect(pm25Severity(micrograms)).toBe(expected);
  });

  it('evalúa el valor con el decimal que se muestra y admite null', () => {
    expect(pm25Severity(15.04)).toBe('low');
    expect(pm25Severity(null)).toBeNull();
  });
});

describe('pm10Severity', () => {
  it.each([
    [0, 'low'],
    [45, 'low'],
    [45.1, 'moderate'],
    [120, 'moderate'],
    [120.1, 'high'],
    [195, 'high'],
    [195.1, 'very-high'],
    [270, 'very-high'],
    [270.1, 'extreme'],
  ] as const)('%d µg/m³ es %s', (micrograms, expected) => {
    expect(pm10Severity(micrograms)).toBe(expected);
  });

  it('admite null', () => {
    expect(pm10Severity(null)).toBeNull();
  });
});

describe('airQualitySeverity', () => {
  it.each([
    [10, 'low'],
    [30, 'low'],
    [50, 'moderate'],
    [70, 'high'],
    [90, 'very-high'],
    [120, 'extreme'],
  ] as const)('el EAQI %d es %s', (index, expected) => {
    expect(airQualitySeverity(airQualityLevel(index))).toBe(expected);
  });

  it('no clasifica sin dato', () => {
    expect(airQualitySeverity(null)).toBeNull();
  });
});
