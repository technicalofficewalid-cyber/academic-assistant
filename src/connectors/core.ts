import { apiUrl, envKey, fetchJson } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, DocType, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * CORE v3: https://api.core.ac.uk/docs/v3
 * Aggregates open institutional repositories, so it is the best source of legal
 * full texts. Keyless requests are throttled hard; a key (Authorization: Bearer)
 * is read from the environment when present.
 */

interface CoreWork {
  id: number | string;
  title?: string | null;
  abstract?: string | null;
  yearPublished?: number | null;
  doi?: string | null;
  downloadUrl?: string | null;
  publisher?: string | null;
  documentType?: string | null;
  language?: { code?: string | null } | string | null;
  citationCount?: number | null;
  authors?: Array<{ name?: string | null }> | null;
  links?: Array<{ type?: string | null; url?: string | null }> | null;
  sourceFulltextUrls?: string[] | null;
  fieldOfStudy?: string | null;
  journals?: Array<{ title?: string | null }> | null;
}

interface CoreResponse {
  totalHits: number;
  results: CoreWork[];
}

function mapType(value: string | null | undefined): DocType {
  const type = (value ?? '').toLowerCase();
  if (type.includes('thesis') || type.includes('dissertation')) return 'thesis';
  if (type.includes('conference')) return 'conference';
  if (type.includes('book')) return 'book';
  if (type.includes('review')) return 'review';
  if (type.includes('article') || type.includes('research')) return 'article';
  return 'other';
}

export function createCoreConnector(config: SourceConfig): Connector {
  const key = envKey(config.keyEnv);

  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      const url = apiUrl(config.id, config.baseUrl, '/v3/search/works/', {
        params: { q: context.query, limit: Math.min(context.limit, 50) },
      });
      const data = await fetchJson<CoreResponse>(url, {
        signal: context.signal,
        headers: key ? { Authorization: `Bearer ${key}` } : {},
      });

      return (data.results ?? []).flatMap((work, index) => {
        const title = stripMarkup(work.title ?? null);
        if (!title) return [];
        const doi = normalizeDoi(work.doi);
        const authors = (work.authors ?? [])
          .map((author) => parseAuthorName(author.name ?? ''))
          .filter((author) => author.name.length > 0);
        const landing = (work.links ?? []).find((link) => link.type === 'display')?.url ?? null;
        const fullText =
          work.downloadUrl || work.sourceFulltextUrls?.[0] || (work.links ?? []).find((link) => link.type === 'download')?.url || null;
        const language = typeof work.language === 'string' ? work.language : work.language?.code ?? null;

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: work.yearPublished ?? null,
            abstract: stripMarkup(work.abstract),
            venue: work.journals?.[0]?.title ?? null,
            publisher: work.publisher ?? null,
            doi,
            url: landing ?? fullText,
            fullTextUrl: fullText,
            language,
            docType: mapType(work.documentType),
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: typeof work.citationCount === 'number' ? work.citationCount : null,
            isOpenAccess: Boolean(fullText),
            rank: index,
            signals: {
              subjects: work.fieldOfStudy ? [work.fieldOfStudy] : undefined,
            },
          },
        ];
      });
    },
  };
}
