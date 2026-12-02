import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { NEWS_FEEDS } from '../modules/news/news.types.js';
import { ConfigError, loadConfig } from './env.js';
import { DEFAULT_DATABASE_PATH, ROOT_PATH } from './paths.js';

describe('loadConfig', () => {
  it('aplica valores por defecto razonables', () => {
    const config = loadConfig({});

    expect(config.port).toBe(3000);
    expect(config.staticDir).toBeNull();
    expect(config.weather).toMatchObject({
      locationName: 'Navaluenga',
      fallbackLocationName: 'Ávila',
      countryCode: 'ES',
      coordinates: null,
      refreshIntervalMs: 900000,
    });
    expect(config.ui).toEqual({ rotationIntervalMs: 300000, newsItemDurationMs: 60000, pinnedScreen: null });
    expect(config.news).toEqual({
      feedEndpoints: {
        national: [{ url: 'https://www.europapress.es/rss/rss.aspx?ch=66' }],
        international: [{ url: 'https://www.europapress.es/rss/rss.aspx?ch=69' }],
        economy: [{ url: 'https://e00-expansion.uecdn.es/rss/economia.xml' }],
        markets: [{ url: 'https://e00-expansion.uecdn.es/rss/mercados.xml' }],
        commemorations: [{ url: 'https://es.wikipedia.org/api/rest_v1/feed/onthisday/events/{MM}/{DD}' }],
        motorsport: [{ url: 'https://es.motorsport.com/rss/all/news/' }],
        nba: [
          { url: 'https://www.nbamaniacs.com/noticias/feed/', category: 'Noticias' },
          {
            url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
            category: 'Resultados',
            source: 'espn-nba',
            schedule: {
              windows: [
                { days: [0, 1, 2, 3, 4, 5, 6], startMinute: 0, endMinute: 540 },
                { days: [6, 0], startMinute: 1020, endMinute: 1440 },
              ],
              minIntervalMs: 3300000,
            },
          },
          { url: 'https://www.nbamaniacs.com/rumores-nba/feed/', category: 'Rumores' },
        ],
      },
      nbaStandings: {
        url: 'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings',
        schedule: {
          windows: [
            { days: [0, 1, 2, 3, 4, 5, 6], startMinute: 0, endMinute: 540 },
            { days: [6, 0], startMinute: 1020, endMinute: 1440 },
          ],
          minIntervalMs: 3300000,
        },
      },
      refreshIntervalMs: 3600000,
      requestTimeoutMs: 8000,
      rotationSize: 5,
    });
  });

  it('permite configurar los feeds de noticias y su temporización', () => {
    const config = loadConfig({
      NEWS_FEED_NATIONAL_URL: 'https://example.com/nacional.xml',
      NEWS_REFRESH_INTERVAL: '120000',
      UI_NEWS_ITEM_DURATION: '30000',
      NEWS_FEED_MARKETS_URL: '',
      NEWS_ROTATION_SIZE: '8',
    });

    expect(config.news.rotationSize).toBe(8);
    expect(config.news.feedEndpoints.national).toEqual([{ url: 'https://example.com/nacional.xml' }]);
    expect(config.news.feedEndpoints.markets).toEqual([{ url: 'https://e00-expansion.uecdn.es/rss/mercados.xml' }]);
    expect(config.news.refreshIntervalMs).toBe(120000);
    expect(config.ui.newsItemDurationMs).toBe(30000);
  });

  it('permite sobrescribir la URL de cada endpoint con su variable de entorno', () => {
    const config = loadConfig({
      NEWS_FEED_MOTORSPORT_URL: 'https://example.com/motor.xml',
      NEWS_FEED_NBA_RESULTS_URL: 'https://example.com/nba-resultados.xml',
    });

    expect(config.news.feedEndpoints.motorsport).toEqual([{ url: 'https://example.com/motor.xml' }]);
    expect(config.news.feedEndpoints.nba.map(({ url }) => url)).toEqual([
      'https://www.nbamaniacs.com/noticias/feed/',
      'https://example.com/nba-resultados.xml',
      'https://www.nbamaniacs.com/rumores-nba/feed/',
    ]);
    expect(() => loadConfig({ NEWS_FEED_NBA_RUMORS_URL: 'no-es-url' })).toThrow(ConfigError);
  });

  it('la clasificación de la NBA usa su URL y las ventanas de los resultados', () => {
    const config = loadConfig({
      NEWS_FEED_NBA_STANDINGS_URL: 'https://example.com/clasificacion',
      NEWS_NBA_RESULTS_WINDOWS: 'mon 01:00-05:30',
    });

    expect(config.news.nbaStandings).toEqual({
      url: 'https://example.com/clasificacion',
      schedule: { windows: [{ days: [1], startMinute: 60, endMinute: 330 }], minIntervalMs: 3300000 },
    });
    expect(() => loadConfig({ NEWS_FEED_NBA_STANDINGS_URL: 'no-es-url' })).toThrow(ConfigError);
  });

  describe('NEWS_NBA_RESULTS_WINDOWS', () => {
    const resultsSchedule = (env: NodeJS.ProcessEnv) => loadConfig(env).news.feedEndpoints.nba[1]?.schedule;

    it('permite sobrescribir las ventanas de consulta de los resultados', () => {
      expect(resultsSchedule({ NEWS_NBA_RESULTS_WINDOWS: 'mon 01:00-05:30' })?.windows).toEqual([
        { days: [1], startMinute: 60, endMinute: 330 },
      ]);
    });

    it('permite desactivar la restricción horaria con always', () => {
      expect(resultsSchedule({ NEWS_NBA_RESULTS_WINDOWS: 'always' })?.windows).toBe('always');
    });

    it('rechaza ventanas con formato no válido', () => {
      expect(() => loadConfig({ NEWS_NBA_RESULTS_WINDOWS: 'por la noche' })).toThrow(/NEWS_NBA_RESULTS_WINDOWS/);
    });
  });

  it('permite configurar o desactivar la rotación de vistas', () => {
    expect(loadConfig({ UI_ROTATION_INTERVAL: '60000' }).ui.rotationIntervalMs).toBe(60000);
    expect(loadConfig({ UI_ROTATION_INTERVAL: '0' }).ui.rotationIntervalMs).toBe(0);
    expect(loadConfig({ UI_ROTATION_INTERVAL: '' }).ui.rotationIntervalMs).toBe(300000);
  });

  describe('UI_PINNED_SCREEN', () => {
    it('por defecto no fija ninguna pantalla: 0 y vacío muestran todas', () => {
      expect(loadConfig({}).ui.pinnedScreen).toBeNull();
      expect(loadConfig({ UI_PINNED_SCREEN: '0' }).ui.pinnedScreen).toBeNull();
      expect(loadConfig({ UI_PINNED_SCREEN: '' }).ui.pinnedScreen).toBeNull();
    });

    it.each(['weather-1', 'weather-2'])('acepta la pantalla del tiempo %s', (screen) => {
      expect(loadConfig({ UI_PINNED_SCREEN: screen }).ui.pinnedScreen).toBe(screen);
    });

    it.each(NEWS_FEEDS)('acepta la pantalla de noticias del feed %s', (feed) => {
      expect(loadConfig({ UI_PINNED_SCREEN: `news-${feed}` }).ui.pinnedScreen).toBe(`news-${feed}`);
    });

    it('rechaza una pantalla desconocida listando las opciones', () => {
      expect(() => loadConfig({ UI_PINNED_SCREEN: 'weather-3' })).toThrow(ConfigError);
      expect(() => loadConfig({ UI_PINNED_SCREEN: 'weather-3' })).toThrow(/UI_PINNED_SCREEN/);
    });
  });

  it('interpreta coordenadas explícitas y trata las variables vacías como no definidas', () => {
    const config = loadConfig({
      WEATHER_LATITUDE: '40.65',
      WEATHER_LONGITUDE: '-4.70',
      WEATHER_TIMEZONE: '',
    });

    expect(config.weather.coordinates).toEqual({ latitude: 40.65, longitude: -4.7 });
    expect(config.weather.timezone).toBeNull();
  });

  it('ubica la base de datos en data/ por defecto y resuelve rutas relativas desde la raíz', () => {
    expect(loadConfig({}).databasePath).toBe(DEFAULT_DATABASE_PATH);
    expect(loadConfig({ DATABASE_PATH: '' }).databasePath).toBe(DEFAULT_DATABASE_PATH);
    expect(loadConfig({ DATABASE_PATH: 'otra/db.sqlite' }).databasePath).toBe(
      join(ROOT_PATH, 'otra/db.sqlite'),
    );
    expect(loadConfig({ DATABASE_PATH: '/var/lib/wd.db' }).databasePath).toBe('/var/lib/wd.db');
  });

  it('sirve el frontend compilado solo en producción', () => {
    expect(loadConfig({ NODE_ENV: 'production' }).staticDir).toMatch(/frontend[\\/]dist$/);
  });

  it('rechaza configuraciones no válidas', () => {
    expect(() => loadConfig({ WEATHER_LATITUDE: '40.65' })).toThrow(ConfigError);
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(ConfigError);
    expect(() => loadConfig({ WEATHER_REFRESH_INTERVAL: '1000' })).toThrow(ConfigError);
    expect(() => loadConfig({ UI_ROTATION_INTERVAL: '5000' })).toThrow(ConfigError);
    expect(() => loadConfig({ UI_ROTATION_INTERVAL: '-1' })).toThrow(ConfigError);
    expect(() => loadConfig({ NEWS_FEED_NATIONAL_URL: 'no-es-url' })).toThrow(ConfigError);
    expect(() => loadConfig({ NEWS_REFRESH_INTERVAL: '1000' })).toThrow(ConfigError);
    expect(() => loadConfig({ NEWS_ROTATION_SIZE: '0' })).toThrow(ConfigError);
    expect(() => loadConfig({ NEWS_ROTATION_SIZE: '21' })).toThrow(ConfigError);
    expect(() => loadConfig({ NEWS_ROTATION_SIZE: '2.5' })).toThrow(ConfigError);
    expect(() => loadConfig({ UI_NEWS_ITEM_DURATION: '100' })).toThrow(ConfigError);
  });
});
