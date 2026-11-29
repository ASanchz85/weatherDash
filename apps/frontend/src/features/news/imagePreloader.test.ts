import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearPreloadedImages, isImageReady, preloadImage } from './imagePreloader';

class FakeImage {
  static instances: FakeImage[] = [];
  decoding = '';
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  url = '';
  decode = vi.fn(() => Promise.resolve());

  constructor() {
    FakeImage.instances.push(this);
  }

  set src(value: string) {
    this.url = value;
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('imagePreloader', () => {
  beforeEach(() => {
    FakeImage.instances = [];
    vi.stubGlobal('Image', FakeImage);
  });

  afterEach(() => {
    clearPreloadedImages();
  });

  it('descarga, decodifica y marca la imagen como lista', async () => {
    const result = preloadImage('/a.webp');
    expect(isImageReady('/a.webp')).toBe(false);

    FakeImage.instances[0]?.onload?.();

    await expect(result).resolves.toBe(true);
    expect(FakeImage.instances[0]?.decode).toHaveBeenCalled();
    expect(isImageReady('/a.webp')).toBe(true);
  });

  it('no repite la petición de una imagen en curso ni de una ya lista', async () => {
    const first = preloadImage('/a.webp');
    const second = preloadImage('/a.webp');
    expect(FakeImage.instances).toHaveLength(1);

    FakeImage.instances[0]?.onload?.();
    await Promise.all([first, second]);
    await preloadImage('/a.webp');

    expect(FakeImage.instances).toHaveLength(1);
  });

  it('si la decodificación falla la imagen se conserva igualmente', async () => {
    const result = preloadImage('/a.webp');
    const image = FakeImage.instances[0];
    image?.decode.mockRejectedValueOnce(new Error('no decodificable'));
    image?.onload?.();

    await expect(result).resolves.toBe(true);
    expect(isImageReady('/a.webp')).toBe(true);
  });

  it('una imagen que falla no se conserva y puede reintentarse', async () => {
    const result = preloadImage('/rota.webp');
    FakeImage.instances[0]?.onerror?.();

    await expect(result).resolves.toBe(false);
    expect(isImageReady('/rota.webp')).toBe(false);

    void preloadImage('/rota.webp');
    expect(FakeImage.instances).toHaveLength(2);
  });

  it('expulsa las más antiguas al superar el límite y respeta las usadas recientemente', async () => {
    const load = async (url: string) => {
      const result = preloadImage(url);
      FakeImage.instances.find((image) => image.url === url)?.onload?.();
      await result;
    };

    await load('/0.webp');
    for (let index = 1; index < 32; index += 1) await load(`/${index}.webp`);
    await preloadImage('/0.webp');
    await load('/nueva.webp');
    await flush();

    expect(isImageReady('/0.webp')).toBe(true);
    expect(isImageReady('/1.webp')).toBe(false);
    expect(isImageReady('/nueva.webp')).toBe(true);
  });
});
