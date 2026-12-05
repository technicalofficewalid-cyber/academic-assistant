import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExportDialog } from '../components/ExportDialog';
import { FiltersPanel } from '../components/FiltersPanel';
import { AlertIcon, ExternalIcon, FilterIcon, SearchIcon } from '../components/Icons';
import { Modal } from '../components/Modal';
import { ResultCard } from '../components/ResultCard';
import { ScoreBreakdown } from '../components/ScoreBreakdown';
import { SkeletonList } from '../components/Skeleton';
import { SourceStatusBar } from '../components/SourceStatusBar';
import type { MessageKey } from '../i18n';
import { emptyFilters, matchesFilters, sortReferences, type Filters, type ScoredReference } from '../search/engine';
import { useApp } from '../state/app';
import { useSearch } from '../state/search';

export function ResultsPage() {
  const [params, setParams] = useSearchParams();
  const query = (params.get('q') ?? '').trim();
  const { outcome, states, status, errorKey, run, request } = useSearch();
  const { t, settings, update, locale, studyTopic } = useApp();

  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [explain, setExplain] = useState<ScoredReference | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [refine, setRefine] = useState(query);
  const lastRun = useRef<string>(request?.query === query ? `${query}|${request.sourceIds.join(',')}` : '');

  useEffect(() => {
    setRefine(query);
    if (!query) return;
    const key = `${query}|${settings.enabledSourceIds.join(',')}`;
    if (lastRun.current === key) return;
    lastRun.current = key;
    void run({
      query,
      sourceIds: settings.enabledSourceIds,
      limit: 20,
      locale,
      studyTopic,
      sort: settings.sort,
    });
    // The run is keyed on the query and the chosen sources only; changing a
    // filter or the sort order re-uses the results already in memory.
  }, [query]);

  const visible = useMemo(() => {
    if (!outcome) return [];
    return sortReferences(
      outcome.references.filter((reference) => matchesFilters(reference, filters)),
      settings.sort
    );
  }, [outcome, filters, settings.sort]);

  const retry = () => {
    if (!query) return;
    void run({
      query,
      sourceIds: settings.enabledSourceIds,
      limit: 20,
      locale,
      studyTopic,
      sort: settings.sort,
      bypassCache: true,
    });
  };

  if (!query) {
    return (
      <div className="surface p-6 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">{t('results.empty')}</p>
        <Link to="/" className="btn-primary mt-4 inline-flex">
          {t('nav.search')}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form
        className="flex items-stretch gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (refine.trim()) setParams({ q: refine.trim() });
        }}
      >
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-slate-400" />
          <input
            value={refine}
            onChange={(event) => setRefine(event.target.value)}
            className="field h-11 ps-9"
            aria-label={t('home.search')}
          />
        </div>
        <button type="submit" className="btn-primary h-11">
          {t('home.search')}
        </button>
      </form>

      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            {t('results.heading')}{' '}
            <span className="text-slate-500 dark:text-slate-400">{t('results.for', { query })}</span>
          </h1>
          {outcome && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('results.count', { count: outcome.references.length })} ·{' '}
              {t('results.rawCount', { raw: outcome.rawCount })} · {outcome.durationMs} ms
              {outcome.fromCache ? ` · ${t('results.fromCache')}` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="sr-only" htmlFor="sort">
            {t('results.sort')}
          </label>
          <select
            id="sort"
            value={settings.sort}
            onChange={(event) => update({ sort: event.target.value as typeof settings.sort })}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          >
            <option value="score">{t('results.sort.score')}</option>
            <option value="relevance">{t('results.sort.relevance')}</option>
            <option value="year">{t('results.sort.year')}</option>
          </select>
          <button type="button" onClick={() => setShowFilters((value) => !value)} className="btn-ghost px-3 py-1.5 text-xs">
            <FilterIcon className="size-4" />
            {t('results.filters')}
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="btn-ghost px-3 py-1.5 text-xs"
            disabled={visible.length === 0}
          >
            {t('results.export')}
          </button>
        </div>
      </div>

      {states.length > 0 && <SourceStatusBar states={states} onRetry={retry} />}

      {showFilters && <FiltersPanel filters={filters} onChange={setFilters} />}

      {status === 'error' && (
        <div className="surface flex items-start gap-3 border-rose-200 p-4 dark:border-rose-500/30">
          <AlertIcon className="mt-0.5 size-5 text-rose-500" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
              {t((errorKey ?? 'sourceError.unknown') as MessageKey)}
            </p>
            <button type="button" onClick={retry} className="btn-quiet mt-1">
              {t('results.retry')}
            </button>
          </div>
        </div>
      )}

      {status === 'running' && <SkeletonList count={4} />}

      {status === 'done' && visible.length === 0 && (
        <div className="surface p-8 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{t('results.empty')}</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('results.emptyHint')}</p>
        </div>
      )}

      {status === 'done' && visible.length > 0 && (
        <div className="space-y-3">
          {visible.map((reference) => (
            <ResultCard key={reference.id} reference={reference} onExplain={setExplain} />
          ))}
        </div>
      )}

      {outcome && outcome.deeplinks.length > 0 && (
        <section className="surface-muted p-4">
          <h2 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t('results.external')}</h2>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{t('results.externalNote')}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {outcome.deeplinks.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="chip hover:border-brand-400 hover:text-brand-700"
              >
                {link.name}
                <ExternalIcon className="size-3" />
              </a>
            ))}
          </div>
        </section>
      )}

      <Modal open={Boolean(explain)} title={t('score.why')} onClose={() => setExplain(null)}>
        {explain && <ScoreBreakdown score={explain.score} />}
      </Modal>

      <ExportDialog open={exportOpen} references={visible} onClose={() => setExportOpen(false)} />
    </div>
  );
}
