import type { GameResult } from '../modules/news/espn-nba/game-result.js';
import type { NbaStandings, StandingsTeam } from '../modules/news/espn-nba/standings.js';

export interface StandingsEntryOptions {
  abbreviation: string;
  name?: string;
  seed?: number;
  wins?: number;
  losses?: number;
  gamesBehind?: string;
  streak?: string;
  clincher?: string;
}

/** Entrada de una conferencia en la clasificación de ESPN. */
export function buildStandingsEntry({
  abbreviation,
  name = abbreviation,
  seed,
  wins = 10,
  losses = 5,
  gamesBehind = '-',
  streak = 'W2',
  clincher,
}: StandingsEntryOptions): unknown {
  const lower = abbreviation.toLowerCase();
  const stat = (statName: string, value: number, displayValue: string) => ({ name: statName, value, displayValue });
  return {
    team: {
      abbreviation,
      shortDisplayName: name,
      logos: [
        { href: `https://a.espncdn.com/i/teamlogos/nba/500/${lower}.png`, rel: ['full', 'default'] },
        { href: `https://a.espncdn.com/i/teamlogos/nba/500-dark/scoreboard/${lower}.png`, rel: ['full', 'scoreboard', 'dark'] },
      ],
    },
    stats: [
      stat('wins', wins, String(wins)),
      stat('losses', losses, String(losses)),
      stat('gamesBehind', 0, gamesBehind),
      stat('streak', 1, streak),
      ...(seed === undefined ? [] : [stat('playoffSeed', seed, String(seed))]),
      ...(clincher === undefined ? [] : [stat('clincher', 1, clincher)]),
    ],
  };
}

/** Respuesta de ESPN con una conferencia por argumento: primero el Este y después el Oeste. */
export function buildStandingsResponse(east: unknown[], west: unknown[]): unknown {
  const conference = (name: string, abbreviation: string, entries: unknown[]) => ({
    name,
    abbreviation,
    standings: { entries },
  });
  return { children: [conference('Eastern Conference', 'East', east), conference('Western Conference', 'West', west)] };
}

/** Clasificación ya normalizada, tal y como la entrega la API. */
export function buildNbaStandings(): NbaStandings {
  const team = (seed: number, abbreviation: string): StandingsTeam => ({
    seed,
    abbreviation,
    name: abbreviation,
    logo: `https://a.espncdn.com/i/teamlogos/nba/500-dark/scoreboard/${abbreviation.toLowerCase()}.png`,
    wins: 20 - seed,
    losses: seed,
    gamesBehind: seed === 1 ? '-' : String(seed - 1),
    streak: 'W1',
    clincher: null,
  });
  return {
    east: [team(1, 'DET'), team(2, 'BOS'), team(3, 'NY')],
    west: [team(1, 'OKC'), team(2, 'SA'), team(3, 'HOU')],
  };
}

interface FixtureLeader {
  name: 'points' | 'rebounds' | 'assists' | 'rating';
  displayValue: string;
  value: number;
  athlete: string;
}

interface FixtureCompetitor {
  homeAway: 'home' | 'away';
  winner: boolean;
  score: string;
  abbreviation: string;
  shortDisplayName: string;
  color: string;
  linescores: number;
  leaders: FixtureLeader[];
  statistics: Record<string, string>;
}

function buildCompetitor(overrides: Partial<FixtureCompetitor> & Pick<FixtureCompetitor, 'homeAway'>): unknown {
  const competitor: FixtureCompetitor = {
    winner: false,
    score: '100',
    abbreviation: 'ORL',
    shortDisplayName: 'Magic',
    color: '0150b5',
    linescores: 4,
    leaders: [{ name: 'rating', displayValue: '23 PTS, 6 AST', value: 37.7, athlete: 'Franz Wagner' }],
    statistics: { rebounds: '52', assists: '34', fieldGoalPct: '51.2', threePointPct: '47.4' },
    ...overrides,
  };
  const abbreviation = competitor.abbreviation.toLowerCase();
  return {
    homeAway: competitor.homeAway,
    winner: competitor.winner,
    score: competitor.score,
    team: {
      abbreviation: competitor.abbreviation,
      shortDisplayName: competitor.shortDisplayName,
      color: competitor.color,
      alternateColor: '9ca0a3',
      logo: `https://a.espncdn.com/i/teamlogos/nba/500/scoreboard/${abbreviation}.png`,
      logoDark: `https://a.espncdn.com/i/teamlogos/nba/500-dark/scoreboard/${abbreviation}.png`,
    },
    linescores: Array.from({ length: competitor.linescores }, (_, index) => ({ period: index + 1, value: 25 })),
    statistics: [
      ...Object.entries(competitor.statistics).map(([name, displayValue]) => ({ name, displayValue })),
      { name: 'avgPoints', displayValue: '99.0' },
    ],
    leaders: competitor.leaders.map(({ name, displayValue, value, athlete }) => ({
      name,
      leaders: [
        {
          displayValue,
          value,
          athlete: {
            displayName: athlete,
            headshot: 'https://a.espncdn.com/i/headshots/nba/players/full/4566434.png',
            jersey: '22',
            position: { abbreviation: 'F' },
          },
        },
      ],
    })),
  };
}

export interface ScoreboardEventOptions {
  id?: string;
  state?: 'pre' | 'in' | 'post';
  date?: string;
  away?: Partial<FixtureCompetitor>;
  home?: Partial<FixtureCompetitor>;
}

/** Evento del scoreboard de ESPN: Magic 116 – 91 Wizards finalizado, salvo lo que se sobrescriba. */
export function buildScoreboardEvent({
  id = '401910046',
  state = 'post',
  date = '2026-11-28T22:00Z',
  away,
  home,
}: ScoreboardEventOptions = {}): unknown {
  return {
    id,
    date,
    status: { type: { state, completed: state === 'post' } },
    links: [{ rel: ['summary', 'desktop', 'event'], href: `https://www.espn.com/nba/game/_/gameId/${id}/magic-wizards` }],
    competitions: [
      {
        format: { regulation: { periods: 4 } },
        competitors: [
          buildCompetitor({
            homeAway: 'home',
            abbreviation: 'WSH',
            shortDisplayName: 'Wizards',
            color: 'e31837',
            score: '91',
            leaders: [{ name: 'rating', displayValue: '19 PTS, 7 AST', value: 34.65, athlete: 'Trae Young' }],
            statistics: { rebounds: '40', assists: '20', fieldGoalPct: '40.0', threePointPct: '30.0' },
            ...home,
          }),
          buildCompetitor({ homeAway: 'away', winner: true, score: '116', ...away }),
        ],
      },
    ],
  };
}

export function buildScoreboard(...events: unknown[]): unknown {
  return { events };
}

/** Resultado ya normalizado, tal y como lo entrega la API. */
export function buildGameResult(overrides: Partial<GameResult> = {}): GameResult {
  return {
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
      {
        abbreviation: 'WSH',
        name: 'Wizards',
        logo: 'https://a.espncdn.com/i/teamlogos/nba/500-dark/scoreboard/wsh.png',
        color: 'e31837',
        alternateColor: '002b5c',
        score: 91,
        winner: false,
        stats: { rebounds: 40, assists: 20, fieldGoalPct: 40, threePointPct: 30 },
        leader: {
          name: 'Trae Young',
          headshot: 'https://a.espncdn.com/i/headshots/nba/players/full/4277905.png',
          jersey: '3',
          position: 'G',
          rating: 34.65,
          stats: [
            { label: 'PTS', value: 19 },
            { label: 'AST', value: 7 },
          ],
        },
      },
    ],
    ...overrides,
  };
}
