import { Bubbles, CloudOff, Cloud, Flower2, Gauge, Grip, Leaf, Sun } from 'lucide-react';

import { Metric } from '../../components/Metric';
import type { AirQualityData } from '../../types/airQuality';
import type { WeatherData } from '../../types/weather';
import type { AirQualityState, WeatherState } from '../dashboard/useDashboardData';
import detailsStyles from '../weather/WeatherDetails.module.css';
import { formatPercentage, formatUpdatedAt } from '../weather/weatherFormat';
import { weatherStatus } from '../weather/weatherStatus';
import weatherMessageStyles from '../weather/WeatherPanel.module.css';
import styles from './WindAirPanel.module.css';
import { WindReading } from './WindReading';
import {
  airQualityLevel,
  formatMicrograms,
  formatPollen,
  formatPressure,
  formatUvIndex,
} from './windAirFormat';
import { airQualitySeverity, pm10Severity, pm25Severity, uvIndexSeverity } from './windAirSeverity';

interface WindAirPanelProps {
  weather: WeatherState;
  airQuality: AirQualityState;
}

function airQualityStatus(state: AirQualityState): string | null {
  if (state.status !== 'ready') return null;
  return state.data.stale || state.refreshFailed ? 'Aire desactualizado' : null;
}

function AirQualityMetrics({ data }: { data: AirQualityData }) {
  const level = airQualityLevel(data.europeanAqi);

  return (
    <dl className={styles.airMetrics}>
      <Metric
        icon={Leaf}
        label="Calidad del aire"
        value={data.europeanAqi === null ? '—' : String(Math.round(data.europeanAqi))}
        {...(level ? { detail: level.label } : {})}
        severity={airQualitySeverity(level)}
        compact
        wide
      />
      <Metric icon={Grip} label="PM2,5" value={formatMicrograms(data.pm25)} severity={pm25Severity(data.pm25)} compact />
      <Metric icon={Bubbles} label="PM10" value={formatMicrograms(data.pm10)} severity={pm10Severity(data.pm10)} compact />
      <Metric icon={Flower2} label="Polen" value={formatPollen(data.pollen)} compact />
      <Metric
        icon={Sun}
        label="Índice UV"
        value={formatUvIndex(data.uvIndex)}
        severity={uvIndexSeverity(data.uvIndex)}
        compact
      />
    </dl>
  );
}

/** El fallo de la calidad del aire solo afecta a su bloque; el viento y la presión siguen visibles. */
function AirQualityBlock({ state }: { state: AirQualityState }) {
  switch (state.status) {
    case 'loading':
      return (
        <p className={styles.airMessage} aria-busy="true">
          Cargando calidad del aire…
        </p>
      );
    case 'error':
      return (
        <p className={styles.airMessage} role="status">
          <CloudOff className={styles.airMessageIcon} strokeWidth={1.5} aria-hidden="true" />
          Calidad del aire no disponible
        </p>
      );
    case 'ready':
      return <AirQualityMetrics data={state.data} />;
  }
}

interface WindAirDetailsProps {
  data: WeatherData;
  weatherRefreshFailed: boolean;
  airQuality: AirQualityState;
}

function WindAirDetails({ data, weatherRefreshFailed, airQuality }: WindAirDetailsProps) {
  const { location, current } = data;
  const status = weatherStatus(data, weatherRefreshFailed) ?? airQualityStatus(airQuality);

  return (
    <article className={detailsStyles.details}>
      <header className={detailsStyles.header}>
        <div>
          <h2 className={detailsStyles.location}>{location.name}</h2>
          <p className={detailsStyles.country}>Viento y calidad del aire</p>
        </div>
        {status && (
          <p className={detailsStyles.badge} role="status">
            {status}
          </p>
        )}
      </header>

      <div className={styles.body}>
        <WindReading
          speed={current.windSpeed}
          gusts={current.windGusts}
          directionDegrees={current.windDirection}
        />

        <div className={styles.conditions}>
          <dl className={styles.airMetrics}>
            <Metric icon={Gauge} label="Presión" value={formatPressure(current.pressure)} compact />
            <Metric icon={Cloud} label="Nubosidad" value={formatPercentage(current.cloudCover)} compact />
          </dl>
          <AirQualityBlock state={airQuality} />
        </div>
      </div>

      <footer className={detailsStyles.footer}>
        Actualizado: <time dateTime={data.updatedAt}>{formatUpdatedAt(data.updatedAt)}</time>
      </footer>
    </article>
  );
}

/** Segunda vista de la card lateral: viento (con rosa de los vientos) y calidad del aire. */
export function WindAirPanel({ weather, airQuality }: WindAirPanelProps) {
  switch (weather.status) {
    case 'loading':
      return (
        <div className={weatherMessageStyles.message} aria-busy="true">
          <p className={weatherMessageStyles.messageTitle}>Cargando viento y aire…</p>
        </div>
      );
    case 'error':
      return (
        <div className={weatherMessageStyles.message} role="alert">
          <CloudOff className={weatherMessageStyles.messageIcon} strokeWidth={1.5} aria-hidden="true" />
          <p className={weatherMessageStyles.messageTitle}>Viento y aire no disponibles</p>
          <p className={weatherMessageStyles.messageDetail}>{weather.message}</p>
          <p className={weatherMessageStyles.messageDetail}>Se reintentará automáticamente.</p>
        </div>
      );
    case 'ready':
      return (
        <WindAirDetails
          data={weather.data}
          weatherRefreshFailed={weather.refreshFailed}
          airQuality={airQuality}
        />
      );
  }
}
