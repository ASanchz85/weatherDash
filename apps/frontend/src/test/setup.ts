import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

import { clearPreloadedImages } from '../features/news/imagePreloader';

/** jsdom no descarga imágenes: esta carga al instante para que las precargas terminen. */
class InstantImage {
  decoding = '';
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
}

beforeEach(() => {
  vi.stubGlobal('Image', InstantImage);
});

afterEach(() => {
  cleanup();
  clearPreloadedImages();
});
