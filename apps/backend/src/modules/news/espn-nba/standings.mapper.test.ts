import { describe, expect, it } from 'vitest';

import { buildStandingsEntry, buildStandingsResponse } from '../../../test/espn-fixtures.js';
import { NewsProviderError } from '../news.http.js';
import { mapStandings } from './standings.mapper.js';

describe('mapStandings', () => {
  it('ordena cada conferencia por su posición y numera los equipos desde 1', () => {
    const standings = mapStandings(
      buildStandingsResponse(
        [
          buildStandingsEntry({ abbreviation: 'MIL', seed: 3 }),
          buildStandingsEntry({ abbreviation: 'DET', seed: 1 }),
          buildStandingsEntry({ abbreviation: 'BOS', seed: 2 }),
        ],
        [buildStandingsEntry({ abbreviation: 'OKC', seed: 1 })],
      ),
    );

    expect(standings.east.map(({ seed, abbreviation }) => [seed, abbreviation])).toEqual([
      [1, 'DET'],
      [2, 'BOS'],
      [3, 'MIL'],
    ]);
    expect(standings.west.map(({ abbreviation }) => abbreviation)).toEqual(['OKC']);
  });

  it('conserva solo los diez primeros de cada conferencia', () => {
    const fifteen = Array.from({ length: 15 }, (_, index) =>
      buildStandingsEntry({ abbreviation: `T${index + 1}`, seed: 15 - index }),
    );

    const { east } = mapStandings(buildStandingsResponse(fifteen, fifteen));

    expect(east).toHaveLength(10);
    expect(east[0]?.abbreviation).toBe('T15');
  });

  it('sin posición de ESPN ordena por victorias', () => {
    const { east } = mapStandings(
      buildStandingsResponse(
        [buildStandingsEntry({ abbreviation: 'AAA', wins: 5 }), buildStandingsEntry({ abbreviation: 'BBB', wins: 9 })],
        [buildStandingsEntry({ abbreviation: 'CCC' })],
      ),
    );

    expect(east.map(({ abbreviation }) => abbreviation)).toEqual(['BBB', 'AAA']);
  });

  it('extrae récord, diferencia, racha y marca de clasificación', () => {
    const { east } = mapStandings(
      buildStandingsResponse(
        [
          buildStandingsEntry({
            abbreviation: 'BOS',
            name: 'Celtics',
            seed: 2,
            wins: 13,
            losses: 8,
            gamesBehind: '3.5',
            streak: 'L1',
            clincher: 'xp',
          }),
        ],
        [buildStandingsEntry({ abbreviation: 'OKC' })],
      ),
    );

    expect(east[0]).toEqual({
      seed: 1,
      abbreviation: 'BOS',
      name: 'Celtics',
      logo: 'https://a.espncdn.com/i/teamlogos/nba/500-dark/scoreboard/bos.png',
      wins: 13,
      losses: 8,
      gamesBehind: '3.5',
      streak: 'L1',
      clincher: 'xp',
    });
  });

  it('descarta los valores de texto con formato inesperado y los logos que no son https', () => {
    const entry = buildStandingsEntry({ abbreviation: 'BOS', gamesBehind: '<b>3</b>', streak: 'racha', clincher: 'x"y' }) as {
      team: { logos: { href: string }[] };
    };
    entry.team.logos.forEach((logo) => (logo.href = logo.href.replace('https:', 'http:')));

    const { east } = mapStandings(buildStandingsResponse([entry], [buildStandingsEntry({ abbreviation: 'OKC' })]));

    expect(east[0]).toMatchObject({ logo: null, gamesBehind: null, streak: null, clincher: null });
  });

  it('ignora las entradas sin récord pero conserva el resto', () => {
    const { east } = mapStandings(
      buildStandingsResponse(
        [{ team: { abbreviation: 'XXX', shortDisplayName: 'X' }, stats: [] }, buildStandingsEntry({ abbreviation: 'BOS' })],
        [buildStandingsEntry({ abbreviation: 'OKC' })],
      ),
    );

    expect(east.map(({ abbreviation }) => abbreviation)).toEqual(['BOS']);
  });

  it.each([
    ['una respuesta que no es un objeto', null],
    ['sin conferencias', { children: [] }],
    ['con una conferencia vacía', buildStandingsResponse([], [buildStandingsEntry({ abbreviation: 'OKC' })])],
  ])('rechaza %s', (_description, body) => {
    expect(() => mapStandings(body)).toThrow(NewsProviderError);
  });
});
