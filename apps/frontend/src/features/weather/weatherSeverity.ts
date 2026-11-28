import type { Severity } from '../severity/severity';

const COMFORT_HUMIDITY_RANGE = { min: 30, max: 70 } as const;
const DRY_AIR_ALERT_BELOW = 20;

export function humiditySeverity(relativeHumidity: number | null): Severity | null {
  if (relativeHumidity === null) return null;
  const shown = Math.round(relativeHumidity);

  if (shown < DRY_AIR_ALERT_BELOW) return 'high';
  if (shown < COMFORT_HUMIDITY_RANGE.min || shown > COMFORT_HUMIDITY_RANGE.max) return 'moderate';
  return 'low';
}
