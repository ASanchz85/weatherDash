import { afterEach, describe, expect, it } from 'vitest';

import { IN_MEMORY_DATABASE, openDatabase, type SqliteDatabase } from '../../database/database.js';
import { buildGameResult } from '../../test/espn-fixtures.js';
import { buildNewsItem } from '../../test/fixtures.js';
import { createNewsRepository } from './news.repository.js';

const databases: SqliteDatabase[] = [];

function createRepository() {
  const db = openDatabase(IN_MEMORY_DATABASE);
  databases.push(db);
  return { db, repository: createNewsRepository(db) };
}

/** Noticias con fecha creciente: la de índice mayor es la más reciente. */
function buildItems(count: number, start = 0) {
  return Array.from({ length: count }, (_, index) =>
    buildNewsItem(`n${start + index}`, { publishedAt: Date.UTC(2026, 10, 24, 0, start + index) }),
  );
}

afterEach(() => {
  databases.splice(0).forEach((db) => db.close());
});

describe('createNewsRepository', () => {
  it('filtra duplicados por URL aunque lleguen por otro feed', () => {
    const { db, repository } = createRepository();
    const item = buildNewsItem('a');

    expect(repository.saveItems('national', [item, item])).toBe(1);
    expect(repository.saveItems('international', [item])).toBe(0);

    expect(db.prepare('SELECT feed FROM news').pluck().all()).toEqual(['national']);
  });

  it('conserva el origen del feed independiente de la categoría de Europa Press', () => {
    const { db, repository } = createRepository();

    repository.saveItems('markets', [buildNewsItem('a', { category: 'Economía' })]);

    expect(db.prepare('SELECT feed, category FROM news').get()).toEqual({ feed: 'markets', category: 'Economía' });
  });

  it('elimina las noticias anteriores al instante indicado', () => {
    const { db, repository } = createRepository();
    repository.saveItems('national', [
      buildNewsItem('old', { publishedAt: 1000 }),
      buildNewsItem('new', { publishedAt: 5000 }),
    ]);

    expect(repository.deleteOlderThan(2000)).toBe(1);
    expect(db.prepare('SELECT title FROM news').pluck().all()).toEqual(['Titular new']);
  });

  it('entrega las más recientes sin mostrar y avanza en la siguiente petición', () => {
    const { repository } = createRepository();
    repository.saveItems('national', buildItems(12));

    const first = repository.takeNextBatch('national', 8).map((item) => item.title);
    const second = repository.takeNextBatch('national', 8).map((item) => item.title);

    expect(first).toEqual(['n11', 'n10', 'n9', 'n8', 'n7', 'n6', 'n5', 'n4'].map((id) => `Titular ${id}`));
    // Solo quedan 4 sin mostrar: se completan con las más recientes ya mostradas.
    expect(second).toEqual(['n11', 'n10', 'n9', 'n8', 'n3', 'n2', 'n1', 'n0'].map((id) => `Titular ${id}`));
  });

  it('reinicia el estado de mostrado cuando todas las noticias ya se han mostrado', () => {
    const { db, repository } = createRepository();
    repository.saveItems('national', buildItems(8));

    repository.takeNextBatch('national', 8);
    const again = repository.takeNextBatch('national', 8);

    expect(again).toHaveLength(8);
    expect(again[0]?.title).toBe('Titular n7');
    expect(db.prepare('SELECT COUNT(*) FROM news WHERE has_been_shown = 1').pluck().get()).toBe(8);
  });

  it('solo muestra lo que hay cuando el feed tiene menos noticias que el límite', () => {
    const { repository } = createRepository();
    repository.saveItems('national', buildItems(3));

    expect(repository.takeNextBatch('national', 8)).toHaveLength(3);
    expect(repository.takeNextBatch('national', 8)).toHaveLength(3);
  });

  it('mantiene independientes los feeds y devuelve vacío si no hay noticias', () => {
    const { repository } = createRepository();
    repository.saveItems('national', buildItems(2));

    expect(repository.takeNextBatch('markets', 8)).toEqual([]);
    expect(repository.takeNextBatch('national', 8)).toHaveLength(2);
  });

  it('puede limitar la eliminación a un feed', () => {
    const { db, repository } = createRepository();
    repository.saveItems('national', [buildNewsItem('a', { publishedAt: 1000 })]);
    repository.saveItems('commemorations', [buildNewsItem('b', { publishedAt: 1000 })]);

    expect(repository.deleteOlderThan(2000, 'commemorations')).toBe(1);
    expect(db.prepare('SELECT feed FROM news').pluck().all()).toEqual(['national']);
  });

  it('indica si el feed tiene noticias desde un instante', () => {
    const { repository } = createRepository();
    repository.saveItems('commemorations', [buildNewsItem('a', { publishedAt: 5000 })]);

    expect(repository.hasItemsSince('commemorations', 5000)).toBe(true);
    expect(repository.hasItemsSince('commemorations', 5001)).toBe(false);
    expect(repository.hasItemsSince('national', 0)).toBe(false);
  });

  it('con un instante mínimo ignora las noticias anteriores, también al completar el lote', () => {
    const { repository } = createRepository();
    repository.saveItems('commemorations', [
      buildNewsItem('old', { publishedAt: 1000 }),
      buildNewsItem('new', { publishedAt: 5000 }),
    ]);

    expect(repository.takeNextBatch('commemorations', 5, 2000).map((item) => item.title)).toEqual(['Titular new']);
    expect(repository.takeNextBatch('commemorations', 5, 2000).map((item) => item.title)).toEqual(['Titular new']);
  });

  describe('resultados de partidos', () => {
    const titles = (items: { title: string }[]) => items.map((item) => item.title.replace('Titular ', ''));

    /** Partido guardado como los dem\u00e1s elementos del feed, con su detalle en `game`. */
    function buildGameItem(slug: string, publishedAt: number, gameDay = '2026-11-28') {
      return buildNewsItem(slug, { publishedAt, game: buildGameResult({ eventId: slug, gameDay }) });
    }

    it('guarda el detalle del partido y lo entrega con la noticia', () => {
      const { repository } = createRepository();
      const game = buildGameResult();
      repository.saveItems('nba', [buildNewsItem('g', { game }), buildNewsItem('a')]);

      const [first, second] = repository.takeNextBatch('nba', 5);

      expect(first?.game).toEqual(game);
      expect(second?.game).toBeUndefined();
    });

    it('al volver a guardar un partido lo actualiza y conserva si ya se mostr\u00f3', () => {
      const { db, repository } = createRepository();
      repository.saveItems('nba', [buildNewsItem('g', { title: 'Antes', game: buildGameResult({ overtimes: 0 }) })]);
      repository.takeNextBatch('nba', 5);

      const changed = repository.saveItems('nba', [
        buildNewsItem('g', { title: 'Despu\u00e9s', game: buildGameResult({ overtimes: 1 }) }),
      ]);

      expect(changed).toBe(1);
      expect(db.prepare('SELECT COUNT(*) FROM news').pluck().get()).toBe(1);
      expect(db.prepare('SELECT title, has_been_shown, payload FROM news').get()).toMatchObject({
        title: 'Despu\u00e9s',
        has_been_shown: 1,
        payload: expect.stringContaining('"overtimes":1'),
      });
    });

    it('elimina solo los partidos de jornadas anteriores y no las noticias', () => {
      const { db, repository } = createRepository();
      repository.saveItems('nba', [
        buildGameItem('viejo', 1000, '2026-11-27'),
        buildGameItem('nuevo', 2000, '2026-11-28'),
        buildNewsItem('articulo', { publishedAt: 500 }),
      ]);

      expect(repository.deleteGamesBefore('nba', '2026-11-28')).toBe(1);
      expect(db.prepare('SELECT title FROM news ORDER BY pub_date').pluck().all()).toEqual([
        'Titular articulo',
        'Titular nuevo',
      ]);
    });

    it('indica si el feed tiene partidos guardados', () => {
      const { repository } = createRepository();
      repository.saveItems('nba', [buildNewsItem('articulo')]);
      expect(repository.hasGames('nba')).toBe(false);

      repository.saveItems('nba', [buildGameItem('g', 1000)]);

      expect(repository.hasGames('nba')).toBe(true);
      expect(repository.hasGames('national')).toBe(false);
    });

    it('entrega los partidos primero y mezcla noticias: 3 partidos y 2 noticias de cada 5', () => {
      const { repository } = createRepository();
      const games = Array.from({ length: 10 }, (_, index) => buildGameItem(`g${index}`, Date.UTC(2026, 10, 24, 1, index)));
      // Las noticias son m\u00e1s recientes que los partidos, pero los partidos van delante.
      const articles = Array.from({ length: 4 }, (_, index) =>
        buildNewsItem(`a${index}`, { publishedAt: Date.UTC(2026, 10, 24, 9, index) }),
      );
      repository.saveItems('nba', [...games, ...articles]);

      expect(titles(repository.takeNextBatch('nba', 5, undefined, 3))).toEqual(['g9', 'g8', 'g7', 'a3', 'a2']);
      expect(titles(repository.takeNextBatch('nba', 5, undefined, 3))).toEqual(['g6', 'g5', 'g4', 'a1', 'a0']);
      // Quedan solo 4 partidos sin mostrar: se reinicia el feed y se completa con la noticia m\u00e1s reciente.
      expect(titles(repository.takeNextBatch('nba', 5, undefined, 3))).toEqual(['g3', 'g2', 'g1', 'g0', 'a3']);
    });

    it('sin noticias el lote se llena solo de partidos y sin partidos conserva el orden normal', () => {
      const { repository } = createRepository();
      repository.saveItems('nba', Array.from({ length: 6 }, (_, index) => buildGameItem(`g${index}`, 1000 + index)));
      repository.saveItems('national', buildItems(4));

      expect(titles(repository.takeNextBatch('nba', 5, undefined, 3))).toEqual(['g5', 'g4', 'g3', 'g2', 'g1']);
      expect(titles(repository.takeNextBatch('national', 4, undefined, 1))).toEqual(['n3', 'n2', 'n1', 'n0']);
    });
  });
});
