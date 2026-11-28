import { ForecastPanel } from '../../components/ForecastPanel';
import { Clock } from '../clock/Clock';
import type { WeatherState } from '../dashboard/useDashboardData';
import { Temperature } from '../weather/Temperature';
import { WeatherIcon } from '../weather/WeatherIcon';
import { WindReading } from '../wind-air/WindReading';
import styles from './WeatherSummary.module.css';

function Unavailable({ state }: { state: Exclude<WeatherState, { status: 'ready' }> }) {
  return (
    <p className={styles.message} role="status" aria-busy={state.status === 'loading'}>
      {state.status === 'loading' ? 'Cargando meteorología…' : 'Meteorología no disponible'}
    </p>
  );
}

/** Franja inferior de las noticias: reloj, temperatura actual y rosa de los vientos. */
export function WeatherSummary({ state }: { state: WeatherState }) {
  return (
    <ForecastPanel label="Resumen del tiempo">
      <div className={styles.summary}>
        <section className={styles.block} aria-label="Hora">
          <Clock />
        </section>
        {state.status === 'ready' ? (
          <>
            <section className={styles.block} aria-label="Temperatura">
              <WeatherIcon
                name={state.data.current.icon}
                isDay={state.data.current.isDay}
                className={styles.icon}
              />
              <div className={styles.text}>
                <p className={styles.temperature}>
                  <Temperature value={state.data.current.temperature} />
                  <span className={styles.unit}>C</span>
                </p>
                <p className={styles.detail}>{state.data.current.description}</p>
              </div>
            </section>
            <div className={`${styles.block} ${styles.windBlock}`}>
              <WindReading
                speed={state.data.current.windSpeed}
                gusts={state.data.current.windGusts}
                directionDegrees={state.data.current.windDirection}
              />
            </div>
          </>
        ) : (
          <Unavailable state={state} />
        )}
      </div>
    </ForecastPanel>
  );
}
