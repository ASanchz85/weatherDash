import type { ServiceLogger } from '../../../shared/service-logger.js';
import type { SnapshotStore } from '../../../shared/snapshot-store.js';
import { isWithinWindows, type FetchSchedule } from '../news.schedule.js';
import type { NbaStandings, NbaStandingsProvider } from './standings.js';

export interface NbaStandingsServiceOptions {
  provider: NbaStandingsProvider;
  url: string;
  /** Mismas ventanas y mínimo entre consultas que los resultados de partidos. */
  schedule: FetchSchedule;
  timeZone: string;
  /** Conserva la última clasificación entre reinicios del servidor. */
  store?: SnapshotStore<NbaStandings> | undefined;
  logger?: ServiceLogger | undefined;
  now?: () => number;
}

export interface CurrentNbaStandings {
  standings: NbaStandings;
  /** Instante (ms) en que se obtuvo de ESPN. */
  fetchedAt: number;
}

export interface NbaStandingsService {
  /** Consulta ESPN si la política lo permite; los fallos se registran y se conserva la última clasificación. */
  refresh(): Promise<void>;
  /** Última clasificación conocida, o null si no hay o la temporada aún no ha empezado. */
  current(): CurrentNbaStandings | null;
}

export function createNbaStandingsService({
  provider,
  url,
  schedule,
  timeZone,
  store,
  logger,
  now = Date.now,
}: NbaStandingsServiceOptions): NbaStandingsService {
  let latest: CurrentNbaStandings | null = null;
  try {
    const stored = store?.load();
    if (stored) latest = { standings: stored.value, fetchedAt: stored.fetchedAt };
  } catch (error) {
    logger?.warn({ err: error }, 'No se pudo leer la clasificación de la NBA persistida');
  }
  let catchUpTried = false;
  let pending: Promise<void> | null = null;

  /** Fuera de las ventanas solo se consulta una vez por arranque, y únicamente si no hay clasificación guardada. */
  function mayFetch(): boolean {
    const instant = now();
    if (latest !== null && instant - latest.fetchedAt < schedule.minIntervalMs) return false;
    if (isWithinWindows(instant, timeZone, schedule.windows)) return true;
    if (catchUpTried || latest !== null) return false;
    catchUpTried = true;
    return true;
  }

  async function refreshOnce(): Promise<void> {
    if (!mayFetch()) return;
    try {
      const standings = await provider.fetchStandings(url);
      latest = { standings, fetchedAt: now() };
    } catch (error) {
      logger?.warn({ err: error, url }, 'No se pudo actualizar la clasificación de la NBA');
      return;
    }
    try {
      store?.save({ value: latest.standings, fetchedAt: latest.fetchedAt });
    } catch (error) {
      logger?.warn({ err: error }, 'No se pudo guardar la clasificación de la NBA');
    }
  }

  return {
    refresh() {
      pending ??= refreshOnce().finally(() => {
        pending = null;
      });
      return pending;
    },
    current() {
      if (latest === null) return null;
      const started = [...latest.standings.east, ...latest.standings.west].some(
        ({ wins, losses }) => wins + losses > 0,
      );
      return started ? latest : null;
    },
  };
}
