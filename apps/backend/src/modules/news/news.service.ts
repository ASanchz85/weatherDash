import type { ServiceLogger } from '../../shared/service-logger.js';
import type { NbaStandingsService } from './espn-nba/standings.service.js';
import { endpointSource, isDailyFeed, type NewsSource, type ResolvedFeedEndpoint } from './news.feeds.js';
import type { NewsRepository } from './news.repository.js';
import { startOfDay, startOfPreviousDay } from './news.retention.js';
import { isWithinWindows } from './news.schedule.js';
import {
  NEWS_FEEDS,
  type NewsFeed,
  type NewsItemDto,
  type NewsProvider,
  type NewsRotation,
  type ParsedNewsItem,
} from './news.types.js';

/** Proporción máxima de partidos en cada rotación: 3 de cada 5 con el tamaño por defecto. */
const GAME_SHARE_PER_ROTATION = 0.6;

/** Feed que intercala la tarjeta de clasificación, con título y enlace propios. */
const STANDINGS_FEED: NewsFeed = 'nba';
const STANDINGS_ITEM_ID = -1;
const STANDINGS_TITLE = 'Clasificación NBA';
const STANDINGS_CATEGORY = 'Clasificación';
const STANDINGS_LINK = 'https://www.espn.com/nba/standings';

export interface NewsServiceOptions {
  /** Proveedor que sabe leer cada tipo de endpoint. */
  providers: Record<NewsSource, NewsProvider>;
  repository: NewsRepository;
  feedEndpoints: Record<NewsFeed, readonly ResolvedFeedEndpoint[]>;
  /** Clasificación de la NBA; si falta, el feed de la NBA solo entrega noticias y resultados. */
  nbaStandings?: NbaStandingsService | undefined;
  /** Máximo de noticias que se entregan en cada rotación de un feed. */
  rotationSize: number;
  /** Zona horaria que define qué es «hoy» y «ayer». */
  timeZone: string;
  logger?: ServiceLogger;
  now?: () => number;
}

export interface NewsService {
  /** Consulta los feeds y actualiza la base de datos; los fallos de un feed no afectan a los demás. */
  refresh(): Promise<void>;
  /** Renueva los feeds que solo valen un día; devuelve false si alguno sigue sin contenido de hoy. */
  refreshDaily(): Promise<boolean>;
  nextRotation(feed: NewsFeed): NewsRotation;
}

export function createNewsService({
  providers,
  repository,
  feedEndpoints,
  nbaStandings,
  rotationSize,
  timeZone,
  logger,
  now = Date.now,
}: NewsServiceOptions): NewsService {
  let pending: Promise<void> | null = null;
  const feedsInFlight = new Map<NewsFeed, Promise<void>>();
  const lastFetchedAt = new Map<string, number>();
  const catchUpTried = new Set<string>();
  const gameCap = Math.ceil(rotationSize * GAME_SHARE_PER_ROTATION);

  /** Un endpoint con ventanas solo se consulta dentro de ellas y con un mínimo entre consultas; fuera, una única vez por arranque si no hay partidos guardados. */
  function mayFetch(feed: NewsFeed, { url, schedule }: ResolvedFeedEndpoint): boolean {
    if (!schedule) return true;
    const instant = now();
    const last = lastFetchedAt.get(url);
    if (last !== undefined && instant - last < schedule.minIntervalMs) return false;
    if (isWithinWindows(instant, timeZone, schedule.windows)) return true;
    if (catchUpTried.has(url) || repository.hasGames(feed)) return false;
    catchUpTried.add(url);
    return true;
  }

  async function refreshFeedOnce(feed: NewsFeed): Promise<void> {
    const todayStart = startOfDay(now(), timeZone);
    const isDaily = isDailyFeed(feed);
    const cutoff = isDaily ? todayStart : startOfPreviousDay(now(), timeZone);
    repository.deleteOlderThan(cutoff, feed);
    if (isDaily && repository.hasItemsSince(feed, todayStart)) return;

    const results = await Promise.allSettled(
      feedEndpoints[feed]
        .filter((endpoint) => mayFetch(feed, endpoint))
        .map(async (endpoint): Promise<ParsedNewsItem[]> => {
          const { url, category } = endpoint;
          try {
            const items = await providers[endpointSource(feed, endpoint)].fetchFeed(url);
            lastFetchedAt.set(url, now());
            return category === undefined ? items : items.map((item) => ({ ...item, category }));
          } catch (error) {
            logger?.warn({ err: error, feed, url }, 'No se pudo actualizar el feed de noticias');
            throw error;
          }
        }),
    );
    const items = results
      .flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
      .filter((item) => item.publishedAt >= cutoff);
    repository.saveItems(feed, items);

    // Los resultados solo valen de la jornada más reciente.
    const latestGameDay = items.reduce<string | null>(
      (latest, { game }) => (game && (latest === null || game.gameDay > latest) ? game.gameDay : latest),
      null,
    );
    if (latestGameDay !== null) repository.deleteGamesBefore(feed, latestGameDay);
  }

  /** Un feed no se consulta dos veces a la vez, aunque lo pidan el refresco periódico y el diario. */
  function refreshFeed(feed: NewsFeed): Promise<void> {
    const inFlight = feedsInFlight.get(feed);
    if (inFlight) return inFlight;

    const request = refreshFeedOnce(feed).finally(() => feedsInFlight.delete(feed));
    feedsInFlight.set(feed, request);
    return request;
  }

  async function refreshOnce(): Promise<void> {
    await Promise.all([...NEWS_FEEDS.map(refreshFeed), nbaStandings?.refresh()]);
  }

  return {
    refresh() {
      pending ??= refreshOnce().finally(() => {
        pending = null;
      });
      return pending;
    },
    async refreshDaily() {
      const dailyFeeds = NEWS_FEEDS.filter(isDailyFeed);
      await Promise.all(dailyFeeds.map(refreshFeed));
      const todayStart = startOfDay(now(), timeZone);
      return dailyFeeds.every((feed) => repository.hasItemsSince(feed, todayStart));
    },
    nextRotation(feed) {
      const sinceMs = isDailyFeed(feed) ? startOfDay(now(), timeZone) : undefined;
      const current = feed === STANDINGS_FEED && rotationSize > 1 ? nbaStandings?.current() : null;
      // La clasificación ocupa un hueco fijo: el resto de la rotación son partidos y noticias o rumores.
      const batchSize = current ? rotationSize - 1 : rotationSize;
      const items: NewsItemDto[] = repository.takeNextBatch(feed, batchSize, sinceMs, gameCap).map((item) => ({
        id: item.id,
        title: item.title,
        link: item.link,
        description: item.description,
        enclosureUrl: item.enclosureUrl,
        guid: item.guid,
        publishedAt: new Date(item.publishedAt).toISOString(),
        category: item.category,
        ...(item.game && { game: item.game }),
      }));
      if (current) {
        const standingsItem: NewsItemDto = {
          id: STANDINGS_ITEM_ID,
          title: STANDINGS_TITLE,
          link: STANDINGS_LINK,
          description: '',
          enclosureUrl: '',
          guid: 'espn-nba:standings',
          publishedAt: new Date(current.fetchedAt).toISOString(),
          category: STANDINGS_CATEGORY,
          standings: current.standings,
        };
        // Los resultados van primero; la clasificación, justo después.
        const gameCount = items.filter(({ game }) => game).length;
        items.splice(gameCount, 0, standingsItem);
      }
      return { feed, size: rotationSize, items };
    },
  };
}
