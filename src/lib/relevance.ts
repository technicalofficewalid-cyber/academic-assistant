import type { MergedReference } from '../connectors/types';
import { tokenize } from './text';

/**
 * Topical relevance, computed locally and transparently.
 *
 * Phase 1 uses a TF-IDF cosine over the researcher's own study text (thesis
 * title and abstract from Settings, or the query when no study text is set) and
 * each reference's title, abstract and subject terms. This is a lexical measure,
 * not an embedding: the UI says so, and phase 2 replaces it with a real
 * embedding similarity behind a Cloud Function.
 */

const TITLE_WEIGHT = 2;
const ABSTRACT_WEIGHT = 1;
const SUBJECT_WEIGHT = 1;

function termVector(parts: Array<{ text: string; weight: number }>): Map<string, number> {
  const vector = new Map<string, number>();
  for (const part of parts) {
    for (const token of tokenize(part.text)) {
      vector.set(token, (vector.get(token) ?? 0) + part.weight);
    }
  }
  return vector;
}

function cosine(a: Map<string, number>, b: Map<string, number>, idf: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [term, weight] of a) {
    const idfValue = idf.get(term) ?? 1;
    const value = weight * idfValue;
    normA += value * value;
    const other = b.get(term);
    if (other !== undefined) dot += value * other * idfValue;
  }
  for (const [term, weight] of b) {
    const idfValue = idf.get(term) ?? 1;
    const value = weight * idfValue;
    normB += value * value;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/** Writes `lexicalRelevance` (0..1) onto every reference, in place. */
export function annotateRelevance(
  query: string,
  studyTopic: string | null | undefined,
  references: MergedReference[]
): void {
  const targetText = [studyTopic ?? '', query].filter(Boolean).join(' ');
  const targetVector = termVector([{ text: targetText, weight: 1 }]);
  if (targetVector.size === 0) return;

  const documentVectors = references.map((reference) =>
    termVector([
      { text: reference.title, weight: TITLE_WEIGHT },
      { text: reference.abstract ?? '', weight: ABSTRACT_WEIGHT },
      { text: (reference.signals.subjects ?? []).join(' '), weight: SUBJECT_WEIGHT },
    ])
  );

  const documentFrequency = new Map<string, number>();
  for (const vector of documentVectors) {
    for (const term of vector.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  const total = references.length;
  const idf = new Map<string, number>();
  for (const [term, frequency] of documentFrequency) {
    idf.set(term, Math.log((total + 1) / (frequency + 0.5)) + 1);
  }

  references.forEach((reference, index) => {
    reference.lexicalRelevance = Math.round(cosine(targetVector, documentVectors[index], idf) * 1000) / 1000;
  });
}
