import type { ID, Question, ReviewState } from '../db/types';
import { createRng, shuffle } from './shuffle';
import { startOfLocalDay } from './srs';

export const DEFAULT_NEW_QUESTIONS_PER_DAY = 20;

export interface PracticeQueueOptions {
  range?: [number, number]; // 1-based inclusive [from, to]
  shuffle: boolean;
  seed: number;
}

export interface ReviewQueueOptions {
  shuffle?: boolean;
  seed?: number;
}

export interface DueQuestionsOptions extends ReviewQueueOptions {
  now: number;
  newPerDay?: number;
}

function applyOptionalShuffle(ids: ID[], opts: ReviewQueueOptions): ID[] {
  if (!opts.shuffle) {
    return ids;
  }
  return shuffle(ids, createRng(opts.seed ?? 0));
}

function toReviewStateMap(
  reviewStates: readonly ReviewState[] | ReadonlyMap<ID, ReviewState>,
): ReadonlyMap<ID, ReviewState> {
  if (!Array.isArray(reviewStates)) {
    return reviewStates as ReadonlyMap<ID, ReviewState>;
  }
  return new Map(reviewStates.map((s) => [s.questionId, s]));
}

/**
 * Determine whether a question belongs in the "wrong questions" review pool:
 * `lastResult === 'wrong'` or `timesWrong > timesCorrect`, leaving the pool once
 * answered correctly 2 consecutive times (`correctStreak >= 2`).
 */
export function isWrongQuestionState(state: ReviewState | undefined): boolean {
  if (!state) {
    return false;
  }
  if (state.correctStreak !== undefined) {
    if (state.correctStreak >= 2) {
      return false;
    }
    return state.lastResult === 'wrong' || state.timesWrong > 0;
  }
  return state.lastResult === 'wrong' || state.timesWrong > state.timesCorrect;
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
  return applyOptionalShuffle(ids, opts);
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

/**
 * Select studyable question IDs belonging to the "wrong questions" review pool.
 */
export function selectWrongQuestions(
  questions: readonly Question[],
  reviewStates: readonly ReviewState[] | ReadonlyMap<ID, ReviewState>,
  opts: ReviewQueueOptions = {},
): ID[] {
  const stateByQuestionId = toReviewStateMap(reviewStates);
  const ids = [...questions]
    .sort((a, b) => a.order - b.order)
    .filter((q) => q.needsReview !== 1 && isWrongQuestionState(stateByQuestionId.get(q.id)))
    .map((q) => q.id);

  return applyOptionalShuffle(ids, opts);
}

/**
 * Select studyable question IDs due for spaced-repetition review (`dueAt <= now`)
 * plus up to `newPerDay` unseen questions (minus new questions already introduced today).
 */
export function selectDueQuestions(
  questions: readonly Question[],
  reviewStates: readonly ReviewState[] | ReadonlyMap<ID, ReviewState>,
  opts: DueQuestionsOptions,
): ID[] {
  const stateByQuestionId = toReviewStateMap(reviewStates);
  const ordered = [...questions].sort((a, b) => a.order - b.order);

  const todayStart = startOfLocalDay(opts.now, 0);
  const tomorrowStart = startOfLocalDay(opts.now, 1);

  let introducedTodayCount = 0;
  for (const q of ordered) {
    const state = stateByQuestionId.get(q.id);
    if (!state) {
      continue;
    }
    const firstSeenAt =
      state.firstReviewedAt ?? (state.timesSeen === 1 ? state.lastReviewedAt : undefined);
    if (firstSeenAt !== undefined && firstSeenAt >= todayStart && firstSeenAt < tomorrowStart) {
      introducedTodayCount += 1;
    }
  }

  const normalizedNewPerDay = Math.max(
    0,
    Math.floor(opts.newPerDay ?? DEFAULT_NEW_QUESTIONS_PER_DAY),
  );
  const remainingNewQuota = Math.max(0, normalizedNewPerDay - introducedTodayCount);

  const dueItems: { id: ID; dueAt: number; order: number }[] = [];
  const newIds: ID[] = [];

  for (const q of ordered) {
    if (q.needsReview === 1) {
      continue;
    }
    const state = stateByQuestionId.get(q.id);
    if (state) {
      if (state.dueAt <= opts.now) {
        dueItems.push({ id: q.id, dueAt: state.dueAt, order: q.order });
      }
    } else if (newIds.length < remainingNewQuota) {
      newIds.push(q.id);
    }
  }

  dueItems.sort((a, b) => a.dueAt - b.dueAt || a.order - b.order);
  const ids = [...dueItems.map((item) => item.id), ...newIds];
  return applyOptionalShuffle(ids, opts);
}

/**
 * Select studyable bookmarked question IDs (`bookmarked === 1`).
 */
export function selectBookmarked(
  questions: readonly Question[],
  opts: ReviewQueueOptions = {},
): ID[] {
  const ids = [...questions]
    .sort((a, b) => a.order - b.order)
    .filter((q) => q.needsReview !== 1 && q.bookmarked === 1)
    .map((q) => q.id);

  return applyOptionalShuffle(ids, opts);
}
