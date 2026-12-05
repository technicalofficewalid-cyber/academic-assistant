import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiSources } from '../connectors/registry';
import type { Locale } from '../connectors/types';
import { dirFor, isLocale, translate, type MessageKey } from '../i18n';
import type { SortMode } from '../search/engine';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppSettings {
  locale: Locale;
  theme: ThemeMode;
  studyTopicTitle: string;
  studyTopicAbstract: string;
  enabledSourceIds: string[];
  sort: SortMode;
}

const STORAGE_KEY = 'academic-assistant.settings.v1';

function defaultSettings(): AppSettings {
  return {
    locale: 'ar',
    theme: 'system',
    studyTopicTitle: '',
    studyTopicAbstract: '',
    enabledSourceIds: apiSources().filter((source) => source.enabled).map((source) => source.id),
    sort: 'score',
  };
}

function loadSettings(): AppSettings {
  const base = defaultSettings();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      locale: isLocale(parsed.locale) ? parsed.locale : base.locale,
      theme: parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : base.theme,
      studyTopicTitle: typeof parsed.studyTopicTitle === 'string' ? parsed.studyTopicTitle : base.studyTopicTitle,
      studyTopicAbstract:
        typeof parsed.studyTopicAbstract === 'string' ? parsed.studyTopicAbstract : base.studyTopicAbstract,
      enabledSourceIds: Array.isArray(parsed.enabledSourceIds)
        ? parsed.enabledSourceIds.filter((id): id is string => typeof id === 'string')
        : base.enabledSourceIds,
      sort: parsed.sort === 'relevance' || parsed.sort === 'year' || parsed.sort === 'score' ? parsed.sort : base.sort,
    };
  } catch {
    return base;
  }
}

interface AppValue {
  settings: AppSettings;
  locale: Locale;
  dir: 'rtl' | 'ltr';
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  update: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  studyTopic: string;
}

const AppContext = createContext<AppValue | null>(null);

function prefersDark(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* storage full or blocked: settings stay in memory for this session */
    }
  }, [settings]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.locale;
    root.dir = dirFor(settings.locale);
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && prefersDark());
      root.classList.toggle('dark', dark);
      root.style.colorScheme = dark ? 'dark' : 'light';
    };
    apply();
    if (settings.theme !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.locale, settings.theme]);

  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  const resetSettings = useCallback(() => setSettings(defaultSettings()), []);

  const value = useMemo<AppValue>(() => {
    const t = (key: MessageKey, params?: Record<string, string | number>) => translate(settings.locale, key, params);
    return {
      settings,
      locale: settings.locale,
      dir: dirFor(settings.locale),
      t,
      update,
      resetSettings,
      studyTopic: [settings.studyTopicTitle, settings.studyTopicAbstract].filter(Boolean).join('. '),
    };
  }, [settings, update, resetSettings]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}
