import { CONTACT_EMAIL } from './http';
import type { MergedReference } from '../connectors/types';

/**
 * Unpaywall resolver: https://unpaywall.org/products/api
 * Turns a DOI into a legal free copy (publisher OA, repository or preprint).
 * Keyless: it only asks for a contact email on each request. CORS is open, so
 * the browser calls it directly. It never invents a link: a DOI with no known
 * free copy stays without one.
 */

const BASE = 'https://api.unpaywall.org/v2';
const MAX_LOOKUPS = 40;
const CONCURRENCY = 8;
const DEADLINE_MS = 7000;

interface UnpaywallLocation {
  url?: string | null;
  url_for_pdf?: string | null;
}

interface UnpaywallRecord {
  is_oa?: boolean;
  best_oa_location?: UnpaywallLocation | null;
}

async function lookup(doi: string, email: string, signal: AbortSignal): Promise<string | null> {
  const response = await fetch(`${BASE}/${encodeURIComponent(doi).replace(/%2F/gi, '/')}?email=${encodeURIComponent(email)}`, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) return null;
  const record = (await response.json()) as UnpaywallRecord;
  if (!record.is_oa) return null;
  return record.best_oa_location?.url_for_pdf ?? record.best_oa_location?.url ?? null;
}

/**
 * Fills fullTextUrl (and marks open access) for references that have a DOI and
 * no free link yet. Best effort inside a hard deadline: whatever has not
 * answered by then is simply left as it was.
 */
export async function resolveFullText(references: MergedReference[]): Promise<number> {
  const email = CONTACT_EMAIL;
  if (!email) return 0;

  const pending = references.filter((reference) => reference.doi && !reference.fullTextUrl).slice(0, MAX_LOOKUPS);
  if (pending.length === 0) return 0;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEADLINE_MS);
  let resolved = 0;
  let cursor = 0;

  const worker = async () => {
    while (cursor < pending.length && !controller.signal.aborted) {
      const reference = pending[cursor++];
      try {
        const url = await lookup(reference.doi as string, email, controller.signal);
        if (url) {
          reference.fullTextUrl = url;
          reference.isOpenAccess = true;
          resolved += 1;
        }
      } catch {
        /* one lookup failing must not affect the others */
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pending.length) }, worker));
  } finally {
    clearTimeout(timer);
  }
  return resolved;
}
