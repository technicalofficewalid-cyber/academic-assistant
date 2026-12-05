import type { DocType } from '../connectors/types';
import type { MessageKey } from '../i18n';
import { emptyFilters, type Filters } from '../search/engine';
import { useApp } from '../state/app';

const DOC_TYPES: DocType[] = ['article', 'review', 'conference', 'thesis', 'book', 'book-chapter', 'preprint', 'report'];
const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية' },
  { code: 'fr', label: 'Français' },
];

export function FiltersPanel({ filters, onChange }: { filters: Filters; onChange: (filters: Filters) => void }) {
  const { t } = useApp();

  const toggleType = (type: DocType) => {
    const next = filters.docTypes.includes(type)
      ? filters.docTypes.filter((entry) => entry !== type)
      : [...filters.docTypes, type];
    onChange({ ...filters, docTypes: next });
  };

  const toggleLanguage = (code: string) => {
    const next = filters.languages.includes(code)
      ? filters.languages.filter((entry) => entry !== code)
      : [...filters.languages, code];
    onChange({ ...filters, languages: next });
  };

  return (
    <div className="surface space-y-4 p-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="year-from">
            {t('results.filters.yearFrom')}
          </label>
          <input
            id="year-from"
            type="number"
            inputMode="numeric"
            min={1900}
            max={2100}
            value={filters.yearFrom ?? ''}
            onChange={(event) =>
              onChange({ ...filters, yearFrom: event.target.value ? Number(event.target.value) : null })
            }
            className="field"
            placeholder="1990"
          />
        </div>
        <div>
          <label className="label" htmlFor="year-to">
            {t('results.filters.yearTo')}
          </label>
          <input
            id="year-to"
            type="number"
            inputMode="numeric"
            min={1900}
            max={2100}
            value={filters.yearTo ?? ''}
            onChange={(event) =>
              onChange({ ...filters, yearTo: event.target.value ? Number(event.target.value) : null })
            }
            className="field"
            placeholder={String(new Date().getFullYear())}
          />
        </div>
      </div>

      <fieldset>
        <legend className="label">{t('results.filters.type')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {DOC_TYPES.map((type) => {
            const active = filters.docTypes.includes(type);
            return (
              <button
                key={type}
                type="button"
                onClick={() => toggleType(type)}
                aria-pressed={active}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                {t(`docType.${type}` as MessageKey)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">{t('results.filters.language')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {LANGUAGES.map((language) => {
            const active = filters.languages.includes(language.code);
            return (
              <button
                key={language.code}
                type="button"
                onClick={() => toggleLanguage(language.code)}
                aria-pressed={active}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                {language.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={filters.openAccessOnly}
          onChange={(event) => onChange({ ...filters, openAccessOnly: event.target.checked })}
          className="size-4 rounded border-slate-300 accent-emerald-600"
        />
        {t('results.filters.openAccess')}
      </label>

      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          checked={Boolean(filters.fullTextOnly)}
          onChange={(event) => onChange({ ...filters, fullTextOnly: event.target.checked })}
          className="size-4 rounded border-slate-300 accent-emerald-600"
        />
        {t('results.filters.fullText')}
      </label>

      <div>
        <label className="label" htmlFor="min-score">
          {t('results.filters.minScore', { value: filters.minScore.toFixed(1) })}
        </label>
        <input
          id="min-score"
          type="range"
          min={0}
          max={10}
          step={0.5}
          value={filters.minScore}
          onChange={(event) => onChange({ ...filters, minScore: Number(event.target.value) })}
          className="w-full accent-emerald-600"
        />
      </div>

      <button type="button" onClick={() => onChange(emptyFilters)} className="btn-quiet">
        {t('results.filters.reset')}
      </button>
    </div>
  );
}
