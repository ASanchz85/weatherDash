import type { FetchSchedule } from './news.schedule.js';

/** Proveedores que saben leer un tipo de feed; varios feeds pueden compartir uno. */
export const NEWS_SOURCES = [
  'europa-press',
  'expansion',
  'commemorations',
  'motorsport',
  'nba',
  'espn-nba',
] as const;
export type NewsSource = (typeof NEWS_SOURCES)[number];

interface NewsFeedEndpoint {
  /** Variable de entorno que sobrescribe la URL del endpoint. */
  envVar: string;
  defaultUrl: string;
  /** Categoría cerrada que sustituye a la que publique el proveedor en cada noticia del endpoint. */
  category?: string;
  /** Proveedor propio del endpoint cuando no es el del feed. */
  source?: NewsSource;
  /** Restringe cuándo se consulta el endpoint; `windowsEnvVar` permite sobrescribir las ventanas. */
  schedule?: {
    windowsEnvVar: string;
    defaultWindows: string;
    minIntervalMs: number;
  };
}

/** Endpoint con la URL y la política de consulta ya resueltas desde la configuración. */
export interface ResolvedFeedEndpoint {
  url: string;
  category?: string;
  source?: NewsSource;
  schedule?: FetchSchedule;
}

interface NewsFeedDefinition {
  source: NewsSource;
  /** Un feed se nutre de uno o varios endpoints; sus noticias se guardan juntas. */
  endpoints: readonly NewsFeedEndpoint[];
  /** El contenido solo vale el día en que se publica (efemérides): se conserva hoy y se consulta una vez al día. */
  daily?: true;
}

/** Hora de Madrid: partidos de noche y, en fin de semana, también los de tarde. La última consulta de la noche cae entre las 08:00 y las 09:00. */
export const NBA_RESULTS_SCHEDULE = {
  windowsEnvVar: 'NEWS_NBA_RESULTS_WINDOWS',
  defaultWindows: 'daily 00:00-09:00; sat,sun 17:00-24:00',
  minIntervalMs: 55 * 60 * 1000,
} as const;

/** La clasificación solo cambia cuando acaban partidos: se consulta con las mismas ventanas que los resultados. */
export const NBA_STANDINGS_ENDPOINT = {
  envVar: 'NEWS_FEED_NBA_STANDINGS_URL',
  defaultUrl: 'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings',
  schedule: NBA_RESULTS_SCHEDULE,
} as const;

/** Fuente única de los feeds de noticias: de aquí salen los tipos, la configuración, las pantallas fijables y los proveedores. */
export const NEWS_FEED_DEFINITIONS = {
  national: {
    source: 'europa-press',
    endpoints: [
      { envVar: 'NEWS_FEED_NATIONAL_URL', defaultUrl: 'https://www.europapress.es/rss/rss.aspx?ch=66' },
    ],
  },
  international: {
    source: 'europa-press',
    endpoints: [
      { envVar: 'NEWS_FEED_INTERNATIONAL_URL', defaultUrl: 'https://www.europapress.es/rss/rss.aspx?ch=69' },
    ],
  },
  economy: {
    source: 'expansion',
    endpoints: [{ envVar: 'NEWS_FEED_ECONOMY_URL', defaultUrl: 'https://e00-expansion.uecdn.es/rss/economia.xml' }],
  },
  markets: {
    source: 'expansion',
    endpoints: [{ envVar: 'NEWS_FEED_MARKETS_URL', defaultUrl: 'https://e00-expansion.uecdn.es/rss/mercados.xml' }],
  },
  commemorations: {
    source: 'commemorations',
    endpoints: [
      {
        envVar: 'NEWS_FEED_COMMEMORATIONS_URL',
        // {MM} y {DD} se sustituyen por el mes y el día locales de hoy.
        defaultUrl: 'https://es.wikipedia.org/api/rest_v1/feed/onthisday/events/{MM}/{DD}',
      },
    ],
    daily: true,
  },
  motorsport: {
    source: 'motorsport',
    endpoints: [{ envVar: 'NEWS_FEED_MOTORSPORT_URL', defaultUrl: 'https://es.motorsport.com/rss/all/news/' }],
  },
  nba: {
    source: 'nba',
    // Si un enlace sale en varias secciones se conserva el del primer endpoint.
    endpoints: [
      {
        envVar: 'NEWS_FEED_NBA_NEWS_URL',
        defaultUrl: 'https://www.nbamaniacs.com/noticias/feed/',
        category: 'Noticias',
      },
      {
        envVar: 'NEWS_FEED_NBA_RESULTS_URL',
        defaultUrl: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
        category: 'Resultados',
        source: 'espn-nba',
        schedule: NBA_RESULTS_SCHEDULE,
      },
      {
        envVar: 'NEWS_FEED_NBA_RUMORS_URL',
        defaultUrl: 'https://www.nbamaniacs.com/rumores-nba/feed/',
        category: 'Rumores',
      },
    ],
  },
} as const satisfies Record<string, NewsFeedDefinition>;

/** Origen de la petición; es independiente de la categoría que publica el proveedor en cada noticia. */
export type NewsFeed = keyof typeof NEWS_FEED_DEFINITIONS;

export const NEWS_FEEDS = Object.keys(NEWS_FEED_DEFINITIONS) as readonly NewsFeed[];

export type NewsFeedEnvVar = (typeof NEWS_FEED_DEFINITIONS)[NewsFeed]['endpoints'][number]['envVar'];

export type NewsFeedWindowsEnvVar = Extract<
  (typeof NEWS_FEED_DEFINITIONS)[NewsFeed]['endpoints'][number],
  { schedule: unknown }
>['schedule']['windowsEnvVar'];

export function feedEndpoints(feed: NewsFeed): readonly NewsFeedEndpoint[] {
  return NEWS_FEED_DEFINITIONS[feed].endpoints;
}

/** Proveedor que lee un endpoint: el suyo si lo declara y, si no, el del feed. */
export function endpointSource(feed: NewsFeed, endpoint: { source?: NewsSource }): NewsSource {
  return endpoint.source ?? NEWS_FEED_DEFINITIONS[feed].source;
}

export function isNewsFeed(value: string): value is NewsFeed {
  return Object.hasOwn(NEWS_FEED_DEFINITIONS, value);
}

export function isDailyFeed(feed: NewsFeed): boolean {
  return 'daily' in NEWS_FEED_DEFINITIONS[feed];
}

/** Construye un registro con un valor por feed, siguiendo el orden de `NEWS_FEEDS`. */
export function mapFeeds<T>(build: (feed: NewsFeed) => T): Record<NewsFeed, T> {
  return Object.fromEntries(NEWS_FEEDS.map((feed) => [feed, build(feed)])) as Record<NewsFeed, T>;
}

/** Construye un registro con un valor por proveedor, siguiendo el orden de `NEWS_SOURCES`. */
export function mapSources<T>(build: (source: NewsSource) => T): Record<NewsSource, T> {
  return Object.fromEntries(NEWS_SOURCES.map((source) => [source, build(source)])) as Record<NewsSource, T>;
}
