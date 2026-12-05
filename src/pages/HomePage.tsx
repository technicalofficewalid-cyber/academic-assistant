import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiSources, hasKey, localizeSourceName } from '../connectors/registry';
import { ArrowRightIcon, SearchIcon } from '../components/Icons';
import { formatDate } from '../i18n';
import { deleteRecord, getAllRecords } from '../lib/db';
import { useApp } from '../state/app';

interface HistoryRow {
  id: string;
  query: string;
  at: number;
  count: number;
}

const EXAMPLES = ['التعلم العميق في التشخيص الطبي', 'machine learning education', 'apprentissage profond'];

export function HomePage() {
  const { t, settings, update, locale, studyTopic } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<HistoryRow[]>([]);

  useEffect(() => {
    void getAllRecords<HistoryRow>('history').then((rows) =>
      setHistory(rows.sort((a, b) => b.at - a.at).slice(0, 6))
    );
  }, []);

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (settings.enabledSourceIds.length === 0) return;
    navigate(`/results?q=${encodeURIComponent(trimmed)}`);
  };

  const toggleSource = (id: string) => {
    const enabled = settings.enabledSourceIds.includes(id)
      ? settings.enabledSourceIds.filter((entry) => entry !== id)
      : [...settings.enabledSourceIds, id];
    update({ enabledSourceIds: enabled });
  };

  const clearHistory = async () => {
    await Promise.all(history.map((row) => deleteRecord('history', row.id)));
    setHistory([]);
  };

  const sources = apiSources();

  return (
    <div className="space-y-8">
      <section className="pt-2 text-center sm:pt-6">
        <h1 className="mx-auto max-w-2xl text-2xl font-extrabold leading-snug text-slate-900 sm:text-3xl dark:text-white">
          {t('home.headline')}
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">{t('home.subhead')}</p>

        <form
          className="mx-auto mt-6 flex max-w-2xl items-stretch gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit(query);
          }}
        >
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute inset-y-0 start-3 my-auto size-5 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('home.searchPlaceholder')}
              aria-label={t('home.search')}
              className="field h-12 ps-10 text-base"
              autoFocus
            />
          </div>
          <button type="submit" className="btn-primary h-12 px-5" disabled={settings.enabledSourceIds.length === 0}>
            {t('home.search')}
          </button>
        </form>

        <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
          {t('home.examples')}{' '}
          {EXAMPLES.map((example, index) => (
            <span key={example}>
              {index > 0 && ' · '}
              <button type="button" className="underline underline-offset-2 hover:text-brand-600" onClick={() => submit(example)}>
                {example}
              </button>
            </span>
          ))}
        </p>
      </section>

      <section className="surface p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('home.sourcesTitle')}</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('home.sourcesHint')}</p>
          </div>
          <span className="chip">
            {settings.enabledSourceIds.length} / {sources.length}
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {sources.map((source) => {
            const enabled = settings.enabledSourceIds.includes(source.id);
            return (
              <label
                key={source.id}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                  enabled
                    ? 'border-brand-500/60 bg-brand-50/60 text-slate-900 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-white'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
                }`}
              >
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => toggleSource(source.id)}
                  className="size-4 rounded accent-emerald-600"
                />
                <span className="flex-1 font-medium">{localizeSourceName(source, locale)}</span>
                {source.requiresKey && !hasKey(source) && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400">
                    {source.keyRequired ? t('settings.keyRequired') : t('settings.keyMissing')}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </section>

      <section className="surface flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('home.studyTopic')}</h2>
          <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
            {studyTopic ? t('home.studyTopicSet', { title: settings.studyTopicTitle || studyTopic }) : t('home.studyTopicCta')}
          </p>
        </div>
        <Link to="/settings" className="btn-ghost shrink-0">
          {t('nav.settings')}
          <ArrowRightIcon className="size-4 rtl:rotate-180" />
        </Link>
      </section>

      {history.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('home.recent')}</h2>
            <button type="button" onClick={() => void clearHistory()} className="btn-quiet">
              {t('home.clearRecent')}
            </button>
          </div>
          <ul className="space-y-1.5">
            {history.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/results?q=${encodeURIComponent(row.query)}`)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2 text-start text-sm text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5"
                >
                  <span className="truncate">{row.query}</span>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {formatDate(locale, row.at)} · {row.count}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
