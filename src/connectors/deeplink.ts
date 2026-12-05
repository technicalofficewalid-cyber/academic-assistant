import type { SourceConfig } from './types';

/**
 * Deeplink sources have no API and no scraping. The app only builds the search
 * URL for them and opens it in a new tab, so nothing is ever attributed to them
 * and no score is invented on their behalf.
 */
export function buildDeeplinkUrl(config: SourceConfig, query: string): string | null {
  if (!config.urlTemplate) return null;
  return config.urlTemplate.replace('{query}', encodeURIComponent(query));
}
