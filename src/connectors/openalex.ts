import { apiUrl, CONTACT_EMAIL, envKey, fetchJson } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, DocType, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * OpenAlex: https://docs.openalex.org/api-entities/works/search-works
 * Auth: no key works inside a shared daily budget; a free key
 * (https://openalex.org/settings/api) raises it tenfold and is sent as a bearer
 * token so it never lands in a URL or a log.
 */

interface OpenAlexWork {
  id: string;
  doi: string | null;
  title: string | null;
  display_name: string | null;
  publication_year: number | null;
  type: string | null;
  language: string | null;
  cited_by_count: number | null;
  is_retracted: boolean | null;
  abstract_inverted_index: Record<string, number[]> | null;
  authorships: Array<{ author?: { display_name?: string | null }; raw_author_name?: string | null }>;
  primary_location: {
    landing_page_url?: string | null;
    pdf_url?: string | null;
    source?: {
      display_name?: string | null;
      issn_l?: string | null;
      is_in_doaj?: boolean | null;
      is_core?: boolean | null;
      listed_in?: string[] | null;
      host_organization_name?: string | null;
    } | null;
  } | null;
  best_oa_location?: { pdf_url?: string | null; landing_page_url?: string | null } | null;
  open_access?: { is_oa?: boolean | null; oa_url?: string | null } | null;
  biblio?: { volume?: string | null; issue?: string | null; first_page?: string | null; last_page?: string | null } | null;
  citation_normalized_percentile?: { value?: number | null } | null;
  concepts?: Array<{ display_name?: string | null }> | null;
  topics?: Array<{ display_name?: string | null }> | null;
}

interface OpenAlexResponse {
  meta: { count: number };
  results: OpenAlexWork[];
}

const TYPE_MAP: Record<string, DocType> = {
  article: 'article',
  review: 'review',
  preprint: 'preprint',
  dissertation: 'thesis',
  book: 'book',
  'book-chapter': 'book-chapter',
  report: 'report',
};

function reconstructAbstract(index: Record<string, number[]> | null): string | null {
  if (!index) return null;
  const words: string[] = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of positions) words[position] = word;
  }
  const text = words.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return text ? stripMarkup(text) : null;
}

export function createOpenAlexConnector(config: SourceConfig): Connector {
  const key = envKey(config.keyEnv);

  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      const url = apiUrl(config.id, config.baseUrl, '/works', {
        params: {
          search: context.query,
          'per-page': Math.min(context.limit, 50),
          mailto: CONTACT_EMAIL ?? undefined,
        },
      });
      const data = await fetchJson<OpenAlexResponse>(url, {
        signal: context.signal,
        headers: key ? { Authorization: `Bearer ${key}` } : {},
      });

      return (data.results ?? []).flatMap((work, index) => {
        const title = stripMarkup(work.title ?? work.display_name);
        if (!title) return [];
        const source = work.primary_location?.source ?? null;
        const authors = (work.authorships ?? []).map((authorship) =>
          parseAuthorName(authorship.raw_author_name ?? authorship.author?.display_name ?? '')
        ).filter((author) => author.name.length > 0);
        const doi = normalizeDoi(work.doi);
        const pages =
          work.biblio?.first_page && work.biblio?.last_page
            ? `${work.biblio.first_page}-${work.biblio.last_page}`
            : work.biblio?.first_page ?? null;

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: work.publication_year,
            abstract: reconstructAbstract(work.abstract_inverted_index),
            venue: source?.display_name ?? null,
            publisher: source?.host_organization_name ?? null,
            doi,
            url: work.primary_location?.landing_page_url ?? work.id ?? null,
            fullTextUrl:
              work.best_oa_location?.pdf_url ?? work.open_access?.oa_url ?? work.primary_location?.pdf_url ?? null,
            language: work.language,
            docType: TYPE_MAP[work.type ?? ''] ?? 'other',
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: work.cited_by_count,
            isOpenAccess: work.open_access?.is_oa ?? null,
            rank: index,
            signals: {
              issn: source?.issn_l ?? null,
              doajListed: source?.is_in_doaj ?? undefined,
              coreListed: source?.is_core ?? undefined,
              listedIn: source?.listed_in ?? undefined,
              isRetracted: work.is_retracted ?? undefined,
              citationPercentile: work.citation_normalized_percentile?.value ?? null,
              subjects: [
                ...(work.topics ?? []).map((topic) => topic.display_name ?? '').filter(Boolean),
                ...(work.concepts ?? []).map((concept) => concept.display_name ?? '').filter(Boolean),
              ].slice(0, 6),
              volume: work.biblio?.volume ?? null,
              issue: work.biblio?.issue ?? null,
              pages,
            },
          },
        ];
      });
    },
  };
}
