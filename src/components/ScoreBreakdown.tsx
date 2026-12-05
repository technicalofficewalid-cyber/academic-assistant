import type { MessageKey } from '../i18n';
import type { ScoreResult } from '../lib/scoring';
import { useApp } from '../state/app';
import { ScoreRing } from './ScoreRing';

const BAR_COLOR: Record<ScoreResult['band'], string> = {
  high: 'bg-emerald-500',
  medium: 'bg-amber-500',
  low: 'bg-rose-500',
};

/** "Why this score?": the five components, their weight, and the evidence behind each. */
export function ScoreBreakdown({ score }: { score: ScoreResult }) {
  const { t } = useApp();

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <ScoreRing score={score} size={78} withLabel />
        {score.partial && (
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
            {t('score.partial')}
          </span>
        )}
      </div>

      <ul className="space-y-4">
        {score.components.map((component) => (
          <li key={component.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t(`score.component.${component.id}` as MessageKey)}
              </span>
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {component.score === null
                  ? t('score.missing')
                  : t('score.componentScore', { score: component.score.toFixed(1) })}
                {component.score !== null && (
                  <> · {t('score.weight', { weight: Math.round(component.effectiveWeight * 100) })}</>
                )}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
              <div
                className={`h-full rounded-full ${BAR_COLOR[score.band]}`}
                style={{ width: `${Math.min(100, Math.max(0, (component.score ?? 0) * 10))}%` }}
              />
            </div>
            <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
              {t(`score.evidence.${component.evidence.key}` as MessageKey, component.evidence.params)}
            </p>
          </li>
        ))}
      </ul>

      {score.partial && <p className="text-xs text-amber-700 dark:text-amber-400">{t('score.partialHint')}</p>}
      <p className="border-t border-slate-200 pt-3 text-[11px] leading-5 text-slate-400 dark:border-white/10 dark:text-slate-500">
        {t('score.note')}
      </p>
    </div>
  );
}
