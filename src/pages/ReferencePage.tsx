import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getSource, localizeSourceName } from '../connectors/registry';
import { ExportDialog } from '../components/ExportDialog';
import { ArrowLeftIcon, BookmarkIcon, CheckIcon, ExternalIcon, LinkIcon } from '../components/Icons';
import { ScoreBreakdown } from '../components/ScoreBreakdown';
import { ScoreBadge } from '../components/ScoreRing';
import type { MessageKey } from '../i18n';
import { languageName } from '../i18n';
import { useApp } from '../state/app';
import { useLibrary } from '../state/library';
import { useSearch } from '../state/search';

export function ReferencePage() {
  const { id } = useParams();
  const { getById } = useSearch();
  const { t, locale } = useApp();
  const { isSaved, save } = useLibrary();
  const [exportOpen, setExportOpen] = useState(false);
  const reference = id ? getById(decodeURIComponent(id)) : undefined;

  if (!reference) {
    return (
      <div className="surface p-6 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">{t('detail.notFound')}</p>
        <Link to="/" className="btn-primary mt-4 inline-flex">
          {t('nav.search')}
        </Link>
      </div>
    );
  }

  const saved = isSaved(reference.id);
  const separator = locale === 'ar' ? '، ' : ', ';

  const rows: Array<{ label: string; value: React.ReactNode }> = [
    {
      label: t('detail.authors'),
      value: reference.authors.length ? reference.authors.map((author) => author.name).join(separator) : '—',
    },
    { label: t('detail.venue'), value: reference.venue ?? '—' },
    { label: t('detail.publisher'), value: reference.publisher ?? '—' },
    { label: t('detail.year'), value: reference.year ?? '—' },
    { label: t('detail.type'), value: t(`docType.${reference.docType}` as MessageKey) },
    { label: t('detail.language'), value: languageName(locale, reference.language) ?? '—' },
    { label: t('detail.citations'), value: typeof reference.citationCount === 'number' ? reference.citationCount : '—' },
    {
      label: t('detail.doi'),
      value: reference.doi ? (
        <a href={`https://doi.org/${reference.doi}`} target="_blank" rel="noopener noreferrer" className="link ltr-inline">
          {reference.doi}
        </a>
      ) : (
        '—'
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/results" className="btn-quiet">
          <ArrowLeftIcon className="size-4 rtl:rotate-180" />
          {t('detail.back')}
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void save({ id: reference.id, reference, score: reference.score })}
            disabled={saved}
            className="btn-ghost px-3 py-1.5 text-xs"
          >
            {saved ? <CheckIcon className="size-4" /> : <BookmarkIcon className="size-4" />}
            {saved ? t('detail.saved') : t('detail.save')}
          </button>
          <button type="button" onClick={() => setExportOpen(true)} className="btn-ghost px-3 py-1.5 text-xs">
            {t('detail.cite')}
          </button>
        </div>
      </div>

      <article className="surface p-5">
        <div className="flex flex-wrap items-center gap-2">
          <ScoreBadge score={reference.score} />
          {reference.isOpenAccess === true && (
            <span className="chip py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">{t('detail.openAccess')}</span>
          )}
          {reference.signals.isRetracted && (
            <span className="chip py-0.5 text-[10px] text-rose-700 dark:text-rose-300">{t('detail.retracted')}</span>
          )}
        </div>

        <h1 className="mt-2 text-xl font-bold leading-8 text-slate-900 dark:text-white">{reference.title}</h1>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {reference.url && (
            <a href={reference.url} target="_blank" rel="noopener noreferrer" className="btn-ghost px-3 py-1.5 text-xs">
              <ExternalIcon className="size-4" />
              {t('detail.openLanding')}
            </a>
          )}
          {reference.fullTextUrl && (
            <a href={reference.fullTextUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost px-3 py-1.5 text-xs">
              <LinkIcon className="size-4" />
              {t('detail.openFullText')}
            </a>
          )}
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map((row) => (
            <div key={row.label}>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">{row.label}</dt>
              <dd className="text-sm text-slate-800 dark:text-slate-200">{row.value}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-6">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('detail.abstract')}</h2>
          <p className="mt-1 text-sm leading-7 text-slate-700 dark:text-slate-300">
            {reference.abstract ?? t('detail.noAbstract')}
          </p>
        </section>

        <section className="mt-6">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('detail.sources')}</h2>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {reference.sources.map((source) => {
              const config = getSource(source.id);
              const label = config ? localizeSourceName(config, locale) : source.name;
              return source.url ? (
                <a key={source.id} href={source.url} target="_blank" rel="noopener noreferrer" className="chip hover:border-brand-400">
                  {label}
                  <ExternalIcon className="size-3" />
                </a>
              ) : (
                <span key={source.id} className="chip">
                  {label}
                </span>
              );
            })}
          </div>
        </section>
      </article>

      <section className="surface p-5">
        <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">{t('score.why')}</h2>
        <ScoreBreakdown score={reference.score} />
      </section>

      <ExportDialog open={exportOpen} references={[reference]} onClose={() => setExportOpen(false)} />
    </div>
  );
}
