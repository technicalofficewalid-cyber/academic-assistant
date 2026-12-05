import { createConnectors, deeplinksFor } from '../connectors/registry';
import type { DocType, Locale, MergedReference, UnifiedResult } from '../connectors/types';
import { cacheGet, cacheSet } from '../lib/db';
import { mergeResults } from '../lib/dedupe';
import { SourceError } from '../lib/http';
import { annotateRelevance } from '../lib/relevance';
import { scoreReference, type ScoreResult } from '../lib/scoring';
import { resolveFullText } from '../lib/unpaywall';

/**
 * The search engine: fan out to every enabled source, keep failures isolated,
 * merge duplicates, score what came back, then filter and sort.
 *
 * A source that fails is reported as failed and never blocks the rest: the
 * fan-out is Promise.allSettled with a per-source deadline.
 */

export type SourceStatus = 'idle' | 'running' | 'success' | 'empty' | 'error' | 'timeout';

export interface SourceState {
  id: string;
  status: SourceStatus;
  count: number;
  durationMs?: number;
  /** i18n key describing the failure, when there is one. */
  errorKey?: string;
  errorStatus?: number | null;
}

export type SortMode = 'score' | 'relevance' | 'year';

export interface Filters {
  yearFrom: number | null;
  yearTo: number | null;
  docTypes: DocType[];
  languages: string[];
  openAccessOnly: boolean;
  /** Only references that carry a resolved free full-text link. */
  fullTextOnly: boolean;
  minScore: number;
}

export const emptyFilters: Filters = {
  yearFrom: null,
  yearTo: null,
  docTypes: [],
  languages: [],
  openAccessOnly: false,
  fullTextOnly: false,
  minScore: 0,
};

export interface SearchParams {
  query: string;
  sourceIds: string[];
  limit: number;
  locale: Locale;
  studyTopic?: string | null;
  filters?: Filters;
  sort?: SortMode;
  /** Skip the IndexedDB response cache (the "refresh" action). */
  bypassCache?: boolean;
}

export interface ScoredReference extends MergedReference {
  score: ScoreResult;
}

export interface SearchOutcome {
  query: string;
  references: ScoredReference[];
  states: SourceState[];
  deeplinks: Array<{ id: string; name: string; url: string }>;
  rawCount: number;
  mergedCount: number;
  durationMs: number;
  fromCache: boolean;
}

const SOURCE_TIMEOUT_MS = 14_000;

function errorKeyFor(error: unknown): { errorKey: string; errorStatus: number | null } {
  if (error instanceof SourceError) {
    switch (error.kind) {
      case 'rate-limited':
        return { errorKey: 'sourceError.rateLimited', errorStatus: 429 };
      case 'timeout':
        return { errorKey: 'sourceError.timeout', errorStatus: null };
      case 'parse':
        return { errorKey: 'sourceError.parse', errorStatus: null };
      case 'network':
        return { errorKey: 'sourceError.network', errorStatus: null };
      case 'config':
        return { errorKey: 'sourceError.config', errorStatus: null };
      default:
        return { errorKey: 'sourceError.http', errorStatus: error.status };
    }
  }
  return { errorKey: 'sourceError.unknown', errorStatus: null };
}

export function cacheKeyFor(params: SearchParams): string {
  return [
    'search',
    params.query.trim().toLowerCase(),
    [...params.sourceIds].sort().join(','),
    params.limit,
    params.studyTopic ? params.studyTopic.slice(0, 120) : '',
  ].join('|');
}

export async function runSearch(
  params: SearchParams,
  onProgress?: (state: SourceState) => void
): Promise<SearchOutcome> {
  const started = performance.now();
  const key = cacheKeyFor(params);

  if (!params.bypassCache) {
    const cached = await cacheGet<Omit<SearchOutcome, 'fromCache'>>(key);
    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  const connectors = createConnectors(params.sourceIds);
  const states: SourceState[] = connectors.map((connector) => ({ id: connector.id, status: 'running', count: 0 }));
  states.forEach((state) => onProgress?.(state));

  const settled = await Promise.allSettled(
    connectors.map(async (connector, index) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), SOURCE_TIMEOUT_MS);
      const sourceStarted = performance.now();
      try {
        const results: UnifiedResult[] = await connector.search({
          query: params.query,
          limit: params.limit,
          signal: controller.signal,
          locale: params.locale,
        });
        states[index] = {
          id: connector.id,
          status: results.length > 0 ? 'success' : 'empty',
          count: results.length,
          durationMs: Math.round(performance.now() - sourceStarted),
        };
        return results;
      } catch (error) {
        const aborted = controller.signal.aborted;
        states[index] = {
          id: connector.id,
          status: aborted ? 'timeout' : 'error',
          count: 0,
          durationMs: Math.round(performance.now() - sourceStarted),
          ...(aborted ? { errorKey: 'sourceError.timeout', errorStatus: null } : errorKeyFor(error)),
        };
        throw error;
      } finally {
        clearTimeout(timer);
        onProgress?.(states[index]);
      }
    })
  );

  const raw = settled.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
  const merged = mergeResults(raw);
  await resolveFullText(merged);
  annotateRelevance(params.query, params.studyTopic ?? null, merged);

  const currentYear = new Date().getFullYear();
  const scored: ScoredReference[] = merged.map((reference) => ({
    ...reference,
    score: scoreReference({ reference, studyTopic: params.studyTopic, currentYear }),
  }));

  const filters = params.filters ?? emptyFilters;
  const filtered = scored.filter((reference) => matchesFilters(reference, filters));
  const sorted = sortReferences(filtered, params.sort ?? 'score');

  const outcome: SearchOutcome = {
    query: params.query,
    references: sorted,
    states,
    deeplinks: deeplinksFor(params.query, params.locale),
    rawCount: raw.length,
    mergedCount: merged.length,
    durationMs: Math.round(performance.now() - started),
    fromCache: false,
  };

  if (sorted.length > 0) {
    void cacheSet(key, { ...outcome, fromCache: false });
  }

  return outcome;
}

export function matchesFilters(reference: ScoredReference, filters: Filters): boolean {
  if (filters.yearFrom !== null && (reference.year ?? 0) < filters.yearFrom) return false;
  if (filters.yearTo !== null && (reference.year ?? 9999) > filters.yearTo) return false;
  if (filters.docTypes.length > 0 && !filters.docTypes.includes(reference.docType)) return false;
  if (filters.languages.length > 0) {
    const language = (reference.language ?? '').toLowerCase();
    if (!filters.languages.includes(language)) return false;
  }
  if (filters.openAccessOnly && reference.isOpenAccess !== true) return false;
  if (filters.fullTextOnly && !reference.fullTextUrl) return false;
  if (filters.minScore > 0 && reference.score.total < filters.minScore) return false;
  return true;
}

export function sortReferences<T extends ScoredReference>(references: T[], mode: SortMode): T[] {
  const copy = [...references];
  switch (mode) {
    case 'relevance':
      copy.sort((a, b) => b.lexicalRelevance - a.lexicalRelevance || b.score.total - a.score.total);
      break;
    case 'year':
      copy.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || b.score.total - a.score.total);
      break;
    default:
      copy.sort((a, b) => b.score.total - a.score.total || b.lexicalRelevance - a.lexicalRelevance);
  }
  return copy;
}
