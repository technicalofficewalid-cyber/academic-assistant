import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { apiSources, hasKey, localizeSourceName } from '../connectors/registry';
import { CheckIcon } from '../components/Icons';
import { LOCALES, type MessageKey } from '../i18n';
import { clearStore } from '../lib/db';
import type { Locale } from '../connectors/types';
import { useApp, type ThemeMode } from '../state/app';
import { useLibrary } from '../state/library';
import { APP_VERSION } from '../version';

const THEMES: ThemeMode[] = ['system', 'light', 'dark'];

export function SettingsPage() {
  const { t, settings, update, locale, resetSettings } = useApp();
  const { clear: clearLibrary } = useLibrary();
  const { deleteAccount, user } = useAuth();
  const [savedFlash, setSavedFlash] = useState(false);
  const [title, setTitle] = useState(settings.studyTopicTitle);
  const [abstract, setAbstract] = useState(settings.studyTopicAbstract);

  const saveTopic = () => {
    update({ studyTopicTitle: title.trim(), studyTopicAbstract: abstract.trim() });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const toggleSource = (id: string) => {
    const enabled = settings.enabledSourceIds.includes(id)
      ? settings.enabledSourceIds.filter((entry) => entry !== id)
      : [...settings.enabledSourceIds, id];
    update({ enabledSourceIds: enabled });
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900 dark:text-white">{t('settings.title')}</h1>

      <section className="surface p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('settings.appearance')}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <span className="label">{t('settings.theme')}</span>
            <div className="flex gap-1.5">
              {THEMES.map((theme) => (
                <button
                  key={theme}
                  type="button"
                  onClick={() => update({ theme })}
                  aria-pressed={settings.theme === theme}
                  className={`flex-1 rounded-xl border px-2 py-1.5 text-xs font-semibold transition ${
                    settings.theme === theme
                      ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10'
                  }`}
                >
                  {t(`settings.theme.${theme}` as MessageKey)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="settings-locale">
              {t('settings.language')}
            </label>
            <select
              id="settings-locale"
              value={settings.locale}
              onChange={(event) => update({ locale: event.target.value as Locale })}
              className="field"
            >
              {LOCALES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.native}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('settings.studyTopic')}</h2>
        <p className="mt-0.5 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{t('settings.studyTopicHint')}</p>
        <div className="mt-3 space-y-3">
          <div>
            <label className="label" htmlFor="study-title">
              {t('settings.studyTopicTitle')}
            </label>
            <input
              id="study-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('settings.studyTopicPlaceholder')}
              className="field"
            />
          </div>
          <div>
            <label className="label" htmlFor="study-abstract">
              {t('settings.studyTopicAbstract')}
            </label>
            <textarea
              id="study-abstract"
              value={abstract}
              onChange={(event) => setAbstract(event.target.value)}
              rows={4}
              className="field resize-y"
            />
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={saveTopic} className="btn-primary">
              {t('common.save')}
            </button>
            {savedFlash && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckIcon className="size-4" />
                {t('settings.saved')}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="surface p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('settings.sources')}</h2>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{t('settings.sourcesHint')}</p>
        <ul className="mt-3 space-y-1.5">
          {apiSources().map((source) => {
            const enabled = settings.enabledSourceIds.includes(source.id);
            return (
              <li key={source.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 dark:border-white/10">
                  <input type="checkbox" checked={enabled} onChange={() => toggleSource(source.id)} className="size-4 rounded accent-emerald-600" />
                  <span className="flex-1 text-sm font-medium text-slate-800 dark:text-slate-100">
                    {localizeSourceName(source, locale)}
                  </span>
                  {source.requiresKey && (
                    <span className={`text-[10px] ${hasKey(source) ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {hasKey(source)
                        ? t('settings.keyPresent')
                        : source.keyRequired
                          ? t('settings.keyRequired')
                          : t('settings.keyMissing')}
                    </span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="surface p-5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('settings.data')}</h2>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{t('settings.storageNote')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (confirm(t('settings.clearLibrary'))) void clearLibrary();
            }}
            className="btn-ghost text-xs"
          >
            {t('settings.clearLibrary')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm(t('settings.clearHistory'))) void clearStore('history');
            }}
            className="btn-ghost text-xs"
          >
            {t('settings.clearHistory')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm(t('settings.clearCache'))) void clearStore('cache');
            }}
            className="btn-ghost text-xs"
          >
            {t('settings.clearCache')}
          </button>
          <button type="button" onClick={() => resetSettings()} className="btn-ghost text-xs">
            {t('results.filters.reset')}
          </button>
        </div>
        {user && (
          <div className="mt-4 border-t border-slate-200 pt-3 dark:border-white/10">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t('auth.signedInAs', { name: user.name })}</p>
            <button
              type="button"
              onClick={() => {
                if (confirm(t('auth.deleteConfirm'))) void deleteAccount();
              }}
              className="btn-quiet mt-1 text-rose-600 dark:text-rose-400"
            >
              {t('auth.deleteAccount')}
            </button>
          </div>
        )}
        <p className="mt-4 text-[10px] text-slate-400">{t('about.version', { version: APP_VERSION })}</p>
      </section>
    </div>
  );
}
