/**
 * The contract every source connector implements, and the one shape the rest of
 * the app works with. Nothing downstream knows which API a result came from.
 */

export type Locale = 'ar' | 'en' | 'fr';

/** How a connector reaches its source. */
export type ConnectorKind = 'api' | 'oai' | 'deeplink';

/** Normalised document types. Each connector maps its own vocabulary onto these. */
export type DocType =
  | 'article'
  | 'review'
  | 'conference'
  | 'thesis'
  | 'book'
  | 'book-chapter'
  | 'preprint'
  | 'report'
  | 'other';

export interface Author {
  /** Family name, when the source separates it. */
  family: string | null;
  /** Given names, when the source separates them. */
  given: string | null;
  /** The name exactly as the source printed it. Always set. */
  name: string;
}

/**
 * Facts the scoring engine can use as evidence. Every field is optional: a
 * missing signal makes a component "partial", never a guess.
 */
export interface ResultSignals {
  issn?: string | null;
  /** Journal is listed in the DOAJ (peer-reviewed open access directory). */
  doajListed?: boolean;
  /** OpenAlex marks the venue as a core (curated) source. */
  coreListed?: boolean;
  /** Indexing lists reported by the source, e.g. OpenAlex `listed_in`. */
  listedIn?: string[];
  isRetracted?: boolean;
  /** Citation percentile within the same year and field, 0..1, when reported. */
  citationPercentile?: number | null;
  peerReviewed?: boolean | null;
  subjects?: string[];
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
}

/** One record, normalised. This is what a single connector returns. */
export interface UnifiedResult {
  /** Stable local id, derived from the DOI or the title. */
  id: string;
  title: string;
  authors: Author[];
  year: number | null;
  abstract: string | null;
  /** Journal, conference or repository name. */
  venue: string | null;
  publisher: string | null;
  /** Bare DOI, e.g. 10.1000/xyz123. */
  doi: string | null;
  /** Landing page. */
  url: string | null;
  /** Legal full-text link (PDF or HTML) when the source reports one. */
  fullTextUrl: string | null;
  /** ISO 639-1 when the source reports it. */
  language: string | null;
  docType: DocType;
  sourceId: string;
  sourceName: string;
  connectorKind: ConnectorKind;
  citationCount: number | null;
  isOpenAccess: boolean | null;
  /** Position in that source's own ranking, 0-based. Used for relevance sorting. */
  rank: number;
  signals: ResultSignals;
}

/** A reference after merging: one record plus every source that reported it. */
export interface MergedReference extends UnifiedResult {
  sources: Array<{ id: string; name: string; kind: ConnectorKind; url: string | null }>;
  /** 0..1 lexical relevance to the query, computed locally. */
  lexicalRelevance: number;
}

export interface SearchContext {
  query: string;
  /** Maximum records this connector should ask for. */
  limit: number;
  /** Aborted when the caller gives up on this source. */
  signal: AbortSignal;
  locale: Locale;
}

export interface Connector {
  readonly id: string;
  search(context: SearchContext): Promise<UnifiedResult[]>;
}

/** A registry entry, as declared in registry.json. */
export interface SourceConfig {
  id: string;
  name: { ar: string; en: string; fr: string };
  kind: ConnectorKind;
  /** Parser key. Reusing an existing parser is what makes a JSON-only addition possible. */
  connector: string;
  baseUrl: string;
  /** Fixed query parameters added to every request, e.g. a Crossref filter. */
  queryParams?: Record<string, string>;
  homepage?: string;
  docs?: string;
  /** Languages the source indexes, ISO 639-1. */
  languages: string[];
  enabled: boolean;
  healthy: boolean;
  /** True when the source refuses most traffic without a key. */
  requiresKey: boolean;
  /** No CORS headers (or shared-IP rate limits hurt): route through the proxy in production. */
  needsProxy?: boolean;
  /** A key is mandatory: without it the source cannot answer at all. */
  keyRequired?: boolean;
  /** Build-time env variable that carries the key, if any. */
  keyEnv?: string;
  /** Shown on the About screen. */
  note?: { ar: string; en: string; fr: string };
  /** Deeplink sources: the search URL template, {query} is replaced. */
  urlTemplate?: string;
}
