import type { CSSProperties } from 'react';

/** Tramos de color de la temperatura; `neutral` es el color por defecto cuando no hay dato. */
export type TemperatureTone =
  | 'extreme-cold'
  | 'freezing'
  | 'cold'
  | 'cool'
  | 'pleasant'
  | 'warm'
  | 'hot'
  | 'very-hot'
  | 'extreme-heat'
  | 'neutral';

/**
 * Tramo de una temperatura. Se evalúa sobre el valor redondeado, que es el que se muestra,
 * para que el color nunca contradiga al número («36°» no se pinta como «mayor de 36»).
 */
export function temperatureTone(value: number | null): TemperatureTone {
  if (value === null) return 'neutral';
  const shown = Math.round(value);

  if (shown >= 40) return 'extreme-heat';
  if (shown >= 35) return 'very-hot';
  if (shown >= 30) return 'hot';
  if (shown >= 25) return 'warm';
  if (shown >= 18) return 'pleasant';
  if (shown >= 10) return 'cool';
  if (shown >= 0) return 'cold';
  if (shown >= -10) return 'freezing';
  return 'extreme-cold';
}

/** Variable CSS del color de una temperatura; `undefined` si no hay dato. */
export function temperatureColor(value: number | null): string | undefined {
  const tone = temperatureTone(value);
  return tone === 'neutral' ? undefined : `var(--temp-${tone})`;
}

/** Estilo en línea para que el color gane a cualquier color heredado del contenedor. */
export function temperatureStyle(value: number | null): CSSProperties | undefined {
  const color = temperatureColor(value);
  return color === undefined ? undefined : { color };
}
