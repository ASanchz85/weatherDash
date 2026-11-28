import { describe, expect, it } from 'vitest';

import {
  classifyByBands,
  isAlertSeverity,
  severityAttributes,
  worstSeverity,
  type SeverityBand,
} from './severity';

const BANDS: readonly SeverityBand[] = [
  { upTo: 10, severity: 'low' },
  { upTo: 20, severity: 'moderate' },
];

describe('classifyByBands', () => {
  it('devuelve el primer tramo cuyo límite superior alcanza el valor', () => {
    expect(classifyByBands(10, BANDS, 'extreme')).toBe('low');
    expect(classifyByBands(10.1, BANDS, 'extreme')).toBe('moderate');
    expect(classifyByBands(20, BANDS, 'extreme')).toBe('moderate');
  });

  it('usa el nivel de desbordamiento por encima del último tramo', () => {
    expect(classifyByBands(20.1, BANDS, 'extreme')).toBe('extreme');
  });

  it('devuelve null sin dato', () => {
    expect(classifyByBands(null, BANDS, 'extreme')).toBeNull();
  });
});

describe('isAlertSeverity', () => {
  it('considera alerta del naranja en adelante', () => {
    expect(isAlertSeverity('low')).toBe(false);
    expect(isAlertSeverity('moderate')).toBe(false);
    expect(isAlertSeverity('high')).toBe(true);
    expect(isAlertSeverity('very-high')).toBe(true);
    expect(isAlertSeverity('extreme')).toBe(true);
    expect(isAlertSeverity(null)).toBe(false);
  });
});

describe('worstSeverity', () => {
  it('devuelve el nivel más alto ignorando los nulos', () => {
    expect(worstSeverity('low', 'high', null, 'moderate')).toBe('high');
    expect(worstSeverity(null, null)).toBeNull();
    expect(worstSeverity()).toBeNull();
  });
});

describe('severityAttributes', () => {
  it('marca la alerta solo a partir del nivel alto', () => {
    expect(severityAttributes('moderate')).toEqual({ 'data-severity': 'moderate' });
    expect(severityAttributes('high')).toEqual({ 'data-severity': 'high', 'data-alert': true });
    expect(severityAttributes(null)).toEqual({});
  });
});
