import { fetchFeedText, NewsProviderError, type FeedRequestOptions } from '../news.http.js';
import type { NewsProvider } from '../news.types.js';
import { mapScoreboard } from './espn.mapper.js';

export function createEspnNbaProvider(options: FeedRequestOptions): NewsProvider {
  return {
    async fetchFeed(url) {
      const text = await fetchFeedText(url, options);
      let body: unknown;
      try {
        body = JSON.parse(text);
      } catch (error) {
        throw new NewsProviderError('El scoreboard de la NBA no es un JSON válido', { cause: error });
      }
      return mapScoreboard(body);
    },
  };
}
