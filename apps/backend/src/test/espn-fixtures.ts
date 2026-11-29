import type { GameResult } from '../modules/news/espn-nba/game-result.js';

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
