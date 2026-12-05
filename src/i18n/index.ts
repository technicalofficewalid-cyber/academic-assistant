import type { Locale } from '../connectors/types';
import { ar, type MessageKey } from './ar';
import { en } from './en';
import { fr } from './fr';

export type { MessageKey };

const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = { ar, en, fr };

export const LOCALES: Array<{ id: Locale; label: string; native: string; dir: 'rtl' | 'ltr' }> = [
  { id: 'ar', label: 'Arabic', native: 'العربية', dir: 'rtl' },
  { id: 'en', label: 'English', native: 'English', dir: 'ltr' },
  { id: 'fr', label: 'French', native: 'Français', dir: 'ltr' },
];

export function dirFor(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function isLocale(value: string | null | undefined): value is Locale {
  return value === 'ar' || value === 'en' || value === 'fr';
}

/** Looks a message up and fills {placeholders}. Falls back to Arabic, then the key. */
export function translate(
  locale: Locale,
  key: MessageKey,
  params?: Record<string, string | number>
): string {
  const template = DICTIONARIES[locale]?.[key] ?? DICTIONARIES.ar[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    params[name] !== undefined ? String(params[name]) : match
  );
}

const INTL_LOCALE: Record<Locale, string> = {
  ar: 'ar-EG-u-nu-latn',
  en: 'en-GB',
  fr: 'fr-FR',
};

export function formatNumber(locale: Locale, value: number): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale]).format(value);
}

export function formatDate(locale: Locale, value: string | number | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}

/** Display name of a language code, in the reader's own language. */
export function languageName(locale: Locale, code: string | null): string | null {
  if (!code) return null;
  try {
    const display = new Intl.DisplayNames([INTL_LOCALE[locale]], { type: 'language' });
    return display.of(code) ?? code;
  } catch {
    return code;
  }
}
