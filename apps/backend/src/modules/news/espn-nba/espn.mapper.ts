import { NewsProviderError } from '../news.http.js';
import type { ParsedNewsItem } from '../news.types.js';
import type { GamePlayer, GamePlayerStat, GameResult, GameTeam, GameTeamStats } from './game-result.js';
import {
  eventSchema,
  scoreboardSchema,
  type ScoreboardAthlete,
  type ScoreboardCompetitor,
  type ScoreboardEvent,
} from './espn.schema.js';

const RESULTS_CATEGORY = 'Resultados';
const MAX_PLAYER_STATS = 3;
const DEFAULT_REGULATION_PERIODS = 4;
const NBA_TIME_ZONE = 'America/New_York';
const HEX_COLOR = /^[0-9a-f]{6}$/i;
// «19 PTS, 12 REB, 3 STL»: cada estadística es un número seguido de su etiqueta.
const PLAYER_STAT = /(\d+)\s+([A-Za-z0-9%]+)/g;

// en-CA formatea como AAAA-MM-DD.
const gameDayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: NBA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Solo se aceptan URLs https: acaban en `src` de imágenes. */
function httpsUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** Solo se aceptan colores hexadecimales de seis dígitos: acaban en estilos CSS. */
function hexColor(value: string | undefined): string | null {
  return value !== undefined && HEX_COLOR.test(value) ? value.toLowerCase() : null;
}

function toNumber(text: string | undefined): number | null {
  if (text === undefined || text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function parsePlayerStats(displayValue: string): GamePlayerStat[] {
  return [...displayValue.matchAll(PLAYER_STAT)]
    .slice(0, MAX_PLAYER_STATS)
    .flatMap(([, value, label]) =>
      value !== undefined && label !== undefined ? [{ label: label.toUpperCase(), value: Number(value) }] : [],
    );
}

function toPlayer(athlete: ScoreboardAthlete, rating: number, stats: GamePlayerStat[]): GamePlayer {
  return {
    name: athlete.displayName,
    headshot: httpsUrl(athlete.headshot),
    jersey: athlete.jersey ?? null,
    position: athlete.position?.abbreviation ?? null,
    rating,
    stats,
  };
}

/** El líder por `rating`; si ESPN no lo envía, el máximo anotador. */
function leaderOf(competitor: ScoreboardCompetitor): GamePlayer | null {
  const first = (name: string) => competitor.leaders.find((category) => category.name === name)?.leaders[0];

  const rated = first('rating');
  if (rated) return toPlayer(rated.athlete, rated.value, parsePlayerStats(rated.displayValue));

  const scorer = first('points');
  return scorer ? toPlayer(scorer.athlete, scorer.value, [{ label: 'PTS', value: scorer.value }]) : null;
}

function teamStatsOf(competitor: ScoreboardCompetitor): GameTeamStats {
  const stat = (name: string) => toNumber(competitor.statistics.find((entry) => entry.name === name)?.displayValue);
  return {
    rebounds: stat('rebounds'),
    assists: stat('assists'),
    fieldGoalPct: stat('fieldGoalPct'),
    threePointPct: stat('threePointPct') ?? stat('threePointFieldGoalPct'),
  };
}

function toTeam(competitor: ScoreboardCompetitor): GameTeam | null {
  const score = toNumber(competitor.score);
  if (score === null) return null;
  const { team } = competitor;
  return {
    abbreviation: team.abbreviation,
    name: team.shortDisplayName,
    // El logo oscuro está pensado para fondos oscuros, como el del hero.
    logo: httpsUrl(team.logoDark) ?? httpsUrl(team.logo),
    color: hexColor(team.color),
    alternateColor: hexColor(team.alternateColor),
    score,
    winner: competitor.winner === true,
    stats: teamStatsOf(competitor),
    leader: leaderOf(competitor),
  };
}

function mapEvent(event: ScoreboardEvent): ParsedNewsItem | null {
  if (event.status.type.state !== 'post' || !event.status.type.completed) return null;

  const competition = event.competitions[0];
  const away = competition?.competitors.find((competitor) => competitor.homeAway === 'away');
  const home = competition?.competitors.find((competitor) => competitor.homeAway === 'home');
  const startedAt = Date.parse(event.date);
  if (!competition || !away || !home || Number.isNaN(startedAt)) return null;

  const awayTeam = toTeam(away);
  const homeTeam = toTeam(home);
  if (!awayTeam || !homeTeam) return null;

  const regulationPeriods = competition.format?.regulation.periods ?? DEFAULT_REGULATION_PERIODS;
  const game: GameResult = {
    eventId: event.id,
    gameDay: gameDayFormat.format(startedAt),
    overtimes: Math.max(0, away.linescores.length - regulationPeriods),
    teams: [awayTeam, homeTeam],
  };
  const link =
    httpsUrl(event.links.find((candidate) => candidate.rel.includes('summary'))?.href) ??
    `https://www.espn.com/nba/game/_/gameId/${event.id}`;

  return {
    title: `${awayTeam.name} ${awayTeam.score} – ${homeTeam.score} ${homeTeam.name}`,
    link,
    description: '',
    enclosureUrl: '',
    guid: `espn-nba:${event.id}`,
    publishedAt: startedAt,
    category: RESULTS_CATEGORY,
    game,
  };
}

/** Convierte el scoreboard de ESPN en un elemento por partido finalizado; los demás se ignoran. */
export function mapScoreboard(body: unknown): ParsedNewsItem[] {
  const scoreboard = scoreboardSchema.safeParse(body);
  if (!scoreboard.success) {
    throw new NewsProviderError('El scoreboard de la NBA tiene un formato inesperado', { cause: scoreboard.error });
  }

  return scoreboard.data.events.flatMap((raw) => {
    const event = eventSchema.safeParse(raw);
    const item = event.success ? mapEvent(event.data) : null;
    return item ? [item] : [];
  });
}
