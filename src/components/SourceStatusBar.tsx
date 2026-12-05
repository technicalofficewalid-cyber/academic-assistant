import { localizeSourceName, getSource } from '../connectors/registry';
import type { MessageKey } from '../i18n';
import type { SourceState } from '../search/engine';
import { useApp } from '../state/app';
import { AlertIcon, CheckIcon, SpinnerIcon } from './Icons';

const STATUS_STYLE: Record<SourceState['status'], string> = {
  idle: 'border-slate-200 text-slate-500 dark:border-white/10 dark:text-slate-400',
  running: 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300',
  success: 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
  empty: 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-300',
  error: 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300',
  timeout: 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
};

/**
 * One chip per source, updated as the fan-out settles. A failing source stays
 * visible with its reason instead of disappearing or breaking the list.
 */
export function SourceStatusBar({ states, onRetry }: { states: SourceState[]; onRetry?: (id: string) => void }) {
  const { t, locale } = useApp();

  return (
    <ul className="flex flex-wrap gap-2">
      {states.map((state) => {
        const source = getSource(state.id);
        const name = source ? localizeSourceName(source, locale) : state.id;
        const failed = state.status === 'error' || state.status === 'timeout';
        const label =
          state.status === 'success'
            ? t('sourceStatus.success', { count: state.count })
            : state.status === 'empty'
              ? t('sourceStatus.empty')
              : state.status === 'running'
                ? t('sourceStatus.running')
                : state.status === 'idle'
                  ? t('sourceStatus.idle')
                  : failed
                    ? t((state.errorKey ?? 'sourceStatus.error') as MessageKey)
                    : t('sourceStatus.empty');

        return (
          <li key={state.id} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${STATUS_STYLE[state.status]}`}>
            {state.status === 'running' ? (
              <SpinnerIcon className="size-3" />
            ) : failed ? (
              <AlertIcon className="size-3" />
            ) : (
              <CheckIcon className="size-3" />
            )}
            <span className="font-semibold">{name}</span>
            <span className="opacity-80">{label}</span>
            {failed && onRetry && (
              <button type="button" onClick={() => onRetry(state.id)} className="ms-1 underline underline-offset-2 hover:no-underline">
                {t('results.retry')}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
