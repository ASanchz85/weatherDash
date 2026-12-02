interface NewsFeedDefinition {
  /** Etiqueta propia del feed; no coincide necesariamente con la categoría que publica el proveedor. */
  label: string;
  /** Proveedor que publica el feed; es el que firma el pie de foto del hero. */
  source: string;
  /** Nombre (sin extensión) del vídeo de transición en assets/video. */
  video: string;
}

/** Fuente única de los feeds de noticias; el orden en que se muestran en el ciclo es `NEWS_CYCLE_ORDER`. */
export const NEWS_FEEDS = {
  national: { label: 'Nacional', source: 'Europa Press', video: 'news-national' },
  international: { label: 'Internacional', source: 'Europa Press', video: 'news-international' },
  economy: { label: 'Economía', source: 'Expansión', video: 'news-economy' },
  markets: { label: 'Mercados', source: 'Expansión', video: 'news-stocks-and-markets' },
  commemorations: { label: 'Efemérides', source: 'Wikipedia', video: 'commemorations' },
  motorsport: { label: 'Motor', source: 'Motorsport.com', video: 'news_motorsport' },
  nba: { label: 'NBA', source: 'NBAManiacs', video: 'news_basketball' },
} as const satisfies Record<string, NewsFeedDefinition>;

export type NewsFeedId = keyof typeof NEWS_FEEDS;

export const NEWS_FEED_IDS = Object.keys(NEWS_FEEDS) as readonly NewsFeedId[];

/** Orden de los bloques de noticias en el ciclo: las efemérides se intercalan cada dos bloques de noticias. */
export const NEWS_CYCLE_ORDER = [
  'national',
  'international',
  'commemorations',
  'economy',
  'markets',
  'commemorations',
  'motorsport',
  'nba',
  'commemorations',
] as const satisfies readonly NewsFeedId[];

export interface GamePlayerStat {
  label: string;
  value: number;
}

/** Jugador más destacado de un equipo; `stats` trae de una a tres estadísticas, la principal primero. */
export interface GamePlayer {
  name: string;
  headshot: string | null;
  jersey: string | null;
  position: string | null;
  rating: number;
  stats: GamePlayerStat[];
}

export interface GameTeamStats {
  rebounds: number | null;
  assists: number | null;
  /** Porcentajes de 0 a 100. */
  fieldGoalPct: number | null;
  threePointPct: number | null;
}

export interface GameTeam {
  abbreviation: string;
  name: string;
  logo: string | null;
  /** Hexadecimal de seis dígitos, sin `#`. */
  color: string | null;
  alternateColor: string | null;
  score: number;
  winner: boolean;
  stats: GameTeamStats;
  leader: GamePlayer | null;
}

/** Partido finalizado; `teams` va en orden visitante, local. */
export interface GameResult {
  overtimes: number;
  teams: [GameTeam, GameTeam];
}

export interface StandingsTeam {
  /** Posición en la conferencia, desde 1. */
  seed: number;
  abbreviation: string;
  name: string;
  logo: string | null;
  wins: number;
  losses: number;
  /** Diferencia con el líder tal y como la publica ESPN: «-» para el líder. */
  gamesBehind: string | null;
  /** Racha actual, p. ej. «W3» o «L2». */
  streak: string | null;
  /** Marca de clasificación de ESPN: «x», «y», «z», «*», «xp», «pb» o «e». */
  clincher: string | null;
}

/** Los diez primeros de cada conferencia, de mejor a peor. */
export interface NbaStandings {
  east: StandingsTeam[];
  west: StandingsTeam[];
}

export interface NewsItem {
  id: number;
  title: string;
  description: string;
  /** Foto ya en la resolución que se muestra en el hero; vacía en los resultados de partidos. */
  imageUrl: string;
  /** Fecha de publicación en formato ISO. */
  publishedAt: string;
  /** Categoría publicada por el proveedor. */
  category: string;
  /** Presente cuando el elemento es el resultado de un partido en lugar de un artículo. */
  game?: GameResult;
  /** Presente cuando el elemento es la clasificación de la NBA. */
  standings?: NbaStandings;
}

/** Proveedor de los resultados de partidos; firma su pie de foto en lugar del proveedor del feed. */
export const GAME_RESULTS_SOURCE = 'ESPN';

export interface NewsRotation {
  feed: NewsFeedId;
  /** Noticias que caben en la lista lateral; `items` puede traer menos. */
  size: number;
  items: NewsItem[];
}
