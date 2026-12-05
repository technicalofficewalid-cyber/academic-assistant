import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { LOCALES, type MessageKey } from '../i18n';
import { useApp } from '../state/app';
import type { Locale } from '../connectors/types';
import { Footer } from './Footer';
import { InstallPwaButton } from './InstallPwa';
import { BookmarkIcon, InfoIcon, MoonIcon, MonitorIcon, SearchIcon, SettingsIcon, SignOutIcon, SunIcon } from './Icons';

const NAV: Array<{ to: string; key: MessageKey; icon: typeof SearchIcon }> = [
  { to: '/', key: 'nav.search', icon: SearchIcon },
  { to: '/library', key: 'nav.library', icon: BookmarkIcon },
  { to: '/settings', key: 'nav.settings', icon: SettingsIcon },
  { to: '/about', key: 'nav.about', icon: InfoIcon },
];

const THEME_ORDER = ['system', 'light', 'dark'] as const;

function ThemeToggle() {
  const { settings, update, t } = useApp();
  const next = THEME_ORDER[(THEME_ORDER.indexOf(settings.theme) + 1) % THEME_ORDER.length];
  const label = t(`settings.theme.${settings.theme}` as MessageKey);
  const Icon = settings.theme === 'light' ? SunIcon : settings.theme === 'dark' ? MoonIcon : MonitorIcon;

  return (
    <button
      type="button"
      onClick={() => update({ theme: next })}
      className="btn-quiet rounded-lg p-2"
      title={`${t('settings.theme')}: ${label}`}
      aria-label={`${t('settings.theme')}: ${label}`}
    >
      <Icon className="size-4" />
    </button>
  );
}

export function Layout() {
  const { t, settings, update } = useApp();
  const { user, signOut } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-white/10 dark:bg-ink-950/85">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-2 px-4 py-2.5">
          <NavLink to="/" className="flex items-center gap-2">
            <img src="./favicon.svg" alt="" className="size-8" width={32} height={32} />
            <span className="text-sm font-bold text-slate-900 dark:text-white">{t('app.name')}</span>
          </NavLink>

          <nav className="ms-auto hidden items-center gap-1 sm:flex">
            {NAV.map(({ to, key }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
                  }`
                }
              >
                {t(key)}
              </NavLink>
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-1 sm:ms-2">
            <select
              value={settings.locale}
              onChange={(event) => update({ locale: event.target.value as Locale })}
              className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
              aria-label={t('settings.language')}
            >
              {LOCALES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.native}
                </option>
              ))}
            </select>
            <ThemeToggle />
            <InstallPwaButton compact />
            {user && (
              <button type="button" onClick={() => void signOut()} className="btn-quiet rounded-lg p-2" title={t('auth.signOut')} aria-label={t('auth.signOut')}>
                <SignOutIcon className="size-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 sm:pb-8">
        <Outlet />
      </main>

      <Footer />

      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur sm:hidden dark:border-white/10 dark:bg-ink-950/95">
        <ul className="mx-auto flex max-w-md items-stretch justify-between px-2">
          {NAV.map(({ to, key, icon: Icon }) => (
            <li key={to} className="flex-1">
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 px-2 py-2 text-[10px] font-semibold transition ${
                    isActive ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'
                  }`
                }
              >
                <Icon className="size-5" />
                {t(key)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
