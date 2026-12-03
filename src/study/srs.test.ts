import { describe, expect, it } from 'vitest';
import type { ReviewState } from '../db/types';
import { nextReviewState, startOfLocalDay } from './srs';

const CTX = { questionId: 'q-1', deckId: 'deck-1' };

describe('srs (Leitner)', () => {
  it('advances box from 1 up to 5 on consecutive correct answers and caps at 5', () => {
    const day0 = new Date(2026, 11, 2, 10, 0, 0).getTime();

    let state: ReviewState | undefined;
    const expectedBoxes: [number, number][] = [
      [2, 1],
      [3, 3],
      [4, 7],
      [5, 16],
      [5, 16], // stays at 5
    ];

    expectedBoxes.forEach(([box, intervalDays], idx) => {
      const now = day0 + idx * 86_400_000;
      state = nextReviewState(state, CTX, true, now);
      expect(state.box).toBe(box);
      expect(state.dueAt).toBe(startOfLocalDay(now, intervalDays));
      expect(state.timesSeen).toBe(idx + 1);
      expect(state.timesCorrect).toBe(idx + 1);
      expect(state.timesWrong).toBe(0);
      expect(state.lastResult).toBe('correct');
    });
  });

  it('resets back to box 1 with 0-day interval when answered wrong', () => {
    const day0 = new Date(2026, 11, 2, 14, 0, 0).getTime();
    let state = nextReviewState(undefined, CTX, true, day0); // box 2
    state = nextReviewState(state, CTX, true, day0 + 1000); // box 3
    expect(state.box).toBe(3);

    const wrongAt = new Date(2026, 11, 5, 18, 30, 0).getTime();
    state = nextReviewState(state, CTX, false, wrongAt);
    expect(state.box).toBe(1);
    expect(state.dueAt).toBe(new Date(2026, 11, 5, 0, 0, 0, 0).getTime());
    expect(state.timesSeen).toBe(3);
    expect(state.timesCorrect).toBe(2);
    expect(state.timesWrong).toBe(1);
    expect(state.lastResult).toBe('wrong');
  });

  it('schedules dueAt at local start of day even near midnight', () => {
    const justBeforeMidnight = new Date(2026, 11, 2, 23, 59, 59, 500).getTime();
    const state = nextReviewState(undefined, CTX, true, justBeforeMidnight);
    expect(state.box).toBe(2);
    // Box 2 (+1 day) should land on 00:00:00 of Dec 3, not Dec 4
    expect(state.dueAt).toBe(new Date(2026, 11, 3, 0, 0, 0, 0).getTime());

    const justAfterMidnight = new Date(2026, 11, 3, 0, 0, 10, 0).getTime();
    const state2 = nextReviewState(state, CTX, true, justAfterMidnight);
    expect(state2.box).toBe(3);
    expect(state2.dueAt).toBe(new Date(2026, 11, 6, 0, 0, 0, 0).getTime());
  });

  it('tracks correctStreak (resetting on wrong) and preserves firstReviewedAt', () => {
    const t0 = new Date(2026, 11, 2, 9, 0, 0).getTime();
    let state = nextReviewState(undefined, CTX, false, t0);
    expect(state.correctStreak).toBe(0);
    expect(state.firstReviewedAt).toBe(t0);

    const t1 = t0 + 60_000;
    state = nextReviewState(state, CTX, true, t1);
    expect(state.correctStreak).toBe(1);
    expect(state.firstReviewedAt).toBe(t0);

    const t2 = t0 + 120_000;
    state = nextReviewState(state, CTX, true, t2);
    expect(state.correctStreak).toBe(2);
    expect(state.firstReviewedAt).toBe(t0);

    const t3 = t0 + 180_000;
    state = nextReviewState(state, CTX, false, t3);
    expect(state.correctStreak).toBe(0);
    expect(state.firstReviewedAt).toBe(t0);

    // Legacy ReviewState without correctStreak/firstReviewedAt falls back cleanly
    const legacy: ReviewState = {
      questionId: CTX.questionId,
      deckId: CTX.deckId,
      box: 2,
      dueAt: startOfLocalDay(t0, 1),
      lastReviewedAt: t0,
      timesSeen: 2,
      timesCorrect: 1,
      timesWrong: 1,
      lastResult: 'correct',
    };
    const nextFromLegacy = nextReviewState(legacy, CTX, true, t2);
    expect(nextFromLegacy.correctStreak).toBe(2);
    expect(nextFromLegacy.firstReviewedAt).toBe(t0);
  });
});
