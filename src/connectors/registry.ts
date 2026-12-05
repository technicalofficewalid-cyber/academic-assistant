import registryData from './registry.json';
import { createArxivConnector } from './arxiv';
import { createConsensusConnector } from './consensus';
import { createCoreConnector } from './core';
import { createCrossrefConnector } from './crossref';
import { createDataCiteConnector } from './datacite';
import { createDoajConnector } from './doaj';
import { buildDeeplinkUrl } from './deeplink';
import { usingProxy } from '../lib/http';
import { createEuropePmcConnector } from './europepmc';
import { createHalConnector } from './hal';
import { createOpenAlexConnector } from './openalex';
import { createSemanticScholarConnector } from './semanticscholar';
import type { Connector, Locale, SourceConfig } from './types';

/**
 * registry.json declares the sources. This file maps each `connector` key to the
 * parser that understands that API. Adding another instance of a known API (a
 * second HAL-compatible endpoint, a mirror, a deeplink site) is a JSON-only
 * change; a brand-new response format needs one parser, registered here.
 */
const FACTORIES: Record<string, (config: SourceConfig) => Connector> = {
  openalex: createOpenAlexConnector,
  crossref: createCrossrefConnector,
  semanticscholar: createSemanticScholarConnector,
  arxiv: createArxivConnector,
  datacite: createDataCiteConnector,
  doaj: createDoajConnector,
  europepmc: createEuropePmcConnector,
  core: createCoreConnector,
  consensus: createConsensusConnector,
  hal: createHalConnector,
};

export const allSources: SourceConfig[] = (registryData.sources as SourceConfig[]).filter(Boolean);

export function getSource(id: string): SourceConfig | undefined {
  return allSources.find((source) => source.id === id);
}

export function localizeSourceName(source: SourceConfig, locale: Locale): string {
  return source.name[locale] ?? source.name.en ?? source.id;
}

/** Connectors that answer with records (everything except deeplinks). */
export function apiSources(): SourceConfig[] {
  return allSources.filter((source) => source.kind !== 'deeplink' && source.connector in FACTORIES);
}

export function deeplinkSources(): SourceConfig[] {
  return allSources.filter((source) => source.kind === 'deeplink' && Boolean(source.urlTemplate));
}

export function createConnectors(ids: string[]): Connector[] {
  return ids
    .map((id) => getSource(id))
    .filter((source): source is SourceConfig => Boolean(source) && source!.kind !== 'deeplink')
    .filter((source) => source.connector in FACTORIES)
    .map((source) => FACTORIES[source.connector](source));
}

export function deeplinksFor(query: string, locale: Locale): Array<{ id: string; name: string; url: string }> {
  return deeplinkSources().flatMap((source) => {
    const url = buildDeeplinkUrl(source, query);
    return url ? [{ id: source.id, name: localizeSourceName(source, locale), url }] : [];
  });
}

/**
 * Whether an authenticated request can be made for this source. Never exposes
 * the key. Behind a proxy the key lives in the proxy, so a source that can work
 * without one must not be reported as missing it. A source whose key is
 * mandatory is different: claiming a key there would contradict its "needs a
 * key" label and the search that fails, so only a real key counts.
 */
export function hasKey(source: SourceConfig): boolean {
  if (!source.keyEnv) return false;
  const bag: Record<string, string | undefined> = {
    VITE_OPENALEX_API_KEY: import.meta.env.VITE_OPENALEX_API_KEY,
    VITE_SEMANTIC_SCHOLAR_API_KEY: import.meta.env.VITE_SEMANTIC_SCHOLAR_API_KEY,
    VITE_CORE_API_KEY: import.meta.env.VITE_CORE_API_KEY,
    VITE_CONSENSUS_API_KEY: import.meta.env.VITE_CONSENSUS_API_KEY,
  };
  if (bag[source.keyEnv]?.trim()) return true;
  return usingProxy() && !source.keyRequired;
}
