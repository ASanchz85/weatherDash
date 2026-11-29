import { LOCALE } from '../../config';

const publishedFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Fecha y hora de publicación para la metadata de la noticia, por ejemplo «24 nov, 08:32». */
export function formatPublishedAt(isoDate: string): string {
  return publishedFormatter.format(new Date(isoDate));
}

export interface CommemorationDate {
  /** Por ejemplo «26 de noviembre». */
  dayMonth: string;
  year: string;
}

const COMMEMORATION_DATE = /^(.+) de (\d{1,4})$/;

/** Estado de un partido terminado, con las prórrogas si las hubo. */
export function formatGameStatus(overtimes: number): string {
  if (overtimes <= 0) return 'Final';
  return overtimes === 1 ? 'Final · Prórroga' : `Final · ${overtimes} prórrogas`;
}

const MISSING_STAT = '–';

export function formatCount(value: number | null): string {
  return value === null ? MISSING_STAT : String(value);
}

/** Porcentaje sin decimales: en una pantalla de lejos 51,2 y 51 se leen igual. */
export function formatPercent(value: number | null): string {
  return value === null ? MISSING_STAT : `${Math.round(value)}%`;
}

/** Separa la fecha de una efeméride («26 de noviembre de 2018») en día y mes por un lado y año por otro. */
export function splitCommemorationDate(label: string): CommemorationDate | null {
  const match = COMMEMORATION_DATE.exec(label.trim());
  return match?.[1] && match[2] ? { dayMonth: match[1], year: match[2] } : null;
}
