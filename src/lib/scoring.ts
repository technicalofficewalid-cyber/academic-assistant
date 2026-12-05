import type { MergedReference } from '../connectors/types';

/**
 * The 1..10 trust score.
 *
 * Five weighted components, exactly as the project spec defines them:
 *   publisher reputation 30%, peer review 20%, citations and recency 15%,
 *   topical relevance 25%, metadata completeness 10%.
 *
 * Two rules the engine never breaks:
 *  - A component with no evidence is null, never a guess. Its weight is
 *    redistributed across the components that do have evidence, and the result
 *    is flagged `partial`.
 *  - Every number carries the evidence that produced it, so "why this score?"
 *    can show the working instead of a black box.
 */

export const SCORING_VERSION = '1.0.0';

export type ComponentId = 'publisher' | 'peerReview' | 'citations' | 'relevance' | 'completeness';

export interface Evidence {
  key: string;
  params?: Record<string, string | number>;
}

export interface ScoreComponent {
  id: ComponentId;
  /** Weight declared by the spec, 0..1. */
  weight: number;
  /** Weight actually used after redistribution. */
  effectiveWeight: number;
  /** 0..10, or null when there is no evidence. */
  score: number | null;
  status: 'measured' | 'estimated' | 'missing';
  evidence: Evidence;
}

export interface ScoreResult {
  total: number;
  band: 'high' | 'medium' | 'low';
  partial: boolean;
  components: ScoreComponent[];
  version: string;
}

export interface ScoreInput {
  reference: MergedReference;
  /** Title and abstract of the researcher's own study, when provided. */
  studyTopic?: string | null;
  currentYear?: number;
}

