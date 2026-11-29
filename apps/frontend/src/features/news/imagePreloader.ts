/** Imágenes retenidas; cubre varias noticias (con los logos y fotos de los partidos) de la actual y la siguiente. */
const MAX_RETAINED = 32;

const retained = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<boolean>>();

function load(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      // Decodificarla ahora evita el parpadeo al pintarla por primera vez; si falla, se pintará igualmente.
      const decoded = typeof image.decode === 'function' ? image.decode().catch(() => undefined) : Promise.resolve();
      void decoded.then(() => resolve(image));
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function retain(url: string, image: HTMLImageElement): void {
  retained.delete(url);
  retained.set(url, image);
  for (const oldest of retained.keys()) {
    if (retained.size <= MAX_RETAINED) break;
    retained.delete(oldest);
  }
}

export function isImageReady(url: string): boolean {
  return retained.has(url);
}

/** Descarga y decodifica la imagen y la conserva en memoria; resuelve a `false` si no pudo cargarse. */
export function preloadImage(url: string): Promise<boolean> {
  const existing = retained.get(url);
  if (existing) {
    // Se vuelve a insertar para que lo más reciente sea lo último en expulsarse.
    retain(url, existing);
    return Promise.resolve(true);
  }

  const inFlight = pending.get(url);
  if (inFlight) return inFlight;

  const request = load(url).then((image) => {
    pending.delete(url);
    if (!image) return false;
    retain(url, image);
    return true;
  });
  pending.set(url, request);
  return request;
}

export function clearPreloadedImages(): void {
  retained.clear();
  pending.clear();
}
