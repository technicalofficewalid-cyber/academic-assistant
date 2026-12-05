import { Link } from 'react-router-dom';
import { localizeSourceName, getSource } from '../connectors/registry';
import type { MessageKey } from '../i18n';
import type { ScoredReference } from '../search/engine';
import { useApp } from '../state/app';
import { useLibrary } from '../state/library';
import { BookmarkIcon, CheckIcon, ExternalIcon, LinkIcon } from './Icons';
import { ScoreBadge, ScoreRing } from './ScoreRing';

function authorsLine(names: string[], separator: string): string {
  if (names.length === 0) return '';
  if (names.length <= 3) return names.join(separator);
  return `${names.slice(0, 3).join(separator)}${separator}…`;
}

export function ResultCard({ reference, onExplain }: { reference: ScoredReference; onExplain: (reference: ScoredReference) => void }) {
  const { t, locale } = useApp();
  const { isSaved, save } = useLibrary();
  const saved = isSaved(reference.id);
  const separator = locale === 'ar' ? '، ' : ', ';

  return (
    <article className="surface p-4 sm:p-5">
      <div className="flex items-start gap-3 sm:gap-4">
        <div className="hidden shrink-0 sm:block">
          <ScoreRing score={reference.score} size={62} withLabel />
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5 sm:hidden">
            <ScoreBadge score={reference.score} />
          </div>
          <Link
            to={`/reference/${encodeURIComponent(reference.id)}`}
            className="line-clamp-2 text-[15px] font-bold leading-6 text-slate-900 hover:text-brand-700 dark:text-white dark:hover:text-brand-300"
          >
            {reference.title}
          </Link>

          <p className="mt-1 line-clamp-1 text-xs text-slate-600 dark:text-slate-300">
            {authorsLine(reference.authors.map((author) => author.name), separator) || t('detail.noAbstract')}
          </p>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            {reference.venue && <span className="font-medium">{reference.venue}</span>}
            {reference.year && <span className="tabular-nums">{reference.year}</span>}
            <span>{t(`docType.${reference.docType}` as MessageKey)}</span>
            {typeof reference.citationCount === 'number' && (
              <span>
                {reference.citationCount} {t('detail.citations')}
              </span>
            )}
            {reference.isOpenAccess === true && (
              <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                {t('detail.openAccess')}
              </span>
            )}
            {reference.signals.isRetracted && (
              <span className="rounded-full bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {t('detail.retracted')}
              </span>
            )}
          </div>

          {reference.abstract && (
            <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600 dark:text-slate-400">{reference.abstract}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {reference.sources.map((source) => {
              const config = getSource(source.id);
              return (
                <span key={source.id} className="chip py-0.5 text-[10px]">
                  {config ? localizeSourceName(config, locale) : source.name}
                </span>
              );
            })}
            <span className="flex w-full flex-wrap items-center gap-1 sm:ms-auto sm:w-auto">
              <button type="button" onClick={() => onExplain(reference)} className="btn-quiet">
                {t('score.why')}
              </button>
              {reference.fullTextUrl && (
                <a href={reference.fullTextUrl} target="_blank" rel="noopener noreferrer" className="btn-quiet">
                  <ExternalIcon className="size-3.5" />
                  {t('detail.openFullText')}
                </a>
              )}
              {reference.doi && (
                <a href={`https://doi.org/${reference.doi}`} target="_blank" rel="noopener noreferrer" className="btn-quiet">
                  <LinkIcon className="size-3.5" />
                  DOI
                </a>
              )}
              <button
                type="button"
                onClick={() => void save({ id: reference.id, reference, score: reference.score })}
                disabled={saved}
                className="btn-quiet"
                title={saved ? t('detail.saved') : t('detail.save')}
              >
                {saved ? <CheckIcon className="size-3.5" /> : <BookmarkIcon className="size-3.5" />}
                {saved ? t('detail.saved') : t('detail.save')}
              </button>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
