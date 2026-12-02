import { newsRotationEndpoint } from '../config';
import {
  NEWS_FEED_IDS,
  type GamePlayer,
  type GameResult,
  type GameTeam,
  type NbaStandings,
  type NewsFeedId,
  type NewsItem,
  type NewsRotation,
  type StandingsTeam,
} from '../types/news';

export class NewsApiError extends Error {
  override readonly name = 'NewsApiError';
}

const THUMBNAIL_SUFFIX = /_120(\.[a-z0-9]+)(\?.*)?$/i;

/** Europa Press sirve la foto en el tamaño indicado al final de su nombre; se pide la de 800 en lugar de la de 120. */
export function upscaleEnclosure(url: string): string {
  return url.replace(THUMBNAIL_SUFFIX, '_800$1$2');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function invalidData(): never {
  throw new NewsApiError('Elemento de noticias con formato inesperado');
}

const text = (value: unknown): string => (typeof value === 'string' ? value : invalidData());
const nullableText = (value: unknown): string | null => (value === null ? null : text(value));
const finite = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : invalidData());
const nullableFinite = (value: unknown): number | null => (value === null ? null : finite(value));

function parsePlayer(value: unknown): GamePlayer {
  if (!isRecord(value) || !Array.isArray(value.stats)) return invalidData();
  return {
    name: text(value.name),
    headshot: nullableText(value.headshot),
    jersey: nullableText(value.jersey),
    position: nullableText(value.position),
    rating: finite(value.rating),
    stats: value.stats.map((stat: unknown) => {
      if (!isRecord(stat)) return invalidData();
      return { label: text(stat.label), value: finite(stat.value) };
    }),
  };
}

function parseTeam(value: unknown): GameTeam {
  if (!isRecord(value) || !isRecord(value.stats) || typeof value.winner !== 'boolean') return invalidData();
  const { stats } = value;
  return {
    abbreviation: text(value.abbreviation),
    name: text(value.name),
    logo: nullableText(value.logo),
    color: nullableText(value.color),
    alternateColor: nullableText(value.alternateColor),
    score: finite(value.score),
    winner: value.winner,
    stats: {
      rebounds: nullableFinite(stats.rebounds),
      assists: nullableFinite(stats.assists),
      fieldGoalPct: nullableFinite(stats.fieldGoalPct),
      threePointPct: nullableFinite(stats.threePointPct),
    },
    leader: value.leader === null ? null : parsePlayer(value.leader),
  };
}

function parseGame(value: unknown): GameResult {
  if (!isRecord(value) || !Array.isArray(value.teams) || value.teams.length !== 2) return invalidData();
  const [away, home] = value.teams as [unknown, unknown];
  return { overtimes: finite(value.overtimes), teams: [parseTeam(away), parseTeam(home)] };
}

function parseStandingsTeam(value: unknown): StandingsTeam {
  if (!isRecord(value)) return invalidData();
  return {
    seed: finite(value.seed),
    abbreviation: text(value.abbreviation),
    name: text(value.name),
    logo: nullableText(value.logo),
    wins: finite(value.wins),
    losses: finite(value.losses),
    gamesBehind: nullableText(value.gamesBehind),
    streak: nullableText(value.streak),
    clincher: nullableText(value.clincher),
  };
}

function parseStandings(value: unknown): NbaStandings {
  if (!isRecord(value) || !Array.isArray(value.east) || !Array.isArray(value.west)) return invalidData();
  return { east: value.east.map(parseStandingsTeam), west: value.west.map(parseStandingsTeam) };
}

function parseItem(value: unknown): NewsItem {
  if (!isRecord(value)) throw new NewsApiError('Noticia con formato inesperado');
  const { id, title, description, enclosureUrl, publishedAt, category, game, standings } = value;

  if (
    typeof id !== 'number' ||
    typeof title !== 'string' ||
    typeof description !== 'string' ||
    typeof enclosureUrl !== 'string' ||
    typeof publishedAt !== 'string' ||
    Number.isNaN(Date.parse(publishedAt)) ||
    typeof category !== 'string'
  ) {
    throw new NewsApiError('Noticia con formato inesperado');
  }

  return {
    id,
    title,
    description,
    imageUrl: upscaleEnclosure(enclosureUrl),
    publishedAt,
    category,
    ...(game !== undefined && { game: parseGame(game) }),
    ...(standings !== undefined && { standings: parseStandings(standings) }),
  };
}

/** Valida en tiempo de ejecución la respuesta de la API local antes de usarla en la interfaz. */
export function parseNewsRotation(value: unknown): NewsRotation {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    throw new NewsApiError('Respuesta de noticias con formato inesperado');
  }
  const feed = NEWS_FEED_IDS.find((candidate) => candidate === value.feed);
  if (!feed) throw new NewsApiError('Respuesta de noticias con formato inesperado');
  const { size } = value;
  if (typeof size !== 'number' || !Number.isInteger(size) || size < 1) {
    throw new NewsApiError('Respuesta de noticias con formato inesperado');
  }

  return { feed, size, items: value.items.map(parseItem) };
}

/** Pide las noticias de la siguiente rotación del feed; el servidor las marca como mostradas. */
export async function fetchNewsRotation(feed: NewsFeedId, signal?: AbortSignal): Promise<NewsRotation> {
  let response: Response;
  try {
    response = await fetch(newsRotationEndpoint(feed), { method: 'POST', signal: signal ?? null });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new NewsApiError('No se pudo conectar con el servidor local', { cause: error });
  }
  if (!response.ok) throw new NewsApiError(`Error del servidor (${response.status})`);

  const body: unknown = await response.json();
  return parseNewsRotation(body);
}
