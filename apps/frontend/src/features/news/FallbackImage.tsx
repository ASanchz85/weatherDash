import { useState, type ReactNode } from 'react';

interface FallbackImageProps {
  src: string | null;
  alt: string;
  className: string | undefined;
  fallback: ReactNode;
}

/** Imagen externa que, si falta o no carga, se sustituye por un texto en lugar de dejar un hueco roto. */
export function FallbackImage({ src, alt, className, fallback }: FallbackImageProps) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <>{fallback}</>;
  return <img className={className} src={src} alt={alt} onError={() => setFailed(true)} />;
}
