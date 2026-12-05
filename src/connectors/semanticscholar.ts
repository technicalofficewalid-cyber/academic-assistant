import { apiUrl, envKey, fetchJson } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, DocType, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * Semantic Scholar Graph API: https://api.semanticscholar.org/api-docs/graph
 * A key is optional but strongly recommended: the shared pool answers 429 often.
 */

interface S2Paper {
  paperId: string;
  title: string | null;
  abstract: string | null;
  year: number | null;
  venue: string | null;
  url: string | null;
  citationCount: number | null;
  isOpenAccess: boolean | null;
  openAccessPdf: { url?: string | null } | null;
  externalIds: { DOI?: string | null } | null;
  authors: Array<{ name?: string | null }> | null;
  publicationTypes: string[] | null;
  journal: { name?: string | null; volume?: string | null; pages?: string | null } | null;
  fieldsOfStudy: string[] | null;
}

interface S2Response {
  total: number;
  data: S2Paper[];
}

const FIELDS = [
  'title',
  'abstract',
  'year',
  'venue',
  'url',
  'citationCount',
  'isOpenAccess',
  'openAccessPdf',
  'externalIds',
  'authors',
  'publicationTypes',
  'journal',
  'fieldsOfStudy',
].join(',');

function mapType(types: string[] | null, venue: string | null): DocType {
  const list = (types ?? []).map((type) => type.toLowerCase());
  if (list.includes('journalarticle')) return 'article';
  if (list.includes('review')) return 'review';
  if (list.includes('conference')) return 'conference';
  if (list.includes('book')) return 'book';
  if (list.includes('booksection')) return 'book-chapter';
  if (list.includes('thesis')) return 'thesis';
  if (list.includes('preprint')) return 'preprint';
  if (venue && /arxiv/i.test(venue)) return 'preprint';
  return 'other';
}

export function createSemanticScholarConnector(config: SourceConfig): Connector {
  const key = envKey(config.keyEnv);

  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      const url = apiUrl(config.id, config.baseUrl, '/graph/v1/paper/search', {
        params: { query: context.query, limit: Math.min(context.limit, 50), fields: FIELDS },
      });
      const data = await fetchJson<S2Response>(url, {
        signal: context.signal,
        headers: key ? { 'x-api-key': key } : {},
      });

      return (data.data ?? []).flatMap((paper, index) => {
        const title = stripMarkup(paper.title);
        if (!title) return [];
        const doi = normalizeDoi(paper.externalIds?.DOI);
        const authors = (paper.authors ?? [])
          .map((author) => parseAuthorName(author.name ?? ''))
          .filter((author) => author.name.length > 0);

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: paper.year,
            abstract: stripMarkup(paper.abstract),
            venue: paper.journal?.name ?? paper.venue ?? null,
            publisher: null,
            doi,
            url: paper.url ?? (doi ? `https://doi.org/${doi}` : null),
            fullTextUrl: paper.openAccessPdf?.url ?? null,
            language: null,
            docType: mapType(paper.publicationTypes, paper.venue),
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: paper.citationCount,
            isOpenAccess: paper.isOpenAccess,
            rank: index,
            signals: {
              subjects: paper.fieldsOfStudy?.slice(0, 6) ?? undefined,
              volume: paper.journal?.volume ?? null,
              pages: paper.journal?.pages ?? null,
            },
          },
        ];
      });
    },
  };
}
