import { apiUrl, fetchJson } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, DocType, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * Europe PMC REST: https://europepmc.org/RestfulWebService
 * Covers PubMed (MED), PMC and preprints, so it is the medical counterpart of
 * OpenAlex. No CORS headers on the endpoint: proxied.
 */

interface EpmcRecord {
  id: string;
  source: string;
  pmid?: string;
  pmcid?: string;
  doi?: string;
  title?: string;
  authorString?: string;
  authorList?: { author?: Array<{ fullName?: string; lastName?: string; firstName?: string }> };
  journalInfo?: {
    yearOfPublication?: number;
    volume?: string;
    issue?: string;
    journal?: { title?: string; issn?: string; publisher?: string };
  };
  abstractText?: string;
  citedByCount?: number;
  isOpenAccess?: string;
  inEPMC?: string;
  pubTypeList?: { pubType?: string[] };
  language?: string;
  pageInfo?: string;
}

interface EpmcResponse {
  hitCount: number;
  resultList: { result: EpmcRecord[] };
}

function mapType(record: EpmcRecord): DocType {
  const types = (record.pubTypeList?.pubType ?? []).map((type) => type.toLowerCase());
  if (types.some((type) => type.includes('review'))) return 'review';
  if (types.some((type) => type.includes('preprint'))) return 'preprint';
  if (types.some((type) => type.includes('thesis'))) return 'thesis';
  if (record.source === 'PPR') return 'preprint';
  return 'article';
}

export function createEuropePmcConnector(config: SourceConfig): Connector {
  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      const url = apiUrl(config.id, config.baseUrl, '/europepmc/webservices/rest/search', {
        params: {
          query: context.query,
          format: 'json',
          pageSize: Math.min(context.limit, 50),
          resultType: 'core',
        },
      });
      const data = await fetchJson<EpmcResponse>(url, { signal: context.signal });

      return (data.resultList?.result ?? []).flatMap((record, index) => {
        const title = stripMarkup(record.title ?? null);
        if (!title) return [];
        const doi = normalizeDoi(record.doi);
        const authors = (record.authorList?.author ?? [])
          .map((author) => {
            const printed =
              author.fullName ?? [author.firstName, author.lastName].filter(Boolean).join(' ');
            if (!printed) return { family: null, given: null, name: '' };
            const parsed = parseAuthorName(printed);
            return { family: author.lastName ?? parsed.family, given: author.firstName ?? parsed.given, name: printed };
          })
          .filter((author) => author.name.length > 0);
        if (authors.length === 0 && record.authorString) {
          authors.push(...record.authorString.split(',').map((name) => parseAuthorName(name)).filter((a) => a.name));
        }
        const isOpen = record.isOpenAccess === 'Y';
        const fullTextUrl = record.pmcid
          ? `https://europepmc.org/article/PMC/${record.pmcid.replace(/^PMC/, '')}`
          : null;

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: record.journalInfo?.yearOfPublication ?? null,
            abstract: stripMarkup(record.abstractText),
            venue: record.journalInfo?.journal?.title ?? null,
            publisher: record.journalInfo?.journal?.publisher ?? null,
            doi,
            url: record.pmid
              ? `https://pubmed.ncbi.nlm.nih.gov/${record.pmid}/`
              : doi
                ? `https://doi.org/${doi}`
                : fullTextUrl,
            fullTextUrl,
            language: record.language ?? null,
            docType: mapType(record),
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: typeof record.citedByCount === 'number' ? record.citedByCount : null,
            isOpenAccess: isOpen,
            rank: index,
            signals: {
              issn: record.journalInfo?.journal?.issn ?? null,
              peerReviewed: record.source === 'MED' || record.source === 'PMC' ? true : undefined,
              volume: record.journalInfo?.volume ?? null,
              issue: record.journalInfo?.issue ?? null,
              pages: record.pageInfo ?? null,
            },
          },
        ];
      });
    },
  };
}
