import { NewsProviderError } from '../news.http.js';
import {
  standingsConferenceSchema,
  standingsEntrySchema,
  standingsSchema,
  type StandingsEntry,
} from './standings.schema.js';
import type { NbaStandings, StandingsTeam } from './standings.js';

const TEAMS_PER_CONFERENCE = 10;
const GAMES_BEHIND = /^(-|\d{1,2}(\.\d)?)$/;
const STREAK = /^[WL]\d{1,2}$/;
const CLINCHER = /^[a-z*]{1,2}$/i;

interface RankedTeam extends Omit<StandingsTeam, 'seed'> {
  /** Posición que publica ESPN; las filas sin ella van al final. */
  espnSeed: number;
}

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

function toTeam({ team, stats }: StandingsEntry): RankedTeam | null {
  const stat = (name: string) => stats.find((entry) => entry.name === name);
  const wins = stat('wins')?.value;
  const losses = stat('losses')?.value;
  if (wins === undefined || losses === undefined) return null;

  const text = (name: string, pattern: RegExp) => {
    const display = stat(name)?.displayValue;
    return display !== undefined && pattern.test(display) ? display : null;
  };
  // El logo oscuro está pensado para fondos oscuros, como el de la tarjeta.
  const logo = team.logos.find(({ rel }) => rel.includes('dark')) ?? team.logos[0];

  return {
    espnSeed: stat('playoffSeed')?.value ?? Number.POSITIVE_INFINITY,
    abbreviation: team.abbreviation,
    name: team.shortDisplayName,
    logo: httpsUrl(logo?.href),
    wins,
    losses,
    gamesBehind: text('gamesBehind', GAMES_BEHIND),
    streak: text('streak', STREAK),
    clincher: text('clincher', CLINCHER),
  };
}

/** ESPN no ordena las entradas: se ordenan por su posición y, a igualdad, por victorias. */
function rank(entries: readonly unknown[]): StandingsTeam[] {
  return entries
    .flatMap((raw) => {
      const entry = standingsEntrySchema.safeParse(raw);
      const team = entry.success ? toTeam(entry.data) : null;
      return team ? [team] : [];
    })
    .sort((a, b) => a.espnSeed - b.espnSeed || b.wins - a.wins || a.losses - b.losses)
    .slice(0, TEAMS_PER_CONFERENCE)
    .map((team, index) => ({
      seed: index + 1,
      abbreviation: team.abbreviation,
      name: team.name,
      logo: team.logo,
      wins: team.wins,
      losses: team.losses,
      gamesBehind: team.gamesBehind,
      streak: team.streak,
      clincher: team.clincher,
    }));
}

/** Convierte la clasificación de ESPN en los diez primeros de cada conferencia. */
export function mapStandings(body: unknown): NbaStandings {
  const standings = standingsSchema.safeParse(body);
  if (!standings.success) {
    throw new NewsProviderError('La clasificación de la NBA tiene un formato inesperado', { cause: standings.error });
  }

  const entriesOf = (abbreviation: string): readonly unknown[] =>
    standings.data.children.flatMap((raw) => {
      const conference = standingsConferenceSchema.safeParse(raw);
      return conference.success && conference.data.abbreviation.toLowerCase() === abbreviation
        ? conference.data.standings.entries
        : [];
    });

  const east = rank(entriesOf('east'));
  const west = rank(entriesOf('west'));
  if (east.length === 0 || west.length === 0) {
    throw new NewsProviderError('La clasificación de la NBA no incluye las dos conferencias');
  }
  return { east, west };
}
