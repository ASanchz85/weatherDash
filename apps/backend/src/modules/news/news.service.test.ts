import { afterEach, describe, expect, it, vi } from 'vitest';

import { IN_MEMORY_DATABASE, openDatabase, type SqliteDatabase } from '../../database/database.js';
import { buildGameResult, buildNbaStandings } from '../../test/espn-fixtures.js';
import { buildNewsItem } from '../../test/fixtures.js';
import type { NbaStandingsService } from './espn-nba/standings.service.js';
import { mapFeeds, mapSources } from './news.feeds.js';
import { createNewsRepository } from './news.repository.js';
import { parseFetchWindows, type FetchWindows } from './news.schedule.js';
import { createNewsService } from './news.service.js';
import type { NewsFeed, NewsProvider } from './news.types.js';

const NOW = Date.UTC(2026, 10, 24, 10);
const feedUrls: Record<Exclude<NewsFeed, 'nba'>, string> = {
  national: 'https://example.com/nacional',
  international: 'https://example.com/internacional',
  economy: 'https://example.com/economia',
  markets: 'https://example.com/mercados',
  commemorations: 'https://example.com/efemerides/{MM}/{DD}',
  motorsport: 'https://example.com/motor',
};
const nbaEndpoints = [
  { url: 'https://example.com/baloncesto/noticias', category: 'Noticias' },
  { url: 'https://example.com/baloncesto/resultados', category: 'Resultados' },
  { url: 'https://example.com/baloncesto/rumores', category: 'Rumores' },
];
const feedEndpoints = mapFeeds((feed) =>
  feed === 'nba' ? nbaEndpoints : [{ url: feedUrls[feed] }],
);

const databases: SqliteDatabase[] = [];

/** Primer segmento de la ruta de la URL de un feed. */
function slugOf(url: string): string {
  return new URL(url).pathname.split('/')[1] ?? '';
}

/** Último segmento de la ruta; distingue las secciones de un mismo feed. */
function slugOfSection(url: string): string {
  return new URL(url).pathname.split('/').at(-1) ?? '';
}

function setup(fetchFeed: NewsProvider['fetchFeed'], logger = { warn: vi.fn() }, rotationSize = 8) {
  const db = openDatabase(IN_MEMORY_DATABASE);
  databases.push(db);
  const repository = createNewsRepository(db);
  const provider: NewsProvider = { fetchFeed };
  const service = createNewsService({
    providers: mapSources(() => provider),
    repository,
    feedEndpoints,
    rotationSize,
    timeZone: 'Europe/Madrid',
    logger,
    now: () => NOW,
  });
  return { db, repository, service, logger };
}

afterEach(() => {
  databases.splice(0).forEach((db) => db.close());
});

