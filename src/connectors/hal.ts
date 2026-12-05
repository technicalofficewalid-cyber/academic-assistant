import { apiUrl, fetchJson } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, DocType, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * HAL API: https://api.archives-ouvertes.fr/docs
 * Solr-backed, so every field is an array. Best coverage of French-language
 * research, which is why the French sources start here.
 */

interface HalDoc {
  docid?: string;
  title_s?: string[];
  abstract_s?: string[];
  authFullName_s?: string[];
  producedDateY_i?: number;
  doiId_s?: string;
  uri_s?: string;
  journalTitle_s?: string;
  conferenceTitle_s?: string;
  publisher_s?: string;
  docType_s?: string;
  citationNb_i?: number;
  language_s?: string[];
  keyword_s?: string[];
  volume_s?: string;
  issue_s?: string;
  page_s?: string;
  fileMain_s?: string;
}

interface HalResponse {
  response: { numFound: number; docs: HalDoc[] };
}

const FIELDS = [
  'docid',
  'title_s',
  'abstract_s',
  'authFullName_s',
  'producedDateY_i',
  'doiId_s',
  'uri_s',
  'journalTitle_s',
  'conferenceTitle_s',
  'publisher_s',
  'docType_s',
  'citationNb_i',
  'language_s',
  'keyword_s',
  'volume_s',
  'issue_s',
  'page_s',
  'fileMain_s',
].join(',');

function mapType(value: string | undefined): DocType {
  switch (value) {
    case 'ART':
      return 'article';
    case 'COMM':
    case 'POSTER':
      return 'conference';
    case 'THESE':
    case 'HDR':
      return 'thesis';
    case 'OUV':
      return 'book';
    case 'COUV':
      return 'book-chapter';
    case 'REPORT':
      return 'report';
    default:
      return 'other';
  }
}

export function createHalConnector(config: SourceConfig): Connector {
  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      const url = apiUrl(config.id, config.baseUrl, '/search/', {
        params: { q: context.query, fl: FIELDS, rows: Math.min(context.limit, 50), wt: 'json' },
      });
      const data = await fetchJson<HalResponse>(url, { signal: context.signal });

      return (data.response?.docs ?? []).flatMap((doc, index) => {
        const title = stripMarkup(doc.title_s?.[0] ?? null);
        if (!title) return [];
        const doi = normalizeDoi(doc.doiId_s);
        const authors = (doc.authFullName_s ?? [])
          .map((name) => parseAuthorName(name))
          .filter((author) => author.name.length > 0);

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: doc.producedDateY_i ?? null,
            abstract: stripMarkup(doc.abstract_s?.[0] ?? null),
            venue: doc.journalTitle_s ?? doc.conferenceTitle_s ?? null,
            publisher: doc.publisher_s ?? null,
            doi,
            url: doc.uri_s ?? null,
            fullTextUrl: doc.fileMain_s ?? null,
            language: doc.language_s?.[0] ?? null,
            docType: mapType(doc.docType_s),
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: typeof doc.citationNb_i === 'number' ? doc.citationNb_i : null,
            isOpenAccess: Boolean(doc.fileMain_s),
            rank: index,
            signals: {
              subjects: doc.keyword_s?.slice(0, 6),
              volume: doc.volume_s ?? null,
              issue: doc.issue_s ?? null,
              pages: doc.page_s ?? null,
            },
          },
        ];
      });
    },
  };
}
