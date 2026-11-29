import type { SqliteDatabase } from '../../database/database.js';
import type { GameResult, NewsFeed, NewsItem, ParsedNewsItem } from './news.types.js';

interface NewsRow {
  id: number;
  feed: NewsFeed;
  title: string;
  link: string;
  description: string;
  enclosure_url: string;
  guid: string;
  pub_date: number;
  category: string;
  payload: string | null;
}

export interface NewsRepository {
  /**
   * Guarda las noticias nuevas; las ya existentes (misma URL) se ignoran, salvo los resultados de partidos,
   * que se actualizan conservando si ya se mostraron. Devuelve cuántas filas se insertaron o actualizaron.
   */
  saveItems(feed: NewsFeed, items: readonly ParsedNewsItem[]): number;
  /** Elimina las noticias publicadas antes del instante indicado, de todos los feeds o solo del indicado. */
  deleteOlderThan(cutoffMs: number, feed?: NewsFeed): number;
  /** Elimina los resultados de partidos de jornadas anteriores a la indicada (`AAAA-MM-DD`). */
  deleteGamesBefore(feed: NewsFeed, gameDay: string): number;
  /** Indica si el feed tiene alguna noticia publicada desde el instante indicado. */
  hasItemsSince(feed: NewsFeed, sinceMs: number): boolean;
  /** Indica si el feed tiene algún resultado de partido guardado. */
  hasGames(feed: NewsFeed): boolean;
  /**
   * Elige hasta `limit` noticias del feed, con los resultados de partidos primero, y las marca como mostradas.
   * Entre las no mostradas entran como máximo `gameCap` partidos, salvo que falten noticias con que completar.
   * Si no hay suficientes sin mostrar, reinicia el estado del feed y completa con las más recientes.
   * Con `sinceMs` solo se consideran las publicadas desde ese instante.
   */
  takeNextBatch(feed: NewsFeed, limit: number, sinceMs?: number, gameCap?: number): NewsItem[];
}

function toItem(row: NewsRow): NewsItem {
  return {
    id: row.id,
    feed: row.feed,
    title: row.title,
    link: row.link,
    description: row.description,
    enclosureUrl: row.enclosure_url,
    guid: row.guid,
    publishedAt: row.pub_date,
    category: row.category,
    ...(row.payload !== null && { game: JSON.parse(row.payload) as GameResult }),
  };
}

const isGame = (row: NewsRow): boolean => row.payload !== null;

/** Resultados primero y, dentro de cada grupo, lo más reciente primero. */
function byPriority(a: NewsRow, b: NewsRow): number {
  return Number(isGame(b)) - Number(isGame(a)) || b.pub_date - a.pub_date || b.id - a.id;
}

/** De filas ya ordenadas por prioridad toma hasta `limit`; los partidos pasan de `gameCap` solo si faltan noticias. */
function pickBatch(rows: readonly NewsRow[], limit: number, gameCap: number): NewsRow[] {
  const games = rows.filter(isGame);
  const articles = rows.filter((row) => !isGame(row));
  const gameCount = Math.min(games.length, limit, Math.max(gameCap, limit - articles.length));
  return [...games.slice(0, gameCount), ...articles.slice(0, limit - gameCount)];
}

export function createNewsRepository(db: SqliteDatabase): NewsRepository {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO news (feed, title, link, description, enclosure_url, guid, pub_date, category, payload)
     VALUES (@feed, @title, @link, @description, @enclosureUrl, @guid, @publishedAt, @category, @payload)`,
  );
  const upsertGame = db.prepare(
    `INSERT INTO news (feed, title, link, description, enclosure_url, guid, pub_date, category, payload)
     VALUES (@feed, @title, @link, @description, @enclosureUrl, @guid, @publishedAt, @category, @payload)
     ON CONFLICT (link) DO UPDATE SET
       title = excluded.title, description = excluded.description, enclosure_url = excluded.enclosure_url,
       pub_date = excluded.pub_date, category = excluded.category, payload = excluded.payload`,
  );
  const deleteOlder = db.prepare('DELETE FROM news WHERE pub_date < ?');
  const deleteOlderInFeed = db.prepare('DELETE FROM news WHERE pub_date < ? AND feed = ?');
  const deleteGamesOlder = db.prepare(
    `DELETE FROM news WHERE feed = ? AND payload IS NOT NULL AND json_extract(payload, '$.gameDay') < ?`,
  );
  const countSince = db.prepare('SELECT COUNT(*) FROM news WHERE feed = ? AND pub_date >= ?').pluck();
  const countGames = db.prepare('SELECT COUNT(*) FROM news WHERE feed = ? AND payload IS NOT NULL').pluck();
  const selectUnshown = db.prepare('SELECT * FROM news WHERE feed = ? AND pub_date >= ? AND has_been_shown = 0');
  const selectNewest = db.prepare('SELECT * FROM news WHERE feed = ? AND pub_date >= ?');
  const resetShown = db.prepare('UPDATE news SET has_been_shown = 0 WHERE feed = ?');
  const markShown = db.prepare('UPDATE news SET has_been_shown = 1 WHERE id = ?');

  const saveMany = db.transaction((feed: NewsFeed, items: readonly ParsedNewsItem[]) =>
    items.reduce((changed, { game, ...item }) => {
      const params = { feed, ...item, payload: game ? JSON.stringify(game) : null };
      return changed + (game ? upsertGame : insert).run(params).changes;
    }, 0),
  );

  const takeBatch = db.transaction((feed: NewsFeed, limit: number, sinceMs: number, gameCap: number) => {
    const unshown = (selectUnshown.all(feed, sinceMs) as NewsRow[]).sort(byPriority);
    let selected = pickBatch(unshown, limit, gameCap);

    if (selected.length < limit) {
      resetShown.run(feed);
      const taken = new Set(selected.map((row) => row.id));
      const rest = (selectNewest.all(feed, sinceMs) as NewsRow[]).filter((row) => !taken.has(row.id)).sort(byPriority);
      const gamesTaken = selected.filter(isGame).length;
      selected = [...selected, ...pickBatch(rest, limit - selected.length, Math.max(0, gameCap - gamesTaken))].sort(
        byPriority,
      );
    }

    selected.forEach((row) => markShown.run(row.id));
    return selected.map(toItem);
  });

  return {
    saveItems: (feed, items) => saveMany(feed, items),
    deleteOlderThan: (cutoffMs, feed) =>
      (feed === undefined ? deleteOlder.run(cutoffMs) : deleteOlderInFeed.run(cutoffMs, feed)).changes,
    deleteGamesBefore: (feed, gameDay) => deleteGamesOlder.run(feed, gameDay).changes,
    hasItemsSince: (feed, sinceMs) => (countSince.get(feed, sinceMs) as number) > 0,
    hasGames: (feed) => (countGames.get(feed) as number) > 0,
    takeNextBatch: (feed, limit, sinceMs = Number.MIN_SAFE_INTEGER, gameCap = limit) =>
      takeBatch(feed, limit, sinceMs, gameCap),
  };
}
