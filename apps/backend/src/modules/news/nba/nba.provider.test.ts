import { describe, expect, it, vi } from 'vitest';

import { NBA_FEED_XML } from '../../../test/fixtures.js';
import { NewsProviderError } from '../news.http.js';
import { adaptNbaItems } from './nba.adapter.js';
import { createNbaProvider, parseNbaFeed } from './nba.provider.js';

describe('parseNbaFeed', () => {
  it('normaliza el feed: imagen aunque el vídeo vaya primero, sección como categoría y resumen sin restos de WordPress', () => {
    expect(parseNbaFeed(NBA_FEED_XML)).toEqual([
      {
        title: '¿Ha cambiado el arbitraje de la NBA?',
        link: 'https://www.nbamaniacs.com/articulos/cambios-arbitraje-nba',
        description:
          'La liga parece por fin haberse tomado en serio los puntos de énfasis anunciados en el mes de septiembre',
        enclosureUrl: 'https://www.nbamaniacs.com/wp-content/uploads/2026/11/arbitraje-nba.jpg',
        guid: 'https://www.nbamaniacs.com/?p=437944',
        publishedAt: Date.UTC(2026, 10, 27, 9),
        category: 'Artículos',
      },
      {
        title: 'Sobreviviendo a los ‘anotadores’ (jornada 25/11/2026)',
        link: 'https://www.nbamaniacs.com/pospartidos/sobreviviendo-anotadores-25-11-2026',
        description: 'Una noche NBA para recordar que tener una gran estrella no siempre triunfa',
        enclosureUrl: 'https://www.nbamaniacs.com/wp-content/uploads/2026/11/jue26-giannis.jpg',
        guid: 'https://www.nbamaniacs.com/?p=437876',
        publishedAt: Date.UTC(2026, 10, 26, 10, 0, 15),
        category: 'Pospartidos NBA',
      },
    ]);
  });

  it('descarta las noticias que solo traen vídeo', () => {
    expect(parseNbaFeed(NBA_FEED_XML).map((item) => item.title)).not.toContain('Solo trae un vídeo');
  });

  it('limpia un ítem de Rumores tal y como lo publica WordPress: entidades, miniatura, firma y vídeo de YouTube', () => {
    const xml = `<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel><item>
<title>Dalton Knecht, en la lista de dos &#8216;contenders&#8217; &amp; m&#225;s</title>
<link>https://www.nbamaniacs.com/rumores-nba/dalton-knecht-en-lista-dos-contenders/</link>
<pubDate>Fri, 23 Oct 2026 05:30:15 +0000</pubDate>
<category><![CDATA[Rumores NBA]]></category>
<category><![CDATA[Dalton Knecht]]></category>
<guid isPermaLink="false">https://www.nbamaniacs.com/?p=435405</guid>
<description><![CDATA[<div style="margin: 5px 5% 10px 5%;"><img src="https://www.nbamaniacs.com/wp-content/uploads/2026/10/vie23-Dalton-Knecht-300x169.jpg" width="300" height="169" title="" alt="Dalton Knecht" /></div><div><p>Recién despedido por los Lakers, el escolta recibe el interés de varios equipos</p>
<p>La entrada <a rel="nofollow" href="https://www.nbamaniacs.com/rumores-nba/dalton-knecht-en-lista-dos-contenders/">Dalton Knecht</a> se publicó primero en <a rel="nofollow" href="https://www.nbamaniacs.com">NBAManiacs</a>.</p>
</div><div>&nbsp;</div><div><em>Source: <a href="https://www.nbamaniacs.com/rumores-nba/dalton-knecht-en-lista-dos-contenders/" target="_blank">NBAManiacs</a></em></div>]]></description>
<enclosure url="https://www.nbamaniacs.com/wp-content/uploads/2026/10/vie23-Dalton-Knecht.jpg" length="106057" type="image/jpg" />
<media:content url="https://www.youtube.com/embed/72Xsz8Qw4qA" medium="video"><media:player url="https://www.youtube.com/embed/72Xsz8Qw4qA" /></media:content>
</item></channel></rss>`;

    expect(parseNbaFeed(xml)).toEqual([
      {
        title: 'Dalton Knecht, en la lista de dos ‘contenders’ & más',
        link: 'https://www.nbamaniacs.com/rumores-nba/dalton-knecht-en-lista-dos-contenders',
        description: 'Recién despedido por los Lakers, el escolta recibe el interés de varios equipos',
        enclosureUrl: 'https://www.nbamaniacs.com/wp-content/uploads/2026/10/vie23-Dalton-Knecht.jpg',
        guid: 'https://www.nbamaniacs.com/?p=435405',
        publishedAt: Date.UTC(2026, 9, 23, 5, 30, 15),
        category: 'Rumores NBA',
      },
    ]);
  });

  it('descarta las previas por su categoría o por su ruta, pero no por mencionar «previa» en el titular', () => {
    const item = (title: string, path: string, category: string) => `<item>
<title>${title}</title>
<link>https://www.nbamaniacs.com/${path}/</link>
<pubDate>Sat, 28 Nov 2026 07:53:59 +0000</pubDate>
<category><![CDATA[${category}]]></category>
<enclosure url="https://www.nbamaniacs.com/wp-content/uploads/2026/11/${path.replace('/', '-')}.jpg" length="1" type="image/jpg" />
</item>`;
    const xml = `<rss version="2.0"><channel>${[
      item('Rockets vs 76ers: previa, pronósticos y estadísticas', 'previas/previa-rockets-vs-76ers', 'Previas NBA'),
      item('Otra previa sin categoría reconocible', 'previas/otra-previa', 'Noticias'),
      item('Previa con la categoría en singular', 'noticias/singular', 'Previa'),
      item('La previa del All-Star se adelanta', 'noticias/previa-all-star', 'Noticias'),
    ].join('')}</channel></rss>`;

    expect(parseNbaFeed(xml).map((parsed) => parsed.title)).toEqual(['La previa del All-Star se adelanta']);
  });

  it('acepta un feed sin noticias y rechaza documentos que no son un RSS', () => {
    expect(parseNbaFeed('<rss version="2.0"><channel><title>Vacío</title></channel></rss>')).toEqual([]);
    expect(() => parseNbaFeed('<html><body>Error</body></html>')).toThrow(NewsProviderError);
  });
});

