import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

import { NEWS_IMAGE_MAX_WAIT_MS, ROTATION_FADE_MS } from '../config';
import { isImageReady, preloadImage } from '../features/news/imagePreloader';
import { ROTATION_FADE_STYLE } from '../features/rotation/fadeStyle';
import type { Theme } from '../types/theme';
import styles from './HeroPanel.module.css';

interface HeroPanelProps {
  label: string;
  /** Solo se expone como atributo; la foto la decide quien usa el panel. */
  theme?: Theme;
  /** Foto de fondo; al cambiar, la nueva se funde sobre la anterior. */
  imageUrl?: string | null;
  /** Espera (hasta un tope) a que la foto esté descargada y la funde al llegar, en lugar de pintarla a medio cargar. */
  awaitImage?: boolean;
  /** `news` añade una capa extra de oscurecimiento para leer mejor el texto; `game` sustituye el degradado por su propio fondo. */
  variant?: 'default' | 'news' | 'game';
  /** Fondo propio que sustituye a la foto; debe ser decorativo. */
  backdrop?: ReactNode;
  /** Pie de foto discreto en la esquina inferior derecha. */
  caption?: string;
  /** Reparte los hijos en vertical: el primero arriba y el último abajo. */
  spread?: boolean;
  children: ReactNode;
}

function photoStyle(url: string): CSSProperties {
  return { backgroundImage: `url(${JSON.stringify(url)})` };
}

/** Mantiene la foto anterior debajo mientras la nueva aparece, para fundirlas en lugar de cortarlas. */
function PhotoLayers({ url, awaitImage }: { url: string | null | undefined; awaitImage: boolean }) {
  const [layers, setLayers] = useState<string[]>(url && (!awaitImage || isImageReady(url)) ? [url] : []);
  // Si al montar no había foto, la primera también debe fundirse al llegar.
  const [startedWithPhoto] = useState(layers.length > 0);

  useEffect(() => {
    if (!url) {
      setLayers([]);
      return;
    }

    let done = false;
    let fadeId: number | undefined;
    let waitId: number | undefined;
    const show = () => {
      // La foto puede llegar y vencer el tope a la vez: solo se muestra una vez.
      if (done) return;
      done = true;
      window.clearTimeout(waitId);
      setLayers((previous) => (previous.at(-1) === url ? previous : [...previous.slice(-1), url]));
      fadeId = window.setTimeout(() => setLayers([url]), ROTATION_FADE_MS * 2 + 50);
    };

    if (!awaitImage || isImageReady(url)) {
      show();
    } else {
      waitId = window.setTimeout(show, NEWS_IMAGE_MAX_WAIT_MS);
      void preloadImage(url).then(show);
    }

    return () => {
      done = true;
      window.clearTimeout(waitId);
      window.clearTimeout(fadeId);
    };
  }, [url, awaitImage]);

  return layers.map((layer, index) => (
    <div
      key={layer}
      className={index === 0 && startedWithPhoto ? styles.image : `${styles.image} ${styles.enter}`}
      style={photoStyle(layer)}
      data-hero-image="photo"
      aria-hidden="true"
    />
  ));
}

/** Panel principal con una foto oscurecida para dar contraste al contenido. */
export function HeroPanel({
  label,
  theme = 'day',
  imageUrl,
  awaitImage = false,
  variant = 'default',
  backdrop,
  caption,
  spread = false,
  children,
}: HeroPanelProps) {
  return (
    <section
      className={styles.hero}
      aria-label={label}
      data-theme={theme}
      data-variant={variant}
      data-spread={spread ? 'true' : undefined}
      style={ROTATION_FADE_STYLE}
    >
      <PhotoLayers url={imageUrl} awaitImage={awaitImage} />
      {backdrop}
      <div className={styles.content}>{children}</div>
      {caption && <p className={styles.caption}>{caption}</p>}
    </section>
  );
}
