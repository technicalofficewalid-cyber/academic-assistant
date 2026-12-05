import { apiUrl, fetchJson } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * DOAJ API v3: https://doaj.org/api/v3/docs
 * The query is a path segment, so it must be encoded. Every journal in DOAJ is
 * peer reviewed, which is why the peer-review component treats a DOAJ hit as
 * strong evidence rather than a guess.
 */

interface DoajArticle {
  id: string;
  bibjson?: {
    title?: string;
    year?: string | number;
    month?: string | null;
    abstract?: string;
    author?: Array<{ name?: string }>;
    journal?: {
      title?: string;
      publisher?: string;
      language?: string[];
      country?: string;
      issns?: string[];
      volume?: string;
      number?: string;
      start_page?: string;
      end_page?: string;
    };
    identifier?: Array<{ type?: string; id?: string }>;
    link?: Array<{ url?: string; type?: string }>;
    keywords?: string[];
  };
}

interface DoajResponse {
  total: number;
  results: DoajArticle[];
}

export function createDoajConnector(config: SourceConfig): Connector {
  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      const url = apiUrl(
        config.id,
        config.baseUrl,
        `/api/search/articles/${encodeURIComponent(context.query)}`,
        { params: { pageSize: Math.min(context.limit, 50) } }
      );
      const data = await fetchJson<DoajResponse>(url, { signal: context.signal });

      return (data.results ?? []).flatMap((article, index) => {
        const bib = article.bibjson;
        const title = stripMarkup(bib?.title ?? null);
        if (!title || !bib) return [];
        const doi = normalizeDoi(bib.identifier?.find((identifier) => identifier.type === 'doi')?.id);
        const authors = (bib.author ?? [])
          .map((author) => parseAuthorName(author.name ?? ''))
          .filter((author) => author.name.length > 0);
        const fulltext = bib.link?.find((link) => link.type === 'fulltext')?.url ?? bib.link?.[0]?.url ?? null;
        const year = Number(bib.year);

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: Number.isFinite(year) && year > 1000 ? year : null,
            abstract: stripMarkup(bib.abstract),
            venue: bib.journal?.title ?? null,
            publisher: bib.journal?.publisher ?? null,
            doi,
            url: doi ? `https://doi.org/${doi}` : fulltext,
            fullTextUrl: fulltext,
            language: bib.journal?.language?.[0]?.toLowerCase() ?? null,
            docType: 'article',
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: null,
            isOpenAccess: true,
            rank: index,
            signals: {
              issn: bib.journal?.issns?.[0] ?? null,
              doajListed: true,
              peerReviewed: true,
              subjects: bib.keywords?.slice(0, 6) ?? undefined,
              volume: bib.journal?.volume ?? null,
              issue: bib.journal?.number ?? null,
              pages:
                bib.journal?.start_page && bib.journal?.end_page
                  ? `${bib.journal.start_page}-${bib.journal.end_page}`
                  : bib.journal?.start_page ?? null,
            },
          },
        ];
      });
    },
  };
}
