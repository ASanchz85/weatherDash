/** Estadística de un jugador tal y como la resume ESPN, p. ej. `{ label: 'PTS', value: 23 }`. */
export interface GamePlayerStat {
  label: string;
  value: number;
}

/** Jugador más destacado de un equipo según el `rating` de ESPN. */
export interface GamePlayer {
  name: string;
  headshot: string | null;
  jersey: string | null;
  position: string | null;
  rating: number;
  /** Hasta tres estadísticas, la más relevante primero. */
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
  /** Color principal en hexadecimal de seis dígitos, sin `#`. */
  color: string | null;
  alternateColor: string | null;
  score: number;
  winner: boolean;
  stats: GameTeamStats;
  leader: GamePlayer | null;
}

/** Partido finalizado, listo para mostrarse. */
export interface GameResult {
  eventId: string;
  /** Jornada en la zona horaria de la NBA (`AAAA-MM-DD`, hora de Nueva York). */
  gameDay: string;
  /** Periodos extra jugados; 0 si no hubo prórroga. */
  overtimes: number;
  /** Primero el visitante y después el local. */
  teams: [GameTeam, GameTeam];
}
