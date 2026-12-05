import { useMemo, useState } from 'react';
import type { MergedReference } from '../connectors/types';
import { EXPORT_FORMATS, buildBibliography, copyText, downloadBibliography, type ExportFormat } from '../lib/export';
import { useApp } from '../state/app';
import { CheckIcon, CopyIcon, DownloadIcon } from './Icons';
import { Modal } from './Modal';

export function ExportDialog({
  open,
  references,
  onClose,
}: {
  open: boolean;
  references: MergedReference[];
  onClose: () => void;
}) {
  const { t } = useApp();
  const [format, setFormat] = useState<ExportFormat>('bibtex');
  const [copied, setCopied] = useState(false);

  const preview = useMemo(() => buildBibliography(references.slice(0, 3), format), [references, format]);

  return (
    <Modal open={open} title={t('export.title')} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="export-format">
            {t('export.format')}
          </label>
          <select
            id="export-format"
            value={format}
            onChange={(event) => setFormat(event.target.value as ExportFormat)}
            className="field"
          >
            {EXPORT_FORMATS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>

        <pre className="max-h-64 overflow-auto rounded-xl bg-slate-100 p-3 text-[11px] leading-5 text-slate-700 dark:bg-black/30 dark:text-slate-300" dir="ltr">
          {preview}
        </pre>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadBibliography(references, format)}
            className="btn-primary"
            disabled={references.length === 0}
          >
            <DownloadIcon className="size-4" />
            {t('export.download')}
          </button>
          <button
            type="button"
            onClick={async () => {
              const ok = await copyText(buildBibliography(references, format));
              setCopied(ok);
              if (ok) setTimeout(() => setCopied(false), 2000);
            }}
            className="btn-ghost"
            disabled={references.length === 0}
          >
            {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
            {copied ? t('detail.copied') : t('export.copy')}
          </button>
        </div>
        {references.length === 0 && <p className="text-xs text-slate-500">{t('export.empty')}</p>}
      </div>
    </Modal>
  );
}
