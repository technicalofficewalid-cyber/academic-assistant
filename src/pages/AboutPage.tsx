import { allSources, hasKey, localizeSourceName } from '../connectors/registry';
import { ExternalIcon } from '../components/Icons';
import { COMPONENT_WEIGHTS } from '../lib/scoring';
import type { MessageKey } from '../i18n';
import { useApp } from '../state/app';
import { APP_VERSION } from '../version';

const COMPONENTS: Array<{ id: keyof typeof COMPONENT_WEIGHTS; key: MessageKey }> = [
  { id: 'publisher', key: 'score.component.publisher' },
  { id: 'peerReview', key: 'score.component.peerReview' },
  { id: 'citations', key: 'score.component.citations' },
  { id: 'relevance', key: 'score.component.relevance' },
  { id: 'completeness', key: 'score.component.completeness' },
];

export function AboutPage() {
  const { t, locale } = useApp();

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900 dark:text-white">{t('about.title')}</h1>

      <section className="surface p-5">
        <p className="text-sm leading-7 text-slate-700 dark:text-slate-300">{t('about.what')}</p>
      </section>

      <section className="surface p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('about.scoring')}</h2>
        <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-slate-300">{t('about.scoringBody')}</p>
        <ul className="mt-3 space-y-1.5">
          {COMPONENTS.map((component) => (
            <li key={component.id} className="flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-700 dark:text-slate-200">{t(component.key)}</span>
              <span className="font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                {Math.round(COMPONENT_WEIGHTS[component.id] * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="surface p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('about.sources')}</h2>
        <ul className="mt-3 space-y-3">
          {allSources.map((source) => (
            <li key={source.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-white/5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {localizeSourceName(source, locale)}
                </span>
                <span className="chip py-0 text-[10px]">{source.kind}</span>
                {source.requiresKey && (
                  <span className={`text-[10px] ${hasKey(source) ? 'text-emerald-600' : 'text-amber-600 dark:text-amber-400'}`}>
                    {hasKey(source)
                      ? t('settings.keyPresent')
                      : source.keyRequired
                        ? t('settings.keyRequired')
                        : t('settings.keyMissing')}
                  </span>
                )}
                {source.homepage && (
                  <a href={source.homepage} target="_blank" rel="noopener noreferrer" className="btn-quiet ms-auto text-[11px]">
                    {t('about.homepage')}
                    <ExternalIcon className="size-3" />
                  </a>
                )}
                {source.docs && (
                  <a href={source.docs} target="_blank" rel="noopener noreferrer" className="btn-quiet text-[11px]">
                    {t('about.docs')}
                    <ExternalIcon className="size-3" />
                  </a>
                )}
              </div>
              <p className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{source.note?.[locale] ?? source.note?.en}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="surface p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('about.privacy')}</h2>
        <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-slate-300">{t('about.privacyBody')}</p>
      </section>

      <section className="surface p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('about.limits')}</h2>
        <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-slate-300">{t('about.limitsBody')}</p>
        <p className="mt-2 text-[10px] text-slate-400">{t('about.version', { version: APP_VERSION })}</p>
      </section>
    </div>
  );
}
