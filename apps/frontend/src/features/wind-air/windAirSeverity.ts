import { classifyByBands, type Severity, type SeverityBand } from '../severity/severity';
import type { AirQualityLevel, AirQualityTone } from './windAirFormat';

const WIND_BANDS_KMH: readonly SeverityBand[] = [
  { upTo: 19, severity: 'low' },
  { upTo: 38, severity: 'moderate' },
  { upTo: 61, severity: 'high' },
  { upTo: 88, severity: 'very-high' },
];

const UV_INDEX_BANDS: readonly SeverityBand[] = [
  { upTo: 2, severity: 'low' },
  { upTo: 5, severity: 'moderate' },
  { upTo: 7, severity: 'high' },
  { upTo: 10, severity: 'very-high' },
];

const PM25_BANDS_MICROGRAMS: readonly SeverityBand[] = [
  { upTo: 15, severity: 'low' },
  { upTo: 50, severity: 'moderate' },
  { upTo: 90, severity: 'high' },
  { upTo: 140, severity: 'very-high' },
];

const PM10_BANDS_MICROGRAMS: readonly SeverityBand[] = [
  { upTo: 45, severity: 'low' },
  { upTo: 120, severity: 'moderate' },
  { upTo: 195, severity: 'high' },
  { upTo: 270, severity: 'very-high' },
];

const SEVERITY_BY_AIR_QUALITY_TONE: Readonly<Record<AirQualityTone, Severity>> = {
  good: 'low',
  fair: 'low',
  moderate: 'moderate',
  poor: 'high',
  'very-poor': 'very-high',
  extreme: 'extreme',
};

function roundToTenths(value: number | null): number | null {
  return value === null ? null : Math.round(value * 10) / 10;
}

function roundToInteger(value: number | null): number | null {
  return value === null ? null : Math.round(value);
}

export function windSeverity(kilometersPerHour: number | null): Severity | null {
  return classifyByBands(roundToInteger(kilometersPerHour), WIND_BANDS_KMH, 'extreme');
}

export function uvIndexSeverity(uvIndex: number | null): Severity | null {
  return classifyByBands(roundToInteger(uvIndex), UV_INDEX_BANDS, 'extreme');
}

export function pm25Severity(micrograms: number | null): Severity | null {
  return classifyByBands(roundToTenths(micrograms), PM25_BANDS_MICROGRAMS, 'extreme');
}

export function pm10Severity(micrograms: number | null): Severity | null {
  return classifyByBands(roundToTenths(micrograms), PM10_BANDS_MICROGRAMS, 'extreme');
}

export function airQualitySeverity(level: AirQualityLevel | null): Severity | null {
  return level === null ? null : SEVERITY_BY_AIR_QUALITY_TONE[level.tone];
}
