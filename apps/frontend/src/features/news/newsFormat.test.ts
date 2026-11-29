import { describe, expect, it } from 'vitest';

import { formatCount, formatGameStatus, formatPercent, formatPublishedAt, splitCommemorationDate } from './newsFormat';

describe('formatGameStatus', () => {
  it('indica las prórrogas solo si las hubo', () => {
    expect(formatGameStatus(0)).toBe('Final');
    expect(formatGameStatus(1)).toBe('Final · Prórroga');
    expect(formatGameStatus(3)).toBe('Final · 3 prórrogas');
  });
});

describe('formatCount y formatPercent', () => {
  it('redondean el porcentaje y marcan con un guión lo que falta', () => {
    expect(formatCount(52)).toBe('52');
    expect(formatPercent(51.2)).toBe('51%');
    expect(formatPercent(47.5)).toBe('48%');
    expect(formatCount(null)).toBe('–');
    expect(formatPercent(null)).toBe('–');
  });
});

describe('splitCommemorationDate', () => {
  it('separa el día y el mes del año', () => {
    expect(splitCommemorationDate('26 de noviembre de 2018')).toEqual({ dayMonth: '26 de noviembre', year: '2018' });
    expect(splitCommemorationDate('1 de mayo de 988')).toEqual({ dayMonth: '1 de mayo', year: '988' });
  });

  it('devuelve null si la fecha no tiene el formato esperado', () => {
    expect(splitCommemorationDate('Internacional')).toBeNull();
    expect(splitCommemorationDate('26 de noviembre')).toBeNull();
  });
});

describe('formatPublishedAt', () => {
  it('muestra día, mes abreviado y hora local de 24 horas', () => {
    // La zona horaria de los tests es Europe/Madrid (UTC+1 en noviembre).
    expect(formatPublishedAt('2026-11-24T07:32:49.000Z')).toMatch(/^24 nov,? 08:32$/);
  });
});
