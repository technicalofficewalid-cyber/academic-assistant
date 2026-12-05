import { useEffect, useState } from 'react';
import { useApp } from '../state/app';
import { DownloadIcon } from './Icons';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Offers the browser's install prompt when the app is installable, and hides itself otherwise. */
export function InstallPwaButton({ compact = false }: { compact?: boolean }) {
  const { t } = useApp();
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed || !promptEvent) return null;

  const install = async () => {
    await promptEvent.prompt();
    await promptEvent.userChoice;
    setPromptEvent(null);
  };

  if (compact) {
    return (
      <button type="button" onClick={() => void install()} className="btn-quiet rounded-lg p-2" title={t('common.install')} aria-label={t('common.install')}>
        <DownloadIcon className="size-4" />
      </button>
    );
  }

  return (
    <button type="button" onClick={() => void install()} className="btn-ghost">
      <DownloadIcon className="size-4" />
      {t('common.install')}
    </button>
  );
}