const WEIGHTS: Record<ComponentId, number> = {
  publisher: 0.3,
  peerReview: 0.2,
  citations: 0.15,
  relevance: 0.25,
  completeness: 0.1,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Publisher tiers. These are reputational buckets, not a ranking of journals:
 * a tier only says how much weight the publisher's name carries when nothing
 * better (indexing lists, DOAJ) is available.
 */
const PUBLISHER_TIERS: Array<{ pattern: RegExp; score: number }> = [
  { pattern: /^(nature|springer nature|cell press|science|aaas|the lancet|elsevier|new england journal)/i, score: 10 },
  { pattern: /\b(ieee|acm|association for computing machinery|annual reviews)\b/i, score: 9.5 },
  { pattern: /\b(oxford university press|cambridge university press|taylor\s*&?\s*francis|wiley|sage|bmj|jama|american chemical society|royal society of chemistry|iop publishing|de gruyter|emerald|wolters kluwer|lippincott)\b/i, score: 9 },
  { pattern: /\b(elife|plos|public library of science)\b/i, score: 8 },
  { pattern: /\b(university press|université|universidad|جامعة)\b/i, score: 7 },
  { pattern: /\b(frontiers|peerj|hindawi|mdpi|springer)\b/i, score: 6.5 },
];

function publisherComponent(reference: MergedReference): ScoreComponent {
  const name = reference.publisher ?? reference.venue ?? '';
  const base = { id: 'publisher' as const, weight: WEIGHTS.publisher };

  if (reference.docType === 'preprint') {
    return {
      ...base,
      effectiveWeight: 0,
      score: 2,
      status: 'measured',
      evidence: { key: 'preprintServer', params: { venue: reference.venue ?? reference.publisher ?? 'arXiv' } },
    };
  }

  const tier = PUBLISHER_TIERS.find((entry) => entry.pattern.test(name));
  if (tier) {
    return { ...base, effectiveWeight: 0, score: tier.score, status: 'measured', evidence: { key: 'publisherTier', params: { name } } };
  }

  const listedIn = reference.signals.listedIn ?? [];
  if (reference.signals.doajListed) {
    return { ...base, effectiveWeight: 0, score: 6.5, status: 'measured', evidence: { key: 'doajJournal' } };
  }
  if (reference.signals.coreListed) {
    return { ...base, effectiveWeight: 0, score: 6, status: 'measured', evidence: { key: 'coreListed' } };
  }
  if (listedIn.some((list) => /scopus/i.test(list))) {
    return { ...base, effectiveWeight: 0, score: 7.5, status: 'measured', evidence: { key: 'indexedIn', params: { list: 'Scopus' } } };
  }
  if (listedIn.length > 0) {
    return {
      ...base,
      effectiveWeight: 0,
      score: 6.5,
      status: 'measured',
      evidence: { key: 'indexedIn', params: { list: listedIn.slice(0, 2).join(', ') } },
    };
  }
  if (reference.venue || reference.publisher) {
    return { ...base, effectiveWeight: 0, score: 4.5, status: 'estimated', evidence: { key: 'unknownVenue', params: { name } } };
  }
  return { ...base, effectiveWeight: 0, score: null, status: 'missing', evidence: { key: 'noVenue' } };
}

function peerReviewComponent(reference: MergedReference): ScoreComponent {
  const base = { id: 'peerReview' as const, weight: WEIGHTS.peerReview };

  if (reference.signals.doajListed || reference.signals.peerReviewed === true) {
    return { ...base, effectiveWeight: 0, score: 9, status: 'measured', evidence: { key: 'peerReviewedVerified' } };
  }
  switch (reference.docType) {
    case 'article':
    case 'review':
      if (reference.venue && reference.signals.issn) {
        return { ...base, effectiveWeight: 0, score: 8, status: 'measured', evidence: { key: 'journalWithIssn', params: { venue: reference.venue } } };
      }
      if (reference.venue) {
        return { ...base, effectiveWeight: 0, score: 6.5, status: 'estimated', evidence: { key: 'journalNoIssn', params: { venue: reference.venue } } };
      }
      return { ...base, effectiveWeight: 0, score: null, status: 'missing', evidence: { key: 'noPeerReviewData' } };
    case 'conference':
      return { ...base, effectiveWeight: 0, score: 7, status: 'estimated', evidence: { key: 'conferencePaper' } };
    case 'book':
    case 'book-chapter':
      return { ...base, effectiveWeight: 0, score: 6, status: 'estimated', evidence: { key: 'bookChapter' } };
    case 'thesis':
      return { ...base, effectiveWeight: 0, score: 4, status: 'measured', evidence: { key: 'thesisExamined' } };
    case 'preprint':
      return { ...base, effectiveWeight: 0, score: 3, status: 'measured', evidence: { key: 'preprintNotReviewed' } };
    case 'report':
      return { ...base, effectiveWeight: 0, score: 4, status: 'estimated', evidence: { key: 'reportNotReviewed' } };
    default:
      return { ...base, effectiveWeight: 0, score: null, status: 'missing', evidence: { key: 'noPeerReviewData' } };
  }
}

function citationsComponent(reference: MergedReference, currentYear: number): ScoreComponent {
  const base = { id: 'citations' as const, weight: WEIGHTS.citations };
  const percentile = reference.signals.citationPercentile;

  if (typeof percentile === 'number' && percentile >= 0 && percentile <= 1) {
    return {
      ...base,
      effectiveWeight: 0,
      score: round1(clamp(1 + 9 * percentile, 1, 10)),
      status: 'measured',
      evidence: { key: 'citationPercentile', params: { percentile: Math.round(percentile * 100) } },
    };
  }

  const citations = reference.citationCount;
  if (typeof citations !== 'number' || citations < 0) {
    return { ...base, effectiveWeight: 0, score: null, status: 'missing', evidence: { key: 'noCitationData' } };
  }

  if (reference.year) {
    const age = Math.max(1, currentYear - reference.year);
    const perYear = citations / age;
    // 20 citations per year reaches the top of the scale; the curve is
    // logarithmic so 2/year is already a useful 4.5 rather than a 0.
    const citationScore = clamp((10 * Math.log10(1 + perYear)) / Math.log10(21), 0, 10);
    const recencyScore = clamp(10 - 0.55 * age, 0, 10);
    return {
      ...base,
      effectiveWeight: 0,
      score: round1(0.75 * citationScore + 0.25 * recencyScore),
      status: 'measured',
      evidence: { key: 'citationsPerYear', params: { citations, age, perYear: round1(perYear) } },
    };
  }

  return {
    ...base,
    effectiveWeight: 0,
    score: round1(clamp((10 * Math.log10(1 + citations)) / Math.log10(201), 0, 10)),
    status: 'measured',
    evidence: { key: 'citationsNoYear', params: { citations } },
  };
}

function relevanceComponent(reference: MergedReference): ScoreComponent {
  const base = { id: 'relevance' as const, weight: WEIGHTS.relevance };
  const similarity = reference.lexicalRelevance;
  if (!Number.isFinite(similarity) || similarity <= 0) {
    return { ...base, effectiveWeight: 0, score: null, status: 'missing', evidence: { key: 'noRelevanceSignal' } };
  }
  const score = round1(clamp((10 * similarity) / 0.55, 1, 10));
  return {
    ...base,
    effectiveWeight: 0,
    score,
    status: reference.abstract ? 'measured' : 'estimated',
    evidence: {
      key: reference.abstract ? 'lexicalOverlap' : 'lexicalOverlapTitleOnly',
      params: { similarity: Math.round(similarity * 100) },
    },
  };
}

function completenessComponent(reference: MergedReference): ScoreComponent {
  const base = { id: 'completeness' as const, weight: WEIGHTS.completeness };
  let score = 0;
  const missing: string[] = [];
  if (reference.doi) score += 3;
  else missing.push('DOI');
  if (reference.authors.length > 0) score += 3;
  else missing.push('authors');
  if (reference.year) score += 2;
  else missing.push('year');
  if (reference.abstract) score += 2;
  else missing.push('abstract');

  return {
    ...base,
    effectiveWeight: 0,
    score: round1(score),
    status: 'measured',
    evidence: missing.length ? { key: 'completenessMissing', params: { fields: missing.join(', ') } } : { key: 'completenessFull' },
  };
}

/** Scores one merged reference. Pure: same input, same output. */
export function scoreReference(input: ScoreInput): ScoreResult {
  const currentYear = input.currentYear ?? new Date().getFullYear();
  const components = [
    publisherComponent(input.reference),
    peerReviewComponent(input.reference),
    citationsComponent(input.reference, currentYear),
    relevanceComponent(input.reference),
    completenessComponent(input.reference),
  ];

  const available = components.filter((component) => component.score !== null);
  const availableWeight = available.reduce((sum, component) => sum + component.weight, 0);
  const partial = available.length < components.length;

  for (const component of components) {
    component.effectiveWeight =
      component.score === null || availableWeight === 0 ? 0 : component.weight / availableWeight;
  }

  const total = components.reduce(
    (sum, component) => sum + (component.score ?? 0) * component.effectiveWeight,
    0
  );
  const rounded = round1(clamp(total, 1, 10));

  return {
    total: rounded,
    band: rounded >= 8 ? 'high' : rounded >= 5 ? 'medium' : 'low',
    partial,
    components,
    version: SCORING_VERSION,
  };
}

export const COMPONENT_WEIGHTS = WEIGHTS;
