import { describe, expect, it } from 'vitest';

import { buildGameResult } from '../../test/newsFixtures';
import type { GameTeam } from '../../types/news';
import { pickTeamColors } from './teamColors';

const [base] = buildGameResult().teams;
const team = (color: string | null, alternateColor: string | null): GameTeam => ({ ...base, color, alternateColor });

describe('pickTeamColors', () => {
  it('usa el color principal de cada equipo', () => {
    expect(pickTeamColors(team('0150b5', '9ca0a3'), team('e31837', '002b5c'))).toEqual(['#0150b5', '#e31837']);
  });

  it('recurre al color alternativo cuando el principal no se distingue sobre fondo oscuro', () => {
    // Brooklyn: negro puro con blanco alternativo (demasiado claro): se conserva el principal.
    expect(pickTeamColors(team('000000', 'ffffff'), team('e31837', null))[0]).toBe('#000000');
    expect(pickTeamColors(team('000000', '5c6bc0'), team('e31837', null))[0]).toBe('#5c6bc0');
  });

  it('si ambos equipos tienen colores parecidos el local usa su alternativo', () => {
    expect(pickTeamColors(team('0150b5', null), team('0a52b8', 'ee3b24'))).toEqual(['#0150b5', '#ee3b24']);
  });

  it('ignora colores no hexadecimales y usa un gris de respaldo si no queda ninguno', () => {
    expect(pickTeamColors(team('red;x', null), team(null, null))).toEqual(['#3a4358', '#3a4358']);
  });
});
