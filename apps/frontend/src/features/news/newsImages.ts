import type { NewsItem } from '../../types/news';

/** Todas las imágenes que dibuja el hero de una noticia: la foto, o en los partidos los logos y las fotos de los líderes. */
export function newsItemImageUrls(item: NewsItem): string[] {
  const urls = [item.imageUrl];
  for (const team of item.game?.teams ?? []) {
    urls.push(team.logo ?? '', team.leader?.headshot ?? '');
  }
  for (const team of [...(item.standings?.east ?? []), ...(item.standings?.west ?? [])]) {
    urls.push(team.logo ?? '');
  }
  return urls.filter((url) => url !== '');
}
