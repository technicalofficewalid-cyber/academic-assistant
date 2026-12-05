import { apiUrl, CONTACT_EMAIL, fetchJson } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, DocType, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * Crossref: https://api.crossref.org/swagger-ui/index.html
 * `query` runs the relevance search over the whole record. No key required.
 */

interface CrossrefItem {
  DOI: string;
  title?: string[];
  author?: Array<{ given?: string; family?: string; name?: string }>;
  issued?: { 'date-parts'?: Array<Array<number | null>> };
  'container-title'?: string[];
  publisher?: string;
  abstract?: string;
  URL?: string;
  type?: string;
  language?: string;
  'is-referenced-by-count'?: number;
  ISSN?: string[];
  subject?: string[];
  volume?: string;
  issue?: string;
  page?: string;
  link?: Array<{ URL?: string; 'content-type'?: string }>;
  license?: Array<{ URL?: string }>;
}

interface CrossrefResponse {
  message: { 'total-results': number; items: CrossrefItem[] };
}

const TYPE_MAP: Record<string, DocType> = {
  'journal-article': 'article',
  'proceedings-article': 'conference',
  'book-chapter': 'book-chapter',
  book: 'book',
  monograph: 'book',
  'edited-book': 'book',
  dissertation: 'thesis',
  'posted-content': 'preprint',
  report: 'report',
  dataset: 'other',
  'peer-review': 'other',
  editorial: 'other',
};

export function createCrossrefConnector(config: SourceConfig): Connector {
  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      const url = apiUrl(config.id, config.baseUrl, '/works', {
        params: {
          query: context.query,
          rows: Math.min(context.limit, 50),
          mailto: CONTACT_EMAIL ?? undefined,
          ...(config.queryParams ?? {}),
        },
      });
      const data = await fetchJson<CrossrefResponse>(url, { signal: context.signal });
      const items = data.message?.items ?? [];

      return items.flatMap((item, index) => {
        const title = stripMarkup(item.title?.[0] ?? null);
        if (!title) return [];
        const doi = normalizeDoi(item.DOI);
        const year = item.issued?.['date-parts']?.[0]?.[0] ?? null;
        const authors = (item.author ?? [])
          .map((author) => {
            const printed = author.name ?? [author.given, author.family].filter(Boolean).join(' ');
            if (!printed) return { family: null, given: null, name: '' };
            const parsed = parseAuthorName(printed);
            return { family: author.family ?? parsed.family, given: author.given ?? parsed.given, name: printed };
          })
          .filter((author) => author.name.length > 0);

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: typeof year === 'number' ? year : null,
            abstract: stripMarkup(item.abstract),
            venue: stripMarkup(item['container-title']?.[0] ?? null),
            publisher: item.publisher ?? null,
            doi,
            url: item.URL ?? (doi ? `https://doi.org/${doi}` : null),
            // Crossref link entries are publisher TDM links and are often behind a paywall,
            // so they are not offered as free full text. Unpaywall resolves legal copies.
            fullTextUrl: null,
            language: item.language ?? null,
            docType: TYPE_MAP[item.type ?? ''] ?? 'other',
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: typeof item['is-referenced-by-count'] === 'number' ? item['is-referenced-by-count'] : null,
            isOpenAccess: (item.license ?? []).length > 0 ? true : null,
            rank: index,
            signals: {
              issn: item.ISSN?.[0] ?? null,
              subjects: item.subject?.slice(0, 6) ?? undefined,
              volume: item.volume ?? null,
              issue: item.issue ?? null,
              pages: item.page ?? null,
            },
          },
        ];
      });
    },
  };
}
