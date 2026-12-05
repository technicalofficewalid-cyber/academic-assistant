import { apiUrl, envKey, fetchJson, SourceError, usingProxy } from '../lib/http';
import { hashId, normalizeDoi, parseAuthorName, stripMarkup } from '../lib/text';
import type { Connector, DocType, SearchContext, SourceConfig, UnifiedResult } from './types';

/**
 * Consensus search API: https://docs.consensus.app/api-reference/search
 *
 * A key is required on every plan, and the free plan allows 30 calls a month
 * with at most 20 papers per request. Without a key the API answers 401, so the
 * source is declared `requiresKey` and shows as missing its key rather than
 * pretending to have searched. The key belongs in the proxy in production, so
 * it never ships inside the browser bundle.
 */

interface ConsensusPaper {
  paper_id: string;
  title: string;
  abstract: string | null;
  authors: string[] | null;
  doi: string | null;
  journal_name: string | null;
  pages: string | null;
  volume: string | null;
  publish_year: number | null;
  url: string | null;
  citation_count: number | null;
  study_type: string | null;
  publisher_name: string | null;
  is_preprint: boolean | null;
  full_text_available: boolean | null;
}

interface ConsensusResponse {
  results: ConsensusPaper[];
  page: number;
  is_end: boolean;
}

function mapType(paper: ConsensusPaper): DocType {
  const study = (paper.study_type ?? '').toLowerCase();
  if (study.includes('meta-analysis') || study.includes('systematic review')) return 'review';
  if (study.includes('literature review') || study.includes('review')) return 'review';
  if (study.includes('conference')) return 'conference';
  if (paper.is_preprint === true) return 'preprint';
  if (paper.journal_name) return 'article';
  return 'other';
}

export function createConsensusConnector(config: SourceConfig): Connector {
  const key = envKey(config.keyEnv);

  return {
    id: config.id,
    async search(context: SearchContext): Promise<UnifiedResult[]> {
      // The API answers 401 without a key. Behind a proxy the key is injected
      // there, so only a direct call needs one in the build.
      if (!key && !usingProxy()) throw new SourceError('config', 'consensus:missing-key');

      const url = apiUrl(config.id, config.baseUrl, '/v1/search', {
        params: {
          query: context.query,
          // The plan caps this; the server echoes what it accepted.
          page_size: Math.min(context.limit, 20),
        },
      });

      const data = await fetchJson<ConsensusResponse>(url, {
        signal: context.signal,
        headers: key ? { 'x-api-key': key } : {},
      });

      return (data.results ?? []).flatMap((paper, index) => {
        const title = stripMarkup(paper.title);
        if (!title) return [];
        const doi = normalizeDoi(paper.doi);
        const authors = (paper.authors ?? [])
          .map((author) => parseAuthorName(author))
          .filter((author) => author.name.length > 0);

        return [
          {
            id: doi ? `doi:${doi}` : `title:${hashId(title)}`,
            title,
            authors,
            year: paper.publish_year ?? null,
            abstract: stripMarkup(paper.abstract),
            venue: paper.journal_name ?? null,
            publisher: paper.publisher_name ?? null,
            doi,
            url: doi ? `https://doi.org/${doi}` : paper.url,
            // Complete text sits behind a second endpoint and a paid plan.
            fullTextUrl: null,
            language: null,
            docType: mapType(paper),
            sourceId: config.id,
            sourceName: config.name.en,
            connectorKind: 'api',
            citationCount: paper.citation_count ?? null,
            isOpenAccess: paper.full_text_available ?? null,
            rank: index,
            signals: {
              // A preprint is evidence of no peer review. A published paper is
              // not evidence of review, so that stays unknown rather than true.
              peerReviewed: paper.is_preprint === true ? false : null,
              volume: paper.volume ?? null,
              pages: paper.pages ?? null,
            },
          },
        ];
      });
    },
  };
}