describe('adaptNbaItems', () => {
  it('usa el enlace como guid y deja la descripción y la categoría vacías cuando faltan', () => {
    const [item] = adaptNbaItems([
      {
        title: 'T',
        link: 'https://www.nbamaniacs.com/a/',
        enclosure: [{ '@_url': 'https://www.nbamaniacs.com/a.jpg' }],
        pubDate: 'Fri, 27 Nov 2026 09:00:00 +0000',
      },
    ]);

    expect(item).toMatchObject({ guid: 'https://www.nbamaniacs.com/a', description: '', category: '' });
  });
});

describe('createNbaProvider', () => {
  it('descarga el feed con timeout y lo adapta', async () => {
    const fetchFn = vi.fn().mockResolvedValue(new Response(NBA_FEED_XML));
    const provider = createNbaProvider({ requestTimeoutMs: 5000, fetchFn });

    const items = await provider.fetchFeed('https://example.com/nba.xml');

    expect(items).toHaveLength(2);
    expect(fetchFn).toHaveBeenCalledWith('https://example.com/nba.xml', { signal: expect.any(AbortSignal) });
  });

  it('convierte los fallos de red y los estados HTTP de error en NewsProviderError', async () => {
    const network = createNbaProvider({
      requestTimeoutMs: 5000,
      fetchFn: vi.fn().mockRejectedValue(new TypeError('fetch failed')),
    });
    const http = createNbaProvider({
      requestTimeoutMs: 5000,
      fetchFn: vi.fn().mockResolvedValue(new Response('', { status: 500 })),
    });

    await expect(network.fetchFeed('https://example.com')).rejects.toThrow(NewsProviderError);
    await expect(http.fetchFeed('https://example.com')).rejects.toThrow(/HTTP 500/);
  });
});
