export const SEVERITY_LEVELS = ['low', 'moderate', 'high', 'very-high', 'extreme'] as const;

export type Severity = (typeof SEVERITY_LEVELS)[number];

export const SEVERITY_LABELS: Readonly<Record<Severity, string>> = {
  low: 'Bajo',
  moderate: 'Moderado',
  high: 'Alto',
  'very-high': 'Muy alto',
  extreme: 'Extremo',
};

const FIRST_ALERT_SEVERITY: Severity = 'high';

export interface SeverityBand {
  upTo: number;
  severity: Severity;
}

export interface SeverityAttributes {
  'data-severity'?: Severity;
  'data-alert'?: true;
}

export function severityRank(severity: Severity): number {
  return SEVERITY_LEVELS.indexOf(severity);
}

export function isAlertSeverity(severity: Severity | null | undefined): severity is Severity {
  return severity != null && severityRank(severity) >= severityRank(FIRST_ALERT_SEVERITY);
}

export function worstSeverity(...severities: readonly (Severity | null)[]): Severity | null {
  return severities.reduce<Severity | null>((worst, candidate) => {
    if (candidate === null) return worst;
    return worst === null || severityRank(candidate) > severityRank(worst) ? candidate : worst;
  }, null);
}

export function classifyByBands(
  value: number | null,
  bands: readonly SeverityBand[],
  overflowSeverity: Severity,
): Severity | null {
  if (value === null) return null;
  return bands.find(({ upTo }) => value <= upTo)?.severity ?? overflowSeverity;
}

export function severityAttributes(severity: Severity | null | undefined): SeverityAttributes {
  if (!severity) return {};
  return isAlertSeverity(severity)
    ? { 'data-severity': severity, 'data-alert': true }
    : { 'data-severity': severity };
}