describe('createNewsService', () => {
  it('guarda en cada feed las noticias de su URL', async () => {
    const fetchFeed = vi.fn(async (url: string) => [buildNewsItem(slugOf(url))]);
    const { db, service } = setup(fetchFeed);

    await service.refresh();

    expect(db.prepare('SELECT feed, title FROM news ORDER BY feed').all()).toEqual([
      { feed: 'commemorations', title: 'Titular efemerides' },
      { feed: 'economy', title: 'Titular economia' },
      { feed: 'international', title: 'Titular internacional' },
      { feed: 'markets', title: 'Titular mercados' },
      { feed: 'motorsport', title: 'Titular motor' },
      { feed: 'national', title: 'Titular nacional' },
      { feed: 'nba', title: 'Titular baloncesto' },
    ]);
  });

  it('conserva solo las noticias de hoy y ayer y elimina las de hace más de dos días', async () => {
    const { db, repository, service } = setup(async () => [
      buildNewsItem('hoy', { publishedAt: Date.UTC(2026, 10, 24, 8) }),
      buildNewsItem('ayer', { publishedAt: Date.UTC(2026, 10, 23, 12) }),
      buildNewsItem('antes', { publishedAt: Date.UTC(2026, 10, 22, 12) }),
    ]);
    repository.saveItems('national', [buildNewsItem('caducada', { publishedAt: Date.UTC(2026, 10, 21, 12) })]);

    await service.refresh();

    expect(db.prepare('SELECT DISTINCT title FROM news ORDER BY title').pluck().all()).toEqual([
      'Titular ayer',
      'Titular hoy',
    ]);
  });

  it('un feed que falla no impide actualizar los demás y queda registrado', async () => {
    const fetchFeed = vi.fn(async (url: string) => {
      if (url === feedUrls.international) throw new Error('caído');
      return [buildNewsItem(slugOf(url))];
    });
    const { db, service, logger } = setup(fetchFeed);

    await service.refresh();

    expect(db.prepare('SELECT feed FROM news ORDER BY feed').pluck().all()).toEqual([
      'commemorations',
      'economy',
      'markets',
      'motorsport',
      'national',
      'nba',
    ]);
    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ feed: 'international' }), expect.any(String));
  });

  it('comparte la consulta en curso entre refrescos simultáneos', async () => {
    const fetchFeed = vi.fn(async () => []);
    const { service } = setup(fetchFeed);

    await Promise.all([service.refresh(), service.refresh()]);

    expect(fetchFeed).toHaveBeenCalledTimes(Object.values(feedEndpoints).flat().length);
  });

  it('consulta cada feed con su propio proveedor', async () => {
    const europaPress = { fetchFeed: vi.fn(async (_url: string) => [buildNewsItem('ep')]) };
    const expansion = { fetchFeed: vi.fn(async (_url: string) => [buildNewsItem('ex')]) };
    const wikipedia = { fetchFeed: vi.fn(async (_url: string) => [buildNewsItem('wp')]) };
    const motorsport = { fetchFeed: vi.fn(async (_url: string) => [buildNewsItem('mo')]) };
    const nba = { fetchFeed: vi.fn(async (_url: string) => [buildNewsItem('nb')]) };
    const db = openDatabase(IN_MEMORY_DATABASE);
    databases.push(db);
    const service = createNewsService({
      providers: {
        'europa-press': europaPress,
        expansion,
        commemorations: wikipedia,
        motorsport,
        nba,
        'espn-nba': { fetchFeed: vi.fn(async () => []) },
      },
      repository: createNewsRepository(db),
      feedEndpoints,
      rotationSize: 8,
      timeZone: 'Europe/Madrid',
      now: () => NOW,
    });

    await service.refresh();

    expect(europaPress.fetchFeed.mock.calls.map(([url]) => url)).toEqual([feedUrls.national, feedUrls.international]);
    expect(expansion.fetchFeed.mock.calls.map(([url]) => url)).toEqual([feedUrls.economy, feedUrls.markets]);
    expect(wikipedia.fetchFeed.mock.calls.map(([url]) => url)).toEqual([feedUrls.commemorations]);
    expect(motorsport.fetchFeed.mock.calls.map(([url]) => url)).toEqual([feedUrls.motorsport]);
    expect(nba.fetchFeed.mock.calls.map(([url]) => url)).toEqual(nbaEndpoints.map(({ url }) => url));
  });

  describe('feed con varios endpoints (nba)', () => {
    const publishedAt = Date.UTC(2026, 10, 24, 8);

    it('guarda las tres secciones en el mismo feed con su categoría cerrada, sea cual sea la del proveedor', async () => {
      const { db, service } = setup(async (url) =>
        url.startsWith('https://example.com/baloncesto/')
          ? [buildNewsItem(slugOfSection(url), { publishedAt, category: 'Pospartidos NBA' })]
          : [],
      );

      await service.refresh();

      expect(db.prepare("SELECT category, title FROM news WHERE feed = 'nba' ORDER BY id").all()).toEqual([
        { category: 'Noticias', title: 'Titular noticias' },
        { category: 'Resultados', title: 'Titular resultados' },
        { category: 'Rumores', title: 'Titular rumores' },
      ]);
    });

    it('si una sección falla se guardan las otras y queda registrada', async () => {
      const { db, service, logger } = setup(async (url) => {
        if (url.endsWith('/resultados')) throw new Error('caído');
        return url.startsWith('https://example.com/baloncesto/') ? [buildNewsItem(slugOfSection(url), { publishedAt })] : [];
      });

      await service.refresh();

      expect(db.prepare("SELECT category FROM news WHERE feed = 'nba' ORDER BY id").pluck().all()).toEqual([
        'Noticias',
        'Rumores',
      ]);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ feed: 'nba', url: 'https://example.com/baloncesto/resultados' }),
        expect.any(String),
      );
    });

    it('un enlace repetido entre secciones conserva la del primer endpoint', async () => {
      const { db, service } = setup(async (url) =>
        url.startsWith('https://example.com/baloncesto/') ? [buildNewsItem('mismo', { publishedAt })] : [],
      );

      await service.refresh();

      expect(db.prepare("SELECT category FROM news WHERE feed = 'nba'").pluck().all()).toEqual(['Noticias']);
    });

    it('aplica la retención a las noticias de todas las secciones', async () => {
      const { db, service } = setup(async (url) =>
        url.endsWith('/rumores')
          ? [buildNewsItem('viejo', { publishedAt: Date.UTC(2026, 10, 20, 8) })]
          : url.startsWith('https://example.com/baloncesto/')
            ? [buildNewsItem(slugOfSection(url), { publishedAt })]
            : [],
      );

      await service.refresh();

      expect(db.prepare("SELECT category FROM news WHERE feed = 'nba' ORDER BY id").pluck().all()).toEqual([
        'Noticias',
        'Resultados',
      ]);
    });
  });

  it('entrega la rotación con fechas ISO', async () => {
    const { service } = setup(async () => [buildNewsItem('a', { publishedAt: Date.UTC(2026, 10, 24, 7, 32, 49) })]);
    await service.refresh();

    const rotation = service.nextRotation('national');

    expect(rotation.feed).toBe('national');
    expect(rotation.size).toBe(8);
    expect(rotation.items).toEqual([
      expect.objectContaining({ title: 'Titular a', publishedAt: '2026-11-24T07:32:49.000Z', category: 'Internacional' }),
    ]);
  });

  it('limita cada rotación al tamaño configurado y avanza por las noticias sin mostrar', async () => {
    const items = Array.from({ length: 7 }, (_, index) =>
      buildNewsItem(`n${index}`, { publishedAt: Date.UTC(2026, 10, 24, 0, index) }),
    );
    const { service } = setup(async (url) => (url === feedUrls.national ? items : []), undefined, 3);
    await service.refresh();

    const titles = () => service.nextRotation('national').items.map((item) => item.title);

    expect(titles()).toEqual(['Titular n6', 'Titular n5', 'Titular n4']);
    expect(titles()).toEqual(['Titular n3', 'Titular n2', 'Titular n1']);
    // Solo queda n0 sin mostrar: se reinicia el feed y se completa con las m\u00e1s recientes.
    expect(titles()).toEqual(['Titular n6', 'Titular n5', 'Titular n0']);
  });

  describe('feed de efemérides', () => {
    const TODAY = Date.UTC(2026, 10, 23, 23);
    const YESTERDAY = Date.UTC(2026, 10, 22, 23);

    it('refreshDaily solo consulta los feeds diarios y confirma que hay contenido de hoy', async () => {
      const fetchFeed = vi.fn(async (_url: string) => [buildNewsItem('wp', { publishedAt: TODAY })]);
      const { service } = setup(fetchFeed);

      await expect(service.refreshDaily()).resolves.toBe(true);

      expect(fetchFeed.mock.calls.map(([url]) => url)).toEqual([feedUrls.commemorations]);
    });

    it('refreshDaily sustituye las efemérides de ayer por las de hoy', async () => {
      const { db, repository, service } = setup(async () => [buildNewsItem('hoy', { publishedAt: TODAY })]);
      repository.saveItems('commemorations', [buildNewsItem('ayer', { publishedAt: YESTERDAY })]);

      await service.refreshDaily();

      expect(db.prepare("SELECT title FROM news WHERE feed = 'commemorations'").pluck().all()).toEqual(['Titular hoy']);
    });

    it('refreshDaily devuelve false si la consulta falla o no trae efemérides', async () => {
      const failing = setup(async () => {
        throw new Error('caído');
      });
      const empty = setup(async () => []);

      await expect(failing.service.refreshDaily()).resolves.toBe(false);
      await expect(empty.service.refreshDaily()).resolves.toBe(false);
    });

    it('no consulta dos veces a la vez el mismo feed aunque coincidan el refresco periódico y el diario', async () => {
      const fetchFeed = vi.fn(async (_url: string) => []);
      const { service } = setup(fetchFeed);

      await Promise.all([service.refresh(), service.refreshDaily()]);

      expect(fetchFeed.mock.calls.filter(([url]) => url === feedUrls.commemorations)).toHaveLength(1);
    });

    it('solo conserva y entrega las efemérides de hoy', async () => {
      const { db, repository, service } = setup(async () => []);
      repository.saveItems('commemorations', [
        buildNewsItem('hoy', { publishedAt: TODAY }),
        buildNewsItem('ayer', { publishedAt: YESTERDAY }),
      ]);

      expect(service.nextRotation('commemorations').items.map((item) => item.title)).toEqual(['Titular hoy']);

      await service.refresh();

      expect(db.prepare("SELECT title FROM news WHERE feed = 'commemorations'").pluck().all()).toEqual(['Titular hoy']);
    });

    it('no vuelve a consultar el proveedor si ya hay efemérides de hoy', async () => {
      const fetchFeed = vi.fn(async (url: string) =>
        url === feedUrls.commemorations ? [buildNewsItem('wp', { publishedAt: TODAY })] : [],
      );
      const { service } = setup(fetchFeed);

      await service.refresh();
      await service.refresh();

      expect(fetchFeed.mock.calls.filter(([url]) => url === feedUrls.commemorations)).toHaveLength(1);
    });

    it('reintenta en el siguiente refresco si el proveedor falló', async () => {
      let failing = true;
      const fetchFeed = vi.fn(async (url: string) => {
        if (url !== feedUrls.commemorations) return [];
        if (failing) throw new Error('caído');
        return [buildNewsItem('wp', { publishedAt: TODAY })];
      });
      const { service } = setup(fetchFeed);

      await service.refresh();
      expect(service.nextRotation('commemorations').items).toEqual([]);

      failing = false;
      await service.refresh();
      expect(service.nextRotation('commemorations').items).toHaveLength(1);
    });
  });

  describe('resultados de partidos (nba)', () => {
    const resultsUrl = 'https://example.com/espn/scoreboard';
    const HOUR_MS = 60 * 60 * 1000;
    // 00:30 del jueves en Madrid, dentro de la ventana, y 15:00 del miércoles, fuera de ella.
    const NIGHT = Date.UTC(2026, 10, 25, 23, 30);
    const AFTERNOON = Date.UTC(2026, 10, 25, 14);
    const gameItem = (slug: string, gameDay = '2026-11-24') =>
      buildNewsItem(slug, {
        publishedAt: Date.UTC(2026, 10, 25, 3),
        game: buildGameResult({ eventId: slug, gameDay }),
      });

    function setupGames(espn: NewsProvider['fetchFeed'], startAt: number, rotationSize = 5) {
      const db = openDatabase(IN_MEMORY_DATABASE);
      databases.push(db);
      const repository = createNewsRepository(db);
      let current = startAt;
      const articles: NewsProvider = { fetchFeed: vi.fn(async () => []) };
      const service = createNewsService({
        providers: { ...mapSources(() => articles), 'espn-nba': { fetchFeed: espn } },
        repository,
        feedEndpoints: {
          ...feedEndpoints,
          nba: [
            {
              url: resultsUrl,
              category: 'Resultados',
              source: 'espn-nba',
              schedule: { windows: parseFetchWindows('daily 00:00-09:00') as FetchWindows, minIntervalMs: 55 * 60 * 1000 },
            },
          ],
        },
        rotationSize,
        timeZone: 'Europe/Madrid',
        now: () => current,
      });
      return { db, repository, service, advance: (ms: number) => (current += ms) };
    }

    it('dentro de la ventana guarda los partidos con la categoría Resultados y los entrega con su detalle', async () => {
      const { db, service } = setupGames(async () => [gameItem('g1')], NIGHT);

      await service.refresh();

      expect(db.prepare("SELECT category FROM news WHERE feed = 'nba'").pluck().all()).toEqual(['Resultados']);
      expect(service.nextRotation('nba').items[0]?.game).toEqual(buildGameResult({ eventId: 'g1', gameDay: '2026-11-24' }));
    });

    it('respeta el intervalo mínimo entre consultas dentro de la ventana', async () => {
      const espn = vi.fn(async () => [gameItem('g1')]);
      const { service, advance } = setupGames(espn, NIGHT);

      await service.refresh();
      advance(30 * 60 * 1000);
      await service.refresh();
      expect(espn).toHaveBeenCalledTimes(1);

      advance(30 * 60 * 1000);
      await service.refresh();
      expect(espn).toHaveBeenCalledTimes(2);
    });

    it('fuera de la ventana no consulta mientras haya partidos guardados', async () => {
      const espn = vi.fn(async () => []);
      const { repository, service } = setupGames(espn, AFTERNOON);
      repository.saveItems('nba', [gameItem('g1')]);

      await service.refresh();

      expect(espn).not.toHaveBeenCalled();
    });

    it('fuera de la ventana y sin partidos hace una única consulta de recuperación por arranque', async () => {
      const espn = vi.fn(async () => []);
      const { service, advance } = setupGames(espn, AFTERNOON);

      await service.refresh();
      advance(HOUR_MS);
      await service.refresh();
      advance(HOUR_MS);
      await service.refresh();

      expect(espn).toHaveBeenCalledTimes(1);
    });

    it('conserva solo los partidos de la jornada más reciente', async () => {
      const { db, repository, service } = setupGames(async () => [gameItem('nuevo', '2026-11-25')], NIGHT);
      repository.saveItems('nba', [gameItem('viejo', '2026-11-24')]);

      await service.refresh();

      expect(db.prepare("SELECT title FROM news WHERE feed = 'nba'").pluck().all()).toEqual(['Titular nuevo']);
    });

    it('si la consulta falla no borra los partidos guardados y queda registrada', async () => {
      const logger = { warn: vi.fn() };
      const db = openDatabase(IN_MEMORY_DATABASE);
      databases.push(db);
      const repository = createNewsRepository(db);
      repository.saveItems('nba', [gameItem('g1')]);
      const service = createNewsService({
        providers: mapSources(() => ({
          fetchFeed: async () => {
            throw new Error('caído');
          },
        })),
        repository,
        feedEndpoints: {
          ...feedEndpoints,
          nba: [{ url: resultsUrl, source: 'espn-nba', schedule: { windows: 'always', minIntervalMs: 0 } }],
        },
        rotationSize: 5,
        timeZone: 'Europe/Madrid',
        logger,
        now: () => NIGHT,
      });

      await service.refresh();

      expect(repository.hasGames('nba')).toBe(true);
      expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ feed: 'nba', url: resultsUrl }), expect.any(String));
    });

    it('cada rotación incluye como mucho el 60 % de partidos y completa con noticias', async () => {
      const { repository, service } = setupGames(async () => [], NIGHT);
      repository.saveItems('nba', [
        ...['g1', 'g2', 'g3', 'g4', 'g5'].map((slug) => gameItem(slug)),
        ...['a1', 'a2', 'a3'].map((slug) => buildNewsItem(slug, { publishedAt: Date.UTC(2026, 10, 25, 9) })),
      ]);

      const items = service.nextRotation('nba').items;

      expect(items).toHaveLength(5);
      expect(items.filter((item) => item.game)).toHaveLength(3);
      expect(items.slice(0, 3).every((item) => item.game)).toBe(true);
    });
  });

  describe('clasificación de la NBA', () => {
    const standingsFetchedAt = Date.UTC(2026, 10, 24, 6);
    const nbaGame = (slug: string) =>
      buildNewsItem(slug, { publishedAt: Date.UTC(2026, 10, 24, 3), game: buildGameResult({ eventId: slug }) });
    const nbaArticle = (slug: string) => buildNewsItem(slug, { publishedAt: Date.UTC(2026, 10, 24, 9) });

    function setupStandings(current: ReturnType<NbaStandingsService['current']>, rotationSize = 5) {
      const db = openDatabase(IN_MEMORY_DATABASE);
      databases.push(db);
      const repository = createNewsRepository(db);
      repository.saveItems('nba', [
        ...['g1', 'g2', 'g3', 'g4'].map(nbaGame),
        ...['a1', 'a2', 'a3'].map(nbaArticle),
      ]);
      const refresh = vi.fn(async () => undefined);
      const provider: NewsProvider = { fetchFeed: vi.fn(async () => []) };
      const service = createNewsService({
        providers: mapSources(() => provider),
        repository,
        feedEndpoints,
        nbaStandings: { refresh, current: () => current },
        rotationSize,
        timeZone: 'Europe/Madrid',
        now: () => NOW,
      });
      return { service, refresh };
    }

    it('ocupa un hueco fijo tras los resultados: tres partidos, la clasificación y una noticia', () => {
      const { service } = setupStandings({ standings: buildNbaStandings(), fetchedAt: standingsFetchedAt });

      const items = service.nextRotation('nba').items;

      expect(items).toHaveLength(5);
      expect(items.map((item) => (item.game ? 'partido' : item.standings ? 'clasificación' : 'noticia'))).toEqual([
        'partido',
        'partido',
        'partido',
        'clasificación',
        'noticia',
      ]);
      expect(items[3]).toEqual({
        id: -1,
        title: 'Clasificación NBA',
        link: 'https://www.espn.com/nba/standings',
        description: '',
        enclosureUrl: '',
        guid: 'espn-nba:standings',
        publishedAt: '2026-11-24T06:00:00.000Z',
        category: 'Clasificación',
        standings: buildNbaStandings(),
      });
    });

    it('sin clasificación la rotación se llena como siempre', () => {
      const { service } = setupStandings(null);

      const items = service.nextRotation('nba').items;

      expect(items).toHaveLength(5);
      expect(items.some((item) => item.standings)).toBe(false);
    });

    it('solo se añade al feed de la NBA', () => {
      const { service } = setupStandings({ standings: buildNbaStandings(), fetchedAt: standingsFetchedAt });

      expect(service.nextRotation('national').items.some((item) => item.standings)).toBe(false);
    });

    it('no se añade cuando la rotación tiene un único hueco', () => {
      const { service } = setupStandings({ standings: buildNbaStandings(), fetchedAt: standingsFetchedAt }, 1);

      expect(service.nextRotation('nba').items.some((item) => item.standings)).toBe(false);
    });

    it('el refresco consulta también la clasificación', async () => {
      const { service, refresh } = setupStandings(null);

      await service.refresh();

      expect(refresh).toHaveBeenCalledTimes(1);
    });
  });
});
