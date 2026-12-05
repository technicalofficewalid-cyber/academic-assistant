import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { putRecord } from '../lib/db';
import type { Locale } from '../connectors/types';
import {
  emptyFilters,
  runSearch,
  type Filters,
  type ScoredReference,
  type SearchOutcome,
  type SortMode,
  type SourceState,
} from '../search/engine';

interface SearchRequest {
  query: string;
  sourceIds: string[];
  limit: number;
  locale: Locale;
  studyTopic?: string | null;
  filters?: Filters;
  sort?: SortMode;
  bypassCache?: boolean;
}

interface SearchValue {
  outcome: SearchOutcome | null;
  states: SourceState[];
  status: 'idle' | 'running' | 'done' | 'error';
  errorKey: string | null;
  request: SearchRequest | null;
  run: (request: SearchRequest) => Promise<void>;
  getById: (id: string) => ScoredReference | undefined;
  reset: () => void;
}

const SearchContext = createContext<SearchValue | null>(null);
const SESSION_KEY = 'academic-assistant.last-search.v1';

function readSession(): { outcome: SearchOutcome | null; request: SearchRequest | null } {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return { outcome: null, request: null };
    return JSON.parse(raw) as { outcome: SearchOutcome | null; request: SearchRequest | null };
  } catch {
    return { outcome: null, request: null };
  }
}

export function SearchProvider({ children }: { children: ReactNode }) {
  const initial = useRef(readSession());
  const [outcome, setOutcome] = useState<SearchOutcome | null>(initial.current.outcome);
  const [request, setRequest] = useState<SearchRequest | null>(initial.current.request);
  const [states, setStates] = useState<SourceState[]>(initial.current.outcome?.states ?? []);
  const [status, setStatus] = useState<SearchValue['status']>(initial.current.outcome ? 'done' : 'idle');
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const run = useCallback(async (next: SearchRequest) => {
    setStatus('running');
    setErrorKey(null);
    setRequest(next);
    setStates(next.sourceIds.map((id) => ({ id, status: 'running', count: 0 })));
    try {
      const result = await runSearch(
        {
          query: next.query,
          sourceIds: next.sourceIds,
          limit: next.limit,
          locale: next.locale,
          studyTopic: next.studyTopic,
          filters: next.filters ?? emptyFilters,
          sort: next.sort ?? 'score',
          bypassCache: next.bypassCache,
        },
        (state) => setStates((current) => current.map((item) => (item.id === state.id ? state : item)))
      );
      setOutcome(result);
      setStates(result.states);
      setStatus('done');
      void putRecord('history', {
        id: next.query.trim().toLowerCase(),
        query: next.query.trim(),
        at: Date.now(),
        count: result.references.length,
      });
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify({ outcome: result, request: next }));
      } catch {
        /* a very large result set may not fit; the page still works in memory */
      }
    } catch (error) {
      setStatus('error');
      setErrorKey(error instanceof Error ? error.message : 'sourceError.unknown');
    }
  }, []);

  const reset = useCallback(() => {
    setOutcome(null);
    setRequest(null);
    setStates([]);
    setStatus('idle');
    sessionStorage.removeItem(SESSION_KEY);
  }, []);

  const value = useMemo<SearchValue>(
    () => ({
      outcome,
      states,
      status,
      errorKey,
      request,
      run,
      getById: (id: string) => outcome?.references.find((reference) => reference.id === id),
      reset,
    }),
    [outcome, states, status, errorKey, request, run, reset]
  );

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch(): SearchValue {
  const value = useContext(SearchContext);
  if (!value) throw new Error('useSearch must be used inside SearchProvider');
  return value;
}
