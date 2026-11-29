import { useEffect } from 'react';

import { NEWS_IMAGE_PRELOAD_LEAD_MS } from '../../config';
import type { ActiveNews, CycleView } from '../rotation/useDashboardCycle';
import { preloadImage } from './imagePreloader';
import { newsItemImageUrls } from './newsImages';

/**
 * Descarga las imágenes de la noticia activa en cuanto se conoce el lote (durante la diapositiva y el vídeo) y las de
 * la siguiente unos segundos antes de que le toque, para que el hero no espere a la red al rotar.
 * `newsItemDurationMs` es null cuando las noticias no avanzan solas.
 */
export function useNewsImagePreload(
  news: ActiveNews | null,
  view: CycleView,
  newsItemDurationMs: number | null,
): void {
  const rotation = news?.rotation ?? null;
  const activeIndex = news?.activeIndex ?? 0;

  useEffect(() => {
    // Con el tiempo en pantalla el lote conservado es el anterior: no hay nada que precargar.
    if (!rotation || view === 'weather') return;

    const preload = (index: number) => {
      const item = rotation.items[index];
      if (item) for (const url of newsItemImageUrls(item)) void preloadImage(url);
    };

    preload(activeIndex);
    if (view !== 'news' || newsItemDurationMs === null) return;

    const id = window.setTimeout(
      () => preload(activeIndex + 1),
      Math.max(0, newsItemDurationMs - NEWS_IMAGE_PRELOAD_LEAD_MS),
    );
    return () => window.clearTimeout(id);
  }, [rotation, activeIndex, view, newsItemDurationMs]);
}
