import { apiUrl, fetchText } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * arXiv API: https://info.arxiv.org/help/api/user-manual.html
 * Atom XML over GET. The endpoint sends no CORS headers, so in the browser it
 * always goes through the proxy path.
 */

function textOf(node: Element | null, tag: string): string | null {
  const found = node?.getElementsByTagName(tag)[0]?.textContent ?? null;
  return found ? found.replace(/\s+/g, ' ').trim() : null;
}

export function createArxivConnector(config: SourceConfig): Connector {
  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      const query = context.query.replace(/["\\]/g, ' ').trim();
      const url = apiUrl(config.id, config.baseUrl, '/api/query', {
        params: {
          search_query: `all:"${query}"`,
          start: 0,
          max_results: Math.min(context.limit, 50),
          sortBy: 'relevance',
        },
      });
      const xml = await fetchText(url, { signal: context.signal });
      const document = new DOMParser().parseFromString(xml, 'application/xml');
      if (document.getElementsByTagName('parsererror').length > 0) {
        throw new Error('arXiv returned unreadable XML');
      }
      const entries = Array.from(document.getElementsByTagName('entry'));

      return entries.flatMap((entry, index) => {
        const title = stripMarkup(textOf(entry, 'title'));
        if (!title) return [];
        const authors = Array.from(entry.getElementsByTagName('author'))
          .map((author) => parseAuthorName(textOf(author, 'name') ?? ''))
          .filter((author) => author.name.length > 0);
        const published = textOf(entry, 'published');
        const year = published ? Number(published.slice(0, 4)) : null;
        const links = Array.from(entry.getElementsByTagName('link'));
        const landing = links.find((link) => link.getAttribute('rel') === 'alternate')?.getAttribute('href') ?? null;
        const pdf = links.find((link) => link.getAttribute('type') === 'application/pdf')?.getAttribute('href') ?? null;
        const doi = normalizeDoi(textOf(entry, 'arxiv:doi'));
        const journalRef = textOf(entry, 'arxiv:journal_ref');

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: Number.isFinite(year) ? year : null,
            abstract: stripMarkup(textOf(entry, 'summary')),
            venue: journalRef ?? 'arXiv',
            publisher: 'arXiv',
            doi,
            url: landing,
            fullTextUrl: pdf,
            language: 'en',
            // A journal reference means the preprint was later published, but
            // the peer-review component still treats the record as a preprint.
            docType: journalRef ? 'article' : 'preprint',
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: null,
            isOpenAccess: true,
            rank: index,
            signals: { peerReviewed: journalRef ? true : false },
          },
        ];
      });
    },
  };
}
