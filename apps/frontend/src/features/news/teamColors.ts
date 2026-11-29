import type { GameTeam } from '../../types/news';

const HEX_COLOR = /^[0-9a-f]{6}$/i;
const FALLBACK_COLOR = '#3a4358';
/** Distancia RGB por debajo de la cual dos colores se confunden sobre el fondo. */
const MIN_DISTANCE = 90;
/** Luminancia relativa fuera de la cual un color no se distingue sobre un fondo oscuro. */
const MIN_LUMINANCE = 0.04;
const MAX_LUMINANCE = 0.75;

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  const value = Number.parseInt(hex, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function luminance([red, green, blue]: Rgb): number {
  return (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
}

function distance(a: Rgb, b: Rgb): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function isUsable(hex: string): boolean {
  const value = luminance(toRgb(hex));
  return value >= MIN_LUMINANCE && value <= MAX_LUMINANCE;
}

/** Colores del equipo por orden de preferencia: primero los que se ven bien sobre fondo oscuro. */
function candidates({ color, alternateColor }: GameTeam): string[] {
  const valid = [color, alternateColor].filter((hex): hex is string => hex !== null && HEX_COLOR.test(hex));
  return [...valid.filter(isUsable), ...valid.filter((hex) => !isUsable(hex))];
}

/** Colores `#rrggbb` de cada mitad del hero; si los equipos se parecen, el local usa su color alternativo. */
export function pickTeamColors(away: GameTeam, home: GameTeam): [string, string] {
  const awayColor = candidates(away)[0];
  const homeOptions = candidates(home);
  const homeColor =
    homeOptions.find((hex) => awayColor === undefined || distance(toRgb(hex), toRgb(awayColor)) >= MIN_DISTANCE) ??
    homeOptions[0];
  return [awayColor ? `#${awayColor}` : FALLBACK_COLOR, homeColor ? `#${homeColor}` : FALLBACK_COLOR];
}
