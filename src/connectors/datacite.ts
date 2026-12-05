import { apiUrl, fetchJson } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, DocType, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * DataCite REST API: https://support.datacite.org/docs/api
 * Keyless, CORS-enabled. It registers DOIs for Zenodo and for many university
 * repositories and non-Crossref journals, including a good share of Arabic
 * material. Peer review is not reported, so it is left unknown rather than guessed.
 */

interface DataCiteItem {
  attributes: {
    doi?: string;
    titles?: Array<{ title?: string }>;
    creators?: Array<{ name?: string; familyName?: string; givenName?: string }>;
    publisher?: string | { name?: string } | null;
    container?: { title?: string };
    publicationYear?: number | null;
    language?: string | null;
    descriptions?: Array<{ description?: string; descriptionType?: string }>;
    types?: { resourceTypeGeneral?: string };
    subjects?: Array<{ subject?: string }>;
    url?: string | null;
    rightsList?: Array<{ rightsIdentifier?: string; rightsUri?: string }>;
  };
}

interface DataCiteResponse {
  data: DataCiteItem[];
}

function mapType(general: string | undefined): DocType {
  switch (general) {
    case 'JournalArticle':
      return 'article';
    case 'Preprint':
      return 'preprint';
    case 'Dissertation':
      return 'thesis';
    case 'ConferencePaper':
    case 'ConferenceProceeding':
      return 'conference';
    case 'BookChapter':
      return 'book-chapter';
    case 'Book':
      return 'book';
    default:
      return 'other';
  }
}

export function createDataCiteConnector(config: SourceConfig): Connector {
  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      const url = apiUrl(config.id, config.baseUrl, '/dois', {
        params: {
          query: context.query,
          'page[size]': Math.min(context.limit, 50),
          'resource-type-id': 'text',
          ...(config.queryParams ?? {}),
        },
      });
      const data = await fetchJson<DataCiteResponse>(url, { signal: context.signal });

      return (data.data ?? []).flatMap((item, index) => {
        const attrs = item.attributes;
        const title = stripMarkup(attrs.titles?.[0]?.title ?? null);
        if (!title) return [];
        const doi = normalizeDoi(attrs.doi);
        const authors = (attrs.creators ?? [])
          .map((creator) => parseAuthorName(creator.name ?? [creator.givenName, creator.familyName].filter(Boolean).join(' ')))
          .filter((author) => author.name.length > 0);
        const abstract = attrs.descriptions?.find((entry) => entry.descriptionType === 'Abstract')?.description ?? null;
        const publisher = typeof attrs.publisher === 'string' ? attrs.publisher : attrs.publisher?.name ?? null;
        const open = (attrs.rightsList ?? []).some((rights) => /cc-|creativecommons|open/i.test(`${rights.rightsIdentifier ?? ''} ${rights.rightsUri ?? ''}`));

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: attrs.publicationYear && attrs.publicationYear > 1000 ? attrs.publicationYear : null,
            abstract: stripMarkup(abstract),
            venue: attrs.container?.title ?? publisher,
            publisher,
            doi,
            url: doi ? `https://doi.org/${doi}` : attrs.url ?? null,
            fullTextUrl: null,
            language: attrs.language ? attrs.language.slice(0, 2).toLowerCase() : null,
            docType: mapType(attrs.types?.resourceTypeGeneral),
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: null,
            isOpenAccess: open ? true : null,
            rank: index,
            signals: {
              peerReviewed: null,
              subjects: attrs.subjects?.map((entry) => entry.subject ?? '').filter(Boolean).slice(0, 6),
            },
          },
        ];
      });
    },
  };
}
