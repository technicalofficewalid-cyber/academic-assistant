import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExportDialog } from '../components/ExportDialog';
import { ScoreBadge } from '../components/ScoreRing';
import { formatDate } from '../i18n';
import { useApp } from '../state/app';
import { useLibrary } from '../state/library';

export function LibraryPage() {
  const { t, locale } = useApp();
  const { items, loading, remove } = useLibrary();
  const [exportOpen, setExportOpen] = useState(false);
  const separator = locale === 'ar' ? '، ' : ', ';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">{t('library.title')}</h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('library.count', { count: items.length })}</p>
        </div>
        <button
          type="button"
          onClick={() => setExportOpen(true)}
          className="btn-ghost px-3 py-1.5 text-xs"
          disabled={items.length === 0}
        >
          {t('library.exportAll')}
        </button>
      </div>

      {!loading && items.length === 0 && <div className="surface p-8 text-center text-sm text-slate-500 dark:text-slate-400">{t('library.empty')}</div>}

      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="surface flex items-start gap-3 p-4">
            <div className="min-w-0 flex-1">
              <Link
                to={`/reference/${encodeURIComponent(item.id)}`}
                className="line-clamp-2 text-sm font-bold text-slate-900 hover:text-brand-700 dark:text-white dark:hover:text-brand-300"
              >
                {item.reference.title}
              </Link>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                {item.reference.authors.map((author) => author.name).join(separator)}
                {item.reference.year ? ` · ${item.reference.year}` : ''}
                {item.reference.venue ? ` · ${item.reference.venue}` : ''}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <ScoreBadge score={item.score} />
                <span className="text-[10px] text-slate-400">{t('library.savedAt', { date: formatDate(locale, item.savedAt) })}</span>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <button type="button" onClick={() => void remove(item.id)} className="btn-quiet text-rose-600 dark:text-rose-400">
                {t('library.remove')}
              </button>
            </div>
          </li>
        ))}
      </ul>

      <ExportDialog open={exportOpen} references={items.map((item) => item.reference)} onClose={() => setExportOpen(false)} />
    </div>
  );
}
