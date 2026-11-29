import { describe, expect, it, vi } from 'vitest';

import { buildScoreboard, buildScoreboardEvent } from '../../../test/espn-fixtures.js';
import { jsonResponse } from '../../../test/fixtures.js';
import { NewsProviderError } from '../news.http.js';
import { mapScoreboard } from './espn.mapper.js';
import { createEspnNbaProvider } from './espn.provider.js';

describe('mapScoreboard', () => {
  it('convierte un partido finalizado en un resultado con el visitante primero', () => {
    const [item] = mapScoreboard(buildScoreboard(buildScoreboardEvent()));

    expect(item).toMatchObject({
      title: 'Magic 116 – 91 Wizards',
      link: 'https://www.espn.com/nba/game/_/gameId/401910046/magic-wizards',
      guid: 'espn-nba:401910046',
      description: '',
      enclosureUrl: '',
      category: 'Resultados',
      publishedAt: Date.UTC(2026, 10, 28, 22),
    });
    expect(item?.game).toEqual({
      eventId: '401910046',
      gameDay: '2026-11-28',
      overtimes: 0,
      teams: [
        {
          abbreviation: 'ORL',
          name: 'Magic',
          logo: 'https://a.espncdn.com/i/teamlogos/nba/500-dark/scoreboard/orl.png',
          color: '0150b5',
          alternateColor: '9ca0a3',
          score: 116,
          winner: true,
          stats: { rebounds: 52, assists: 34, fieldGoalPct: 51.2, threePointPct: 47.4 },
          leader: {
            name: 'Franz Wagner',
            headshot: 'https://a.espncdn.com/i/headshots/nba/players/full/4566434.png',
            jersey: '22',
            position: 'F',
            rating: 37.7,
            stats: [
              { label: 'PTS', value: 23 },
              { label: 'AST', value: 6 },
            ],
          },
        },
        expect.objectContaining({ abbreviation: 'WSH', score: 91, winner: false }),
      ],
    });
  });

  it('ignora los partidos que no han terminado', () => {
    const items = mapScoreboard(
      buildScoreboard(
        buildScoreboardEvent({ id: '1', state: 'pre' }),
        buildScoreboardEvent({ id: '2', state: 'in' }),
        buildScoreboardEvent({ id: '3' }),
      ),
    );

    expect(items.map((item) => item.guid)).toEqual(['espn-nba:3']);
  });

  it('la jornada es la fecha en Nueva York, también para partidos que acaban de madrugada en España', () => {
    const [item] = mapScoreboard(buildScoreboard(buildScoreboardEvent({ date: '2026-11-29T04:30Z' })));

    expect(item?.game?.gameDay).toBe('2026-11-28');
  });

  it('cuenta los periodos de prórroga a partir de los parciales', () => {
    const [item] = mapScoreboard(buildScoreboard(buildScoreboardEvent({ away: { linescores: 6 }, home: { linescores: 6 } })));

    expect(item?.game?.overtimes).toBe(2);
  });

  it('se queda con un máximo de tres estadísticas del líder', () => {
    const rating = { name: 'rating', displayValue: '19 PTS, 12 REB, 3 STL, 2 BLK', value: 45.4, athlete: 'Day’Ron Sharpe' } as const;
    const [item] = mapScoreboard(buildScoreboard(buildScoreboardEvent({ away: { leaders: [rating] } })));

    expect(item?.game?.teams[0].leader?.stats).toEqual([
      { label: 'PTS', value: 19 },
      { label: 'REB', value: 12 },
      { label: 'STL', value: 3 },
    ]);
  });

  it('sin líder por rating usa al máximo anotador y sin ninguno deja el equipo sin líder', () => {
    const points = { name: 'points', displayValue: '28', value: 28, athlete: 'Julius Randle' } as const;
    const [item] = mapScoreboard(
      buildScoreboard(buildScoreboardEvent({ away: { leaders: [points] }, home: { leaders: [] } })),
    );

    expect(item?.game?.teams[0].leader).toMatchObject({
      name: 'Julius Randle',
      rating: 28,
      stats: [{ label: 'PTS', value: 28 }],
    });
    expect(item?.game?.teams[1].leader).toBeNull();
  });

  it('descarta colores e imágenes que no sean hexadecimales o https', () => {
    const event = buildScoreboardEvent({ away: { color: 'red;background:url(x)' } }) as {
      competitions: { competitors: { team: Record<string, string> }[] }[];
    };
    const away = event.competitions[0]?.competitors[1]?.team;
    if (away) {
      away.logoDark = 'javascript:alert(1)';
      away.logo = 'http://a.espncdn.com/logo.png';
    }

    const [item] = mapScoreboard(buildScoreboard(event));

    expect(item?.game?.teams[0]).toMatchObject({ color: null, logo: null });
  });

  it('un evento con formato inesperado no impide leer los demás', () => {
    const items = mapScoreboard(buildScoreboard({ id: 'roto' }, buildScoreboardEvent({ id: '7' })));

    expect(items.map((item) => item.guid)).toEqual(['espn-nba:7']);
  });

  it('un cuerpo sin la estructura del scoreboard es un error del proveedor', () => {
    expect(() => mapScoreboard({ events: 'no' })).toThrow(NewsProviderError);
    expect(mapScoreboard({})).toEqual([]);
  });
});

describe('createEspnNbaProvider', () => {
  const url = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard';

  it('descarga el scoreboard y entrega los partidos finalizados', async () => {
    const fetchFn = vi.fn(async () => jsonResponse(buildScoreboard(buildScoreboardEvent())));
    const provider = createEspnNbaProvider({ requestTimeoutMs: 5000, fetchFn });

    await expect(provider.fetchFeed(url)).resolves.toHaveLength(1);
    expect(fetchFn).toHaveBeenCalledWith(url, expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('un JSON no válido o un estado HTTP de error son errores del proveedor', async () => {
    const invalid = createEspnNbaProvider({ requestTimeoutMs: 5000, fetchFn: async () => new Response('<html>') });
    const http = createEspnNbaProvider({ requestTimeoutMs: 5000, fetchFn: async () => new Response('', { status: 503 }) });

    await expect(invalid.fetchFeed(url)).rejects.toThrow(NewsProviderError);
    await expect(http.fetchFeed(url)).rejects.toThrow(NewsProviderError);
  });
});
