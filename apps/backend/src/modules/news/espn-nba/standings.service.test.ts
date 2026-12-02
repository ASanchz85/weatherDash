import { describe, expect, it, vi } from 'vitest';

import type { SnapshotStore, StoredSnapshot } from '../../../shared/snapshot-store.js';
import { buildNbaStandings } from '../../../test/espn-fixtures.js';
import { parseFetchWindows, type FetchWindows } from '../news.schedule.js';
import type { NbaStandings, NbaStandingsProvider } from './standings.js';
import { createNbaStandingsService } from './standings.service.js';

// 11:00 en Madrid.
const NOW = Date.UTC(2026, 10, 24, 10);
const MIN_INTERVAL_MS = 55 * 60 * 1000;
const WINDOW_OPEN = parseFetchWindows('daily 10:00-12:00') as FetchWindows;
const WINDOW_CLOSED = parseFetchWindows('daily 00:00-09:00') as FetchWindows;

function setup({
  windows = WINDOW_OPEN,
  stored = null,
  fetchStandings = vi.fn(async (_url: string) => buildNbaStandings()),
}: {
  windows?: FetchWindows;
  stored?: StoredSnapshot<NbaStandings> | null;
  fetchStandings?: NbaStandingsProvider['fetchStandings'];
} = {}) {
  const clock = { now: NOW };
  const store: SnapshotStore<NbaStandings> = { load: vi.fn(() => stored), save: vi.fn() };
  const logger = { warn: vi.fn() };
  const service = createNbaStandingsService({
    provider: { fetchStandings },
    url: 'https://example.com/clasificacion',
    schedule: { windows, minIntervalMs: MIN_INTERVAL_MS },
    timeZone: 'Europe/Madrid',
    store,
    logger,
    now: () => clock.now,
  });
  return { clock, service, store, logger, fetchStandings };
}

describe('createNbaStandingsService', () => {
  it('consulta dentro de la ventana y conserva la clasificación', async () => {
    const { service, store, fetchStandings } = setup();

    await service.refresh();

    expect(fetchStandings).toHaveBeenCalledWith('https://example.com/clasificacion');
    expect(service.current()).toEqual({ standings: buildNbaStandings(), fetchedAt: NOW });
    expect(store.save).toHaveBeenCalledWith({ value: buildNbaStandings(), fetchedAt: NOW });
  });

  it('no vuelve a consultar antes del mínimo entre consultas', async () => {
    const { clock, service, fetchStandings } = setup();
    await service.refresh();

    clock.now = NOW + MIN_INTERVAL_MS - 1;
    await service.refresh();
    expect(fetchStandings).toHaveBeenCalledTimes(1);

    clock.now = NOW + MIN_INTERVAL_MS;
    await service.refresh();
    expect(fetchStandings).toHaveBeenCalledTimes(2);
  });

  it('respeta el mínimo usando la hora de la clasificación persistida', async () => {
    const { service, fetchStandings } = setup({ stored: { value: buildNbaStandings(), fetchedAt: NOW - 60_000 } });

    await service.refresh();

    expect(fetchStandings).not.toHaveBeenCalled();
    expect(service.current()?.fetchedAt).toBe(NOW - 60_000);
  });

  it('fuera de las ventanas consulta una sola vez por arranque si no hay clasificación', async () => {
    const { clock, service, fetchStandings } = setup({ windows: WINDOW_CLOSED });

    await service.refresh();
    clock.now = NOW + 2 * MIN_INTERVAL_MS;
    await service.refresh();

    expect(fetchStandings).toHaveBeenCalledTimes(1);
  });

  it('fuera de las ventanas no consulta si ya hay clasificación guardada', async () => {
    const { service, fetchStandings } = setup({
      windows: WINDOW_CLOSED,
      stored: { value: buildNbaStandings(), fetchedAt: NOW - 24 * 60 * 60 * 1000 },
    });

    await service.refresh();

    expect(fetchStandings).not.toHaveBeenCalled();
    expect(service.current()).not.toBeNull();
  });

  it('si la consulta falla registra el error y conserva la última clasificación', async () => {
    const fetchStandings = vi
      .fn<NbaStandingsProvider['fetchStandings']>()
      .mockResolvedValueOnce(buildNbaStandings())
      .mockRejectedValueOnce(new Error('caído'));
    const { clock, service, logger, store } = setup({ fetchStandings });
    await service.refresh();

    clock.now = NOW + MIN_INTERVAL_MS;
    await expect(service.refresh()).resolves.toBeUndefined();

    expect(logger.warn).toHaveBeenCalledWith(expect.objectContaining({ err: expect.any(Error) }), expect.any(String));
    expect(service.current()?.fetchedAt).toBe(NOW);
    expect(store.save).toHaveBeenCalledTimes(1);
  });

  it('comparte la consulta en curso entre refrescos simultáneos', async () => {
    const { service, fetchStandings } = setup();

    await Promise.all([service.refresh(), service.refresh()]);

    expect(fetchStandings).toHaveBeenCalledTimes(1);
  });

  it('no entrega clasificación antes de que se juegue ningún partido', async () => {
    const preseason = buildNbaStandings();
    [...preseason.east, ...preseason.west].forEach((team) => {
      team.wins = 0;
      team.losses = 0;
    });
    const { service } = setup({ fetchStandings: async () => preseason });

    await service.refresh();

    expect(service.current()).toBeNull();
  });

  it('un fallo al leer o guardar la persistencia no impide servir la clasificación', async () => {
    const { service, store, logger } = setup();
    vi.mocked(store.save).mockImplementation(() => {
      throw new Error('disco lleno');
    });

    await service.refresh();

    expect(service.current()).not.toBeNull();
    expect(logger.warn).toHaveBeenCalled();
  });
});
