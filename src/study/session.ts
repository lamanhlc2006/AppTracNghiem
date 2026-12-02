import type { ID, Question } from '../db/types';
import { createRng, shuffle } from './shuffle';

export interface PracticeQueueOptions {
  range?: [number, number]; // 1-based inclusive [from, to]
  shuffle: boolean;
  seed: number;
}

/**
 * Build an ordered (or seeded-shuffled) list of studyable question IDs,
 * excluding any question flagged `needsReview === 1`.
 */
export function buildPracticeQueue(
  questions: readonly Question[],
  opts: PracticeQueueOptions,
): ID[] {
  const ordered = [...questions].sort((a, b) => a.order - b.order);

  let sliced = ordered;
  if (opts.range) {
    const [rawFrom, rawTo] = opts.range;
    const from = Math.max(1, Math.floor(rawFrom));
    const to = Math.max(from - 1, Math.floor(rawTo));
    sliced = ordered.slice(from - 1, to);
  }

  const ids = sliced.filter((q) => q.needsReview !== 1).map((q) => q.id);
  if (!opts.shuffle) {
    return ids;
  }
  return shuffle(ids, createRng(opts.seed));
}

export interface ExamQueueOptions {
  count: number;
  shuffle: boolean;
  seed: number;
}

/**
 * Build an exam queue of at most `count` studyable question IDs
 * (excluding `needsReview === 1`), selecting randomly when `shuffle` is true.
 */
export function buildExamQueue(questions: readonly Question[], opts: ExamQueueOptions): ID[] {
  const orderedIds = [...questions]
    .sort((a, b) => a.order - b.order)
    .filter((q) => q.needsReview !== 1)
    .map((q) => q.id);

  const limit = Math.max(0, Math.floor(opts.count));
  if (limit === 0 || orderedIds.length === 0) {
    return [];
  }

  // Always pick N questions at random (Spec 8.3); `shuffle: false` only keeps them in deck order.
  const picked = shuffle(orderedIds, createRng(opts.seed)).slice(0, limit);
  if (opts.shuffle) {
    return picked;
  }
  const pickedSet = new Set(picked);
  return orderedIds.filter((id) => pickedSet.has(id));
}
