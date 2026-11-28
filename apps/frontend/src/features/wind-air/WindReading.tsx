import utilities from '../../styles/utilities.module.css';
import {
  isAlertSeverity,
  SEVERITY_LABELS,
  severityAttributes,
  worstSeverity,
} from '../severity/severity';
import { formatWindSpeed } from '../weather/weatherFormat';
import { formatWindDirection } from './windAirFormat';
import { windSeverity } from './windAirSeverity';
import styles from './WindReading.module.css';
import { WindRose } from './WindRose';

interface WindReadingProps {
  speed: number;
  gusts: number | null;
  directionDegrees: number | null;
  /** Tamaños configurables con --wind-rose-size, --wind-speed-size, --wind-detail-size y --wind-gap. */
  className?: string;
}

/** Única definición del viento (rosa, velocidad, dirección, rachas y severidad) para todas las vistas. */
export function WindReading({ speed, gusts, directionDegrees, className }: WindReadingProps) {
  const speedSeverity = windSeverity(speed);
  const gustSeverity = windSeverity(gusts);
  const readingSeverity = worstSeverity(speedSeverity, gustSeverity);
  const alertGustSeverity = isAlertSeverity(gustSeverity) ? gustSeverity : null;

  return (
    <section
      className={[styles.reading, className].filter(Boolean).join(' ')}
      aria-label="Viento"
      {...severityAttributes(readingSeverity)}
    >
      <WindRose directionDegrees={directionDegrees} severity={readingSeverity} className={styles.rose} />
      <div className={styles.text}>
        <p className={styles.speed} {...severityAttributes(speedSeverity)}>
          {Math.round(speed)}
          <span className={styles.unit}>km/h</span>
        </p>
        <p className={styles.detail}>Dirección {formatWindDirection(directionDegrees)}</p>
        <p className={styles.detail} {...(alertGustSeverity ? { 'data-severity': alertGustSeverity } : {})}>
          Rachas {gusts === null ? '—' : formatWindSpeed(gusts)}
        </p>
        {readingSeverity && (
          <p className={utilities.srOnly}>Nivel de viento {SEVERITY_LABELS[readingSeverity].toLowerCase()}</p>
        )}
      </div>
    </section>
  );
}
