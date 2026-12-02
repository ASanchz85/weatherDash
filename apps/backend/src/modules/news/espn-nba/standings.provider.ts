import { fetchFeedText, NewsProviderError, type FeedRequestOptions } from '../news.http.js';
import { mapStandings } from './standings.mapper.js';
import type { NbaStandingsProvider } from './standings.js';

export function createEspnNbaStandingsProvider(options: FeedRequestOptions): NbaStandingsProvider {
  return {
    async fetchStandings(url) {
      const text = await fetchFeedText(url, options);
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch (error) {
        throw new NewsProviderError('La clasificación de la NBA no es un JSON válido', { cause: error });
      }
      return mapStandings(body);
    },
  };
}
