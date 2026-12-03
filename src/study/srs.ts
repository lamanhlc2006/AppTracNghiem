import type { ID, ReviewState } from '../db/types';

export const LEITNER_INTERVAL_DAYS: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 0,
  2: 1,
  3: 3,
  4: 7,
  5: 16,
};

/** Return epoch ms for local midnight (00:00:00.000) of `now` plus `offsetDays`. */
export function startOfLocalDay(now: number, offsetDays = 0): number {
  const date = new Date(now);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + offsetDays,
    0,
    0,
    0,
    0,
  ).getTime();
}

/**
 * Compute the next Leitner ReviewState for a question after an answer.
 */
export function nextReviewState(
  prev: ReviewState | undefined,
  ctx: { questionId: ID; deckId: ID },
  isCorrect: boolean,
  now: number,
): ReviewState {
  const prevBox = prev?.box ?? 1;
  const nextBox = (isCorrect ? Math.min(prevBox + 1, 5) : 1) as 1 | 2 | 3 | 4 | 5;
  const intervalDays = LEITNER_INTERVAL_DAYS[nextBox];
  const prevStreak =
    prev?.correctStreak !== undefined ? prev.correctStreak : prev?.lastResult === 'correct' ? 1 : 0;
  // Legacy states (before firstReviewedAt existed): lastReviewedAt is the first review only when
  // seen once; otherwise the real first date is unknown but certainly earlier, so use 0 ("long ago")
  // to keep it from counting against today's new-question quota.
  const firstReviewedAt = !prev
    ? now
    : (prev.firstReviewedAt ?? (prev.timesSeen <= 1 ? (prev.lastReviewedAt ?? now) : 0));

  return {
    questionId: ctx.questionId,
    deckId: ctx.deckId,
    box: nextBox,
    dueAt: startOfLocalDay(now, intervalDays),
    lastReviewedAt: now,
    firstReviewedAt,
    timesSeen: (prev?.timesSeen ?? 0) + 1,
    timesCorrect: (prev?.timesCorrect ?? 0) + (isCorrect ? 1 : 0),
    timesWrong: (prev?.timesWrong ?? 0) + (isCorrect ? 0 : 1),
    lastResult: isCorrect ? 'correct' : 'wrong',
    correctStreak: isCorrect ? prevStreak + 1 : 0,
  };
}
