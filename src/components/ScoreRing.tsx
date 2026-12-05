import { useApp } from '../state/app';
import type { ScoreResult } from '../lib/scoring';

const BAND_COLOR: Record<ScoreResult['band'], string> = {
  high: '#10b981',
  medium: '#f59e0b',
  low: '#f43f5e',
};

const BAND_TEXT: Record<ScoreResult['band'], string> = {
  high: 'text-emerald-600 dark:text-emerald-400',
  medium: 'text-amber-600 dark:text-amber-400',
  low: 'text-rose-600 dark:text-rose-400',
};

/**
 * The score ring. The colour is always paired with a written label, so the
 * meaning survives for anyone who cannot separate the three colours.
 */
export function ScoreRing({ score, size = 64, withLabel = false }: { score: ScoreResult; size?: number; withLabel?: boolean }) {
  const { t } = useApp();
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference * Math.min(1, Math.max(0, score.total / 10));
  const color = BAND_COLOR[score.band];

  return (
    <div className="flex items-center gap-2.5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={stroke} className="text-slate-200 dark:text-white/10" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference - filled}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </svg>
        <span
          className="absolute inset-0 flex items-center justify-center font-bold tabular-nums"
          style={{ fontSize: size * 0.3, color }}
        >
          {score.total.toFixed(1)}
        </span>
      </div>
      {withLabel && (
        <div className="leading-tight">
          <p className={`text-xs font-semibold ${BAND_TEXT[score.band]}`}>{t(`score.band.${score.band}`)}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('score.outOf')}
            {score.partial ? ` · ${t('score.partial')}` : ''}
          </p>
        </div>
      )}
    </div>
  );
}

export function ScoreBadge({ score }: { score: ScoreResult }) {
  const { t } = useApp();
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
      score.band === 'high'
        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
        : score.band === 'medium'
          ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
          : 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
    }`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {t(`score.band.${score.band}`)} · {score.total.toFixed(1)}
    </span>
  );
}
