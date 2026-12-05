import registry from '../connectors/registry.json';
/**
 * One HTTP path for every connector: builds the right URL (direct, dev proxy or
 * the phase-2 Cloudflare Worker proxy), applies a timeout, and retries only what
 * is worth retrying.
 */

export type SourceErrorKind = 'timeout' | 'rate-limited' | 'http' | 'network' | 'parse' | 'config';

export class SourceError extends Error {
  readonly kind: SourceErrorKind;
  readonly status: number | null;

  constructor(kind: SourceErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = 'SourceError';
    this.kind = kind;
    this.status = status;
  }
}

const PROXY_BASE = (import.meta.env.VITE_PROXY_BASE ?? '').replace(/\/+$/, '');
export const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL?.trim() || null;

export type QueryValue = string | number | boolean | null | undefined;

export interface UrlOptions {
  params?: Record<string, QueryValue>;
}

/**
 * Resolves a source path to a fetchable URL.
 *  - VITE_PROXY_BASE set  -> that proxy (production, phase 2 Cloud Functions).
 *  - dev server           -> /proxy/<id>, rewritten by vite.config.ts.
 *  - otherwise            -> the source host directly (works for the APIs that
 *                            send CORS headers; the others report a clear
 *                            "needs proxy" error instead of hanging).
 */
export function apiUrl(sourceId: string, baseUrl: string, path: string, options: UrlOptions = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(options.params ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    query.set(key, String(value));
  }
  const suffix = query.toString() ? `?${query.toString()}` : '';
  // Only sources that need it go through the proxy: its shared Cloudflare IPs
  // would exhaust keyless quotas (OpenAlex) that a browser gets to itself.
  const proxied = (registry.sources as Array<{ id: string; needsProxy?: boolean }>).some(
    (source) => source.id === sourceId && source.needsProxy
  );
  if (PROXY_BASE && proxied) return `${PROXY_BASE}/${sourceId}${path}${suffix}`;
  if (import.meta.env.DEV) return `/proxy/${sourceId}${path}${suffix}`;
  return `${baseUrl.replace(/\/+$/, '')}${path}${suffix}`;
}

export function usingProxy(): boolean {
  return Boolean(PROXY_BASE) || import.meta.env.DEV;
}

interface RequestOptions {
  signal: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
  /** Retries for 429/5xx/network failures. Defaults to 2. */
  retries?: number;
}

const DEFAULT_TIMEOUT = 15_000;

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new SourceError('timeout', 'aborted'));
      },
      { once: true }
    );
  });
}

async function request(url: string, options: RequestOptions): Promise<Response> {
  const { signal, timeoutMs = DEFAULT_TIMEOUT, headers = {}, retries = 2 } = options;
  let attempt = 0;
  let lastError: SourceError | null = null;

  while (attempt <= retries) {
    if (signal.aborted) throw new SourceError('timeout', 'aborted');
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    signal.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json, application/atom+xml, text/xml;q=0.9, */*;q=0.8', ...headers },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (response.ok) return response;
      if (response.status === 429) {
        lastError = new SourceError('rate-limited', 'rate limited', 429);
      } else if (response.status >= 500) {
        lastError = new SourceError('http', `upstream ${response.status}`, response.status);
      } else {
        // 4xx (other than 429) will not improve on retry.
        throw new SourceError('http', `request failed with ${response.status}`, response.status);
      }
    } catch (error) {
      if (error instanceof SourceError) {
        if (error.kind !== 'rate-limited' && error.kind !== 'http') throw error;
        lastError = error;
      } else if (signal.aborted) {
        throw new SourceError('timeout', 'aborted');
      } else if (controller.signal.aborted) {
        throw new SourceError('timeout', 'timed out');
      } else {
        lastError = new SourceError('network', error instanceof Error ? error.message : 'network error');
      }
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
    }
    attempt += 1;
    if (attempt > retries) break;
    const backoff = 500 * 2 ** (attempt - 1) + Math.floor(Math.random() * 250);
    await sleep(backoff, signal);
  }
  throw lastError ?? new SourceError('network', 'request failed');
}

export async function fetchJson<T>(url: string, options: RequestOptions): Promise<T> {
  const response = await request(url, options);
  try {
    return (await response.json()) as T;
  } catch {
    throw new SourceError('parse', 'invalid JSON response');
  }
}

export async function fetchText(url: string, options: RequestOptions): Promise<string> {
  const response = await request(url, options);
  return response.text();
}

/** Reads an API key from the build-time environment, never from the URL or storage. */
export function envKey(name: string | undefined): string | null {
  if (!name) return null;
  const bag: Record<string, string | undefined> = {
    VITE_OPENALEX_API_KEY: import.meta.env.VITE_OPENALEX_API_KEY,
    VITE_SEMANTIC_SCHOLAR_API_KEY: import.meta.env.VITE_SEMANTIC_SCHOLAR_API_KEY,
    VITE_CORE_API_KEY: import.meta.env.VITE_CORE_API_KEY,
    VITE_CONSENSUS_API_KEY: import.meta.env.VITE_CONSENSUS_API_KEY,
  };
  return bag[name]?.trim() || null;
}
