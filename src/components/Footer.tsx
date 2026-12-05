import { useApp } from '../state/app';
import { APP_VERSION } from '../version';

/**
 * The dedication line the project owner asked for: small type, at the bottom of
 * the login screen, the home screen and every page. The name is the link to his
 * Facebook profile and opens in a new tab, without handing the page a referrer.
 */
export function Footer() {
  const { t } = useApp();
  const credit = t('footer.credit');
  const name = t('footer.creditName');
  const index = credit.indexOf(name);
  const before = index >= 0 ? credit.slice(0, index) : credit;
  const after = index >= 0 ? credit.slice(index + name.length) : '';

  return (
    <footer className="no-print mt-12 border-t border-slate-200 py-6 text-center dark:border-white/10">
      <p className="mx-auto max-w-2xl px-4 text-xs leading-6 text-slate-500 dark:text-slate-400">
        {before}
        <a
          href={t('footer.creditUrl')}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
        >
          {name}
        </a>
        {after}
      </p>
      <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
        {t('app.name')} · {t('about.version', { version: APP_VERSION })}
      </p>
    </footer>
  );
}
