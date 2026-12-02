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
