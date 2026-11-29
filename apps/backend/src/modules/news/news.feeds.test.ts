import { describe, expect, it } from 'vitest';

import {
  feedEndpoints,
  isDailyFeed,
  isNewsFeed,
  mapFeeds,
  NEWS_FEED_DEFINITIONS,
  NEWS_FEEDS,
  NEWS_SOURCES,
  type NewsSource,
} from './news.feeds.js';

const KNOWN_SOURCES: readonly NewsSource[] = NEWS_SOURCES;

describe('registro de feeds de noticias', () => {
  const definitions = NEWS_FEEDS.map((feed) => ({ feed, ...NEWS_FEED_DEFINITIONS[feed], endpoints: feedEndpoints(feed) }));
  const endpoints = definitions.flatMap(({ feed, endpoints }) => endpoints.map((endpoint) => ({ feed, ...endpoint })));

  it('cada feed declara una fuente conocida y al menos un endpoint con URL por defecto v\u00e1lida', () => {
    definitions.forEach(({ source, endpoints }) => {
      expect(KNOWN_SOURCES).toContain(source);
      expect(endpoints.length).toBeGreaterThan(0);
    });
    endpoints.forEach(({ defaultUrl }) => expect(() => new URL(defaultUrl)).not.toThrow());
  });

  it('las variables de entorno siguen el patr\u00f3n NEWS_FEED_<ID>[_<SECCI\u00d3N>]_URL y no se repiten', () => {
    endpoints.forEach(({ feed, envVar }) => expect(envVar).toMatch(new RegExp(`^NEWS_FEED_${feed.toUpperCase()}(_[A-Z]+)?_URL$`)));
    expect(new Set(endpoints.map(({ envVar }) => envVar)).size).toBe(endpoints.length);
  });

  it('los feeds con varios endpoints fijan una categor\u00eda cerrada en cada uno', () => {
    definitions
      .filter(({ endpoints }) => endpoints.length > 1)
      .forEach(({ endpoints }) => endpoints.forEach(({ category }) => expect(category).toBeTruthy()));
    expect(feedEndpoints('nba').map(({ category }) => category)).toEqual(['Noticias', 'Resultados', 'Rumores']);
  });

  it('los resultados de la NBA vienen de ESPN y solo se consultan en ventanas horarias', () => {
    const results = feedEndpoints('nba').find(({ category }) => category === 'Resultados');

    expect(results?.source).toBe('espn-nba');
    expect(results?.schedule).toMatchObject({ windowsEnvVar: 'NEWS_NBA_RESULTS_WINDOWS', minIntervalMs: 55 * 60 * 1000 });
    expect(endpoints.filter(({ schedule }) => schedule)).toHaveLength(1);
  });

  it('solo las efem\u00e9rides son un feed diario', () => {
    expect(NEWS_FEEDS.filter(isDailyFeed)).toEqual(['commemorations']);
  });

  it('isNewsFeed distingue los feeds del registro de cualquier otro texto', () => {
    expect(isNewsFeed('national')).toBe(true);
    expect(isNewsFeed('deportes')).toBe(false);
    expect(isNewsFeed('constructor')).toBe(false);
  });

  it('mapFeeds crea un valor por feed en el orden del registro', () => {
    const record = mapFeeds((feed) => feed.length);

    expect(Object.keys(record)).toEqual([...NEWS_FEEDS]);
    expect(record.national).toBe('national'.length);
  });
});
