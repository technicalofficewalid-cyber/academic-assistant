import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Footer } from '../components/Footer';
import { BookIcon } from '../components/Icons';
import { LOCALES } from '../i18n';
import type { Locale } from '../connectors/types';
import { useApp } from '../state/app';

export function LoginPage() {
  const { t, settings, update } = useApp();
  const { status, signIn } = useAuth();
  const [pending, setPending] = useState(false);

  if (status === 'signed-in') return <Navigate to="/" replace />;

  const handleSignIn = async () => {
    setPending(true);
    try {
      await signIn();
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <div className="mx-auto flex w-full max-w-5xl justify-end gap-2 px-4 py-3">
        <select
          value={settings.locale}
          onChange={(event) => update({ locale: event.target.value as Locale })}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          aria-label={t('settings.language')}
        >
          {LOCALES.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.native}
            </option>
          ))}
        </select>
      </div>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-10">
        <div className="surface p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-brand-500/15 text-brand-600 dark:text-brand-400">
              <BookIcon className="size-6" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t('app.name')}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('app.tagline')}</p>
            </div>
          </div>

          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('auth.title')}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{t('auth.subtitle')}</p>

          <button type="button" onClick={() => void handleSignIn()} disabled={pending} className="btn-primary mt-6 w-full">
            {pending ? t('auth.googlePending') : t('auth.google')}
          </button>

          <button type="button" onClick={() => void handleSignIn()} className="btn-ghost mt-2 w-full">
            {t('auth.guest')}
          </button>

          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-5 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="font-semibold">{t('auth.demoTitle')}</p>
            <p className="mt-0.5">{t('auth.demoBody')}</p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
