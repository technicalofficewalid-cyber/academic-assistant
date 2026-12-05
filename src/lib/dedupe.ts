import type { MergedReference, UnifiedResult } from '../connectors/types';
import { titleSimilarity } from './text';

/**
 * Merges the same paper coming from several sources.
 *
 * Identity order: an exact DOI wins; otherwise a title similarity above the
 * threshold, with a year tolerance, is treated as the same work. The merged
 * record keeps the richest metadata from every source and remembers all of them,
 * so the UI can show "found in OpenAlex, Crossref".
 */

export const TITLE_DUPLICATE_THRESHOLD = 0.86;
const YEAR_TOLERANCE = 1;

function mergeInto(target: MergedReference, incoming: UnifiedResult): void {
  const alreadyListed = target.sources.some((source) => source.id === incoming.sourceId);
  if (!alreadyListed) {
    target.sources.push({ id: incoming.sourceId, name: incoming.sourceName, kind: incoming.connectorKind, url: incoming.url });
  }

  if (!target.abstract && incoming.abstract) target.abstract = incoming.abstract;
  else if (incoming.abstract && target.abstract && incoming.abstract.length > target.abstract.length * 1.4) {
    target.abstract = incoming.abstract;
  }

  if (incoming.authors.length > target.authors.length) target.authors = incoming.authors;
  target.year = target.year ?? incoming.year;
  target.venue = target.venue ?? incoming.venue;
  target.publisher = target.publisher ?? incoming.publisher;
  target.doi = target.doi ?? incoming.doi;
  target.url = target.url ?? incoming.url;
  target.language = target.language ?? incoming.language;

  if (!target.fullTextUrl && incoming.fullTextUrl) target.fullTextUrl = incoming.fullTextUrl;

  if (typeof incoming.citationCount === 'number') {
    target.citationCount = Math.max(target.citationCount ?? 0, incoming.citationCount);
  }
  if (incoming.isOpenAccess === true) target.isOpenAccess = true;
  else if (target.isOpenAccess === null && incoming.isOpenAccess === false) target.isOpenAccess = false;

  // A published version beats a preprint record of the same work.
  if (target.docType === 'preprint' && incoming.docType !== 'preprint' && incoming.docType !== 'other') {
    target.docType = incoming.docType;
  } else if (target.docType === 'other' && incoming.docType !== 'other') {
    target.docType = incoming.docType;
  }

  target.rank = Math.min(target.rank, incoming.rank);

  const signals = target.signals;
  const extra = incoming.signals;
  signals.issn = signals.issn ?? extra.issn ?? null;
  signals.doajListed = signals.doajListed || extra.doajListed;
  signals.coreListed = signals.coreListed || extra.coreListed;
  signals.isRetracted = signals.isRetracted || extra.isRetracted;
  signals.peerReviewed = signals.peerReviewed ?? extra.peerReviewed ?? null;
  if (typeof extra.citationPercentile === 'number') {
    signals.citationPercentile = Math.max(signals.citationPercentile ?? 0, extra.citationPercentile);
  }
  signals.listedIn = Array.from(new Set([...(signals.listedIn ?? []), ...(extra.listedIn ?? [])]));
  signals.subjects = Array.from(new Set([...(signals.subjects ?? []), ...(extra.subjects ?? [])])).slice(0, 8);
  signals.volume = signals.volume ?? extra.volume ?? null;
  signals.issue = signals.issue ?? extra.issue ?? null;
  signals.pages = signals.pages ?? extra.pages ?? null;
}

export function mergeResults(results: UnifiedResult[]): MergedReference[] {
  const merged: MergedReference[] = [];
  const byDoi = new Map<string, MergedReference>();

  for (const result of results) {
    if (result.doi) {
      const existing = byDoi.get(result.doi);
      if (existing) {
        mergeInto(existing, result);
        continue;
      }
    }

    const match = merged.find((candidate) => {
      if (candidate.doi && result.doi && candidate.doi === result.doi) return true;
      if (candidate.doi && result.doi) return false;
      if (candidate.year && result.year && Math.abs(candidate.year - result.year) > YEAR_TOLERANCE) return false;
      return titleSimilarity(candidate.title, result.title) >= TITLE_DUPLICATE_THRESHOLD;
    });

    if (match) {
      mergeInto(match, result);
      if (result.doi) byDoi.set(result.doi, match);
      continue;
    }

    const fresh: MergedReference = {
      ...result,
      signals: {
        ...result.signals,
        listedIn: [...(result.signals.listedIn ?? [])],
        subjects: [...(result.signals.subjects ?? [])],
      },
      sources: [{ id: result.sourceId, name: result.sourceName, kind: result.connectorKind, url: result.url }],
      lexicalRelevance: 0,
    };
    merged.push(fresh);
    if (result.doi) byDoi.set(result.doi, fresh);
  }

  return merged;
}
