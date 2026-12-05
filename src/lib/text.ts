/** Small text helpers shared by the connectors, the deduplicator and the scorer. */

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
};

/** Decodes the entities that show up in Crossref, DOAJ and PubMed payloads. */
export function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => safeCodePoint(parseInt(dec, 10)))
    .replace(/&([a-zA-Z]+);/g, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match);
}

function safeCodePoint(code: number): string {
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return '';
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

/** Removes markup and collapses whitespace. Used on JATS/HTML abstracts. */
export function stripMarkup(input: string | null | undefined): string | null {
  if (!input) return null;
  const withoutTags = input
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, '');
  const text = decodeEntities(withoutTags).replace(/\s+/g, ' ').trim();
  return text.length ? text : null;
}

/** Arabic folding: tashkeel, tatweel, alef/ya/ta-marbuta variants. */
export function foldArabic(input: string): string {
  return input
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
}

/** Diacritics and case folding for Latin scripts. */
export function foldLatin(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'of', 'and', 'or', 'in', 'on', 'for', 'to', 'with', 'by', 'from', 'at', 'as',
  'is', 'are', 'be', 'this', 'that', 'these', 'those', 'we', 'our', 'their', 'its', 'it',
  'في', 'من', 'على', 'إلى', 'الى', 'عن', 'مع', 'هذا', 'هذه', 'ذلك', 'التي', 'الذي', 'أن', 'ان',
  'de', 'la', 'le', 'les', 'des', 'du', 'et', 'en', 'un', 'une', 'pour', 'sur', 'dans', 'par',
]);

/** Lowercase, accent-free, punctuation-free tokens. */
export function tokenize(input: string): string[] {
  return foldLatin(foldArabic(input))
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

/** Title key used for duplicate detection: folded, punctuation-free, sorted-stable. */
export function titleKey(input: string): string {
  return foldLatin(foldArabic(input))
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) if (b.has(item)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}

/**
 * Title similarity in 0..1: token overlap plus a length guard, so "Deep
 * learning" never matches "Deep learning for medical image segmentation" as a
 * duplicate.
 */
export function titleSimilarity(a: string, b: string): number {
  const keyA = titleKey(a);
  const keyB = titleKey(b);
  if (!keyA || !keyB) return 0;
  if (keyA === keyB) return 1;
  const lengthRatio = Math.min(keyA.length, keyB.length) / Math.max(keyA.length, keyB.length);
  if (lengthRatio < 0.55) return 0;
  return jaccard(new Set(tokenize(a)), new Set(tokenize(b))) * lengthRatio;
}

/** Normalises a DOI to its bare form, or null. */
export function normalizeDoi(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .replace(/[.,;]+$/, '');
  if (!/^10\.\d{4,9}\/\S+$/.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

/** Stable, short, dependency-free hash used for local record ids. */
export function hashId(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + code, 0x85ebca6b) >>> 0;
  }
  return (h1.toString(36) + h2.toString(36)).slice(0, 12);
}

/** Splits "Family, Given" or "Given Family" into parts, keeping the printed name. */
export function parseAuthorName(raw: string): { family: string | null; given: string | null; name: string } {
  const name = raw.replace(/\s+/g, ' ').trim();
  if (!name) return { family: null, given: null, name: '' };
  if (name.includes(',')) {
    const [family, ...rest] = name.split(',');
    return { family: family.trim() || null, given: rest.join(',').trim() || null, name };
  }
  const parts = name.split(' ');
  if (parts.length === 1) return { family: name, given: null, name };
  return { family: parts[parts.length - 1], given: parts.slice(0, -1).join(' '), name };
}

/** Initials for APA: "Esha Karim" -> "E. K." */
export function initials(given: string | null): string {
  if (!given) return '';
  return given
    .split(/[\s.-]+/)
    .filter(Boolean)
    .map((part) => `${part[0].toUpperCase()}.`)
    .join(' ');
}

export function truncate(input: string, max: number): string {
  if (input.length <= max) return input;
  return `${input.slice(0, max - 1).trimEnd()}…`;
}
