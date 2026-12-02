import type { GameResult, NbaStandings, NewsItem, NewsRotation, StandingsTeam } from '../types/news';

export function buildNewsItems(count = 3): NewsItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    title: `Titular ${index + 1}`,
    description: `Descripción de la noticia ${index + 1}`,
    imageUrl: `https://img.europapress.es/fotoweb/fotonoticia_${index + 1}_800.jpg`,
    publishedAt: '2026-11-24T07:32:49.000Z',
    category: 'Internacional',
  }));
}

export function buildNewsRotation(
  feed: NewsRotation['feed'] = 'national',
  count = 3,
  size = 5,
): NewsRotation {
  return { feed, size, items: buildNewsItems(count) };
}

/** Magic 116 – 91 Wizards: el visitante gana y tiene mejor valor en casi todas las estadísticas. */
export function buildGameResult(overrides: Partial<GameResult> = {}): GameResult {
  return {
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
        stats: { rebounds: 40, assists: 34, fieldGoalPct: 40, threePointPct: 30 },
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

/** Elemento de la rotación NBA que es el resultado de un partido. */
export function buildGameItem(overrides: Partial<NewsItem> = {}): NewsItem {
  return {
    id: 100,
    title: 'Magic 116 – 91 Wizards',
    description: '',
    imageUrl: '',
    publishedAt: '2026-11-28T22:00:00.000Z',
    category: 'Resultados',
    game: buildGameResult(),
    ...overrides,
  };
}

function buildStandingsTeam(seed: number, name: string, overrides: Partial<StandingsTeam> = {}): StandingsTeam {
  const abbreviation = name.slice(0, 3).toUpperCase();
  return {
    seed,
    abbreviation,
    name,
    logo: `https://a.espncdn.com/i/teamlogos/nba/500-dark/scoreboard/${abbreviation.toLowerCase()}.png`,
    wins: 20 - seed,
    losses: seed + 2,
    gamesBehind: seed === 1 ? '-' : String(seed - 1),
    streak: seed % 2 === 0 ? 'L1' : 'W2',
    clincher: null,
    ...overrides,
  };
}

/** Diez equipos por conferencia: el Este lo lidera Pistons con marca de conferencia y el Oeste, Thunder. */
export function buildStandings(): NbaStandings {
  const east = ['Pistons', 'Celtics', 'Knicks', 'Hawks', 'Heat', 'Magic', 'Raptors', 'Cavaliers', 'Bulls', 'Bucks'];
  const west = ['Thunder', 'Spurs', 'Rockets', 'Lakers', 'Nuggets', 'Timberwolves', 'Suns', 'Clippers', 'Warriors', 'Mavericks'];
  return {
    east: east.map((name, index) => buildStandingsTeam(index + 1, name, index === 0 ? { clincher: 'z' } : {})),
    west: west.map((name, index) => buildStandingsTeam(index + 1, name, index === 6 ? { clincher: 'pb' } : {})),
  };
}

/** Elemento de la rotación NBA que es la clasificación. */
export function buildStandingsItem(overrides: Partial<NewsItem> = {}): NewsItem {
  return {
    id: -1,
    title: 'Clasificación NBA',
    description: '',
    imageUrl: '',
    publishedAt: '2026-11-28T06:00:00.000Z',
    category: 'Clasificación',
    standings: buildStandings(),
    ...overrides,
  };
}
