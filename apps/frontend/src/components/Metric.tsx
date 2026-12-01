import type { LucideIcon } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

import { SEVERITY_LABELS, severityAttributes, type Severity } from '../features/severity/severity';
import styles from './Metric.module.css';
import utilities from '../styles/utilities.module.css';

interface MetricProps {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  /** Texto breve junto al valor, con el color de la severidad si la hay; sustituye al nivel oculto. */
  detail?: string;
  highlighted?: boolean;
  /** Color del borde resaltado; por defecto el del tema. */
  highlightColor?: string;
  /** Colorea el valor y, desde el nivel de alerta, tinta la ficha. */
  severity?: Severity | null;
  /** Altura reducida para vistas con muchas fichas. */
  compact?: boolean;
  /** Ocupa todas las columnas de la cuadrícula. */
  wide?: boolean;
}

/** Ficha de una medida (etiqueta con icono y valor) para listas de definición <dl>. */
export function Metric({
  icon: Icon,
  label,
  value,
  detail,
  highlighted = false,
  highlightColor,
  severity = null,
  compact = false,
  wide = false,
}: MetricProps) {
  const className = [
    styles.metric,
    highlighted && styles.highlighted,
    compact && styles.compact,
    wide && styles.wide,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={className}
      style={highlightColor ? ({ '--highlight-color': highlightColor } as CSSProperties) : undefined}
      {...severityAttributes(severity)}
    >
      <dt className={styles.label}>
        <Icon className={styles.icon} strokeWidth={1.75} aria-hidden="true" />
        {label}
      </dt>
      <dd className={styles.value}>
        {value}
        {detail && <span className={styles.detail}>{detail}</span>}
        {severity && !detail && (
          <span className={utilities.srOnly}>Nivel {SEVERITY_LABELS[severity].toLowerCase()}</span>
        )}
      </dd>
    </div>
  );
}
