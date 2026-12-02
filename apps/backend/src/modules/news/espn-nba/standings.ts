export interface StandingsTeam {
  /** Posición en la conferencia, empezando en 1. */
  seed: number;
  abbreviation: string;
  name: string;
  logo: string | null;
  wins: number;
  losses: number;
  /** Partidos de diferencia con el líder tal y como los publica ESPN: «-» para el líder, «3.5» para el resto. */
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

export interface NbaStandingsProvider {
  fetchStandings(url: string): Promise<NbaStandings>;
}
