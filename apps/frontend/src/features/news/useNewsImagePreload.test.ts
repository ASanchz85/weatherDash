import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NEWS_IMAGE_PRELOAD_LEAD_MS } from '../../config';
import { buildGameItem, buildNewsRotation } from '../../test/newsFixtures';
import type { NewsRotation } from '../../types/news';
import { useNewsImagePreload } from './useNewsImagePreload';

const mocks = vi.hoisted(() => ({ preloadImage: vi.fn(() => Promise.resolve(true)) }));
vi.mock('./imagePreloader', () => ({ preloadImage: mocks.preloadImage }));

const ITEM_MS = 60_000;
const photo = (rotation: NewsRotation, index: number) => rotation.items[index]?.imageUrl;

describe('useNewsImagePreload', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.preloadImage.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('precarga la primera noticia en cuanto se conoce el lote, antes de mostrarla', () => {
    const rotation = buildNewsRotation('national', 3);
    renderHook(() => useNewsImagePreload({ rotation, activeIndex: 0 }, 'slide', null));

    expect(mocks.preloadImage).toHaveBeenCalledTimes(1);
    expect(mocks.preloadImage).toHaveBeenCalledWith(photo(rotation, 0));
  });

  it('precarga la siguiente noticia unos segundos antes de que le toque', () => {
    const rotation = buildNewsRotation('national', 3);
    renderHook(() => useNewsImagePreload({ rotation, activeIndex: 0 }, 'news', ITEM_MS));
    mocks.preloadImage.mockClear();

    vi.advanceTimersByTime(ITEM_MS - NEWS_IMAGE_PRELOAD_LEAD_MS - 1);
    expect(mocks.preloadImage).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(mocks.preloadImage).toHaveBeenCalledWith(photo(rotation, 1));
  });

  it('cancela la precarga pendiente al cambiar de noticia y programa la de la siguiente', () => {
    const rotation = buildNewsRotation('national', 3);
    const { rerender } = renderHook(
      ({ activeIndex }) => useNewsImagePreload({ rotation, activeIndex }, 'news', ITEM_MS),
      { initialProps: { activeIndex: 0 } },
    );

    rerender({ activeIndex: 1 });
    mocks.preloadImage.mockClear();
    vi.advanceTimersByTime(ITEM_MS);

    expect(mocks.preloadImage).toHaveBeenCalledTimes(1);
    expect(mocks.preloadImage).toHaveBeenCalledWith(photo(rotation, 2));
  });

  it('precarga de inmediato si el turno es más corto que la antelación', () => {
    const rotation = buildNewsRotation('national', 3);
    renderHook(() => useNewsImagePreload({ rotation, activeIndex: 0 }, 'news', NEWS_IMAGE_PRELOAD_LEAD_MS - 1000));
    mocks.preloadImage.mockClear();

    vi.advanceTimersByTime(0);

    expect(mocks.preloadImage).toHaveBeenCalledWith(photo(rotation, 1));
  });

  it('en la última noticia no hay siguiente que precargar', () => {
    const rotation = buildNewsRotation('national', 2);
    renderHook(() => useNewsImagePreload({ rotation, activeIndex: 1 }, 'news', ITEM_MS));
    mocks.preloadImage.mockClear();

    vi.advanceTimersByTime(ITEM_MS);

    expect(mocks.preloadImage).not.toHaveBeenCalled();
  });

  it('si las noticias no avanzan solas solo precarga la actual', () => {
    const rotation = buildNewsRotation('national', 3);
    renderHook(() => useNewsImagePreload({ rotation, activeIndex: 0 }, 'news', null));

    vi.advanceTimersByTime(ITEM_MS);

    expect(mocks.preloadImage).toHaveBeenCalledTimes(1);
  });

  it('con el tiempo en pantalla no precarga el lote anterior', () => {
    const rotation = buildNewsRotation('national', 3);
    renderHook(() => useNewsImagePreload({ rotation, activeIndex: 0 }, 'weather', null));

    expect(mocks.preloadImage).not.toHaveBeenCalled();
  });

  it('en los partidos precarga los logos y las fotos de los líderes', () => {
    const rotation: NewsRotation = { feed: 'nba', size: 5, items: [buildGameItem()] };
    renderHook(() => useNewsImagePreload({ rotation, activeIndex: 0 }, 'video', null));

    expect(mocks.preloadImage).toHaveBeenCalledTimes(4);
    expect(mocks.preloadImage).toHaveBeenCalledWith(expect.stringContaining('/teamlogos/'));
    expect(mocks.preloadImage).toHaveBeenCalledWith(expect.stringContaining('/headshots/'));
  });
});
