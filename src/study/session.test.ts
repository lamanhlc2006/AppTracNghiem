import { describe, expect, it } from 'vitest';
import type { Question, ReviewState } from '../db/types';
import {
  DEFAULT_NEW_QUESTIONS_PER_DAY,
  buildExamQueue,
  buildPracticeQueue,
  selectBookmarked,
  selectDueQuestions,
  selectWrongQuestions,
} from './session';
import { nextReviewState, startOfLocalDay } from './srs';

function makeQuestion(
  id: string,
  order: number,
  overrides: Partial<Pick<Question, 'needsReview' | 'bookmarked' | 'deckId'>> = {},
): Question {
  return {
    id,
    deckId: overrides.deckId ?? 'deck-1',
    order,
    text: `Câu ${order}`,
    options: [
      { id: `${id}-a`, text: 'A' },
      { id: `${id}-b`, text: 'B' },
    ],
    correctOptionIds: [`${id}-a`],
    type: 'single',
    bookmarked: overrides.bookmarked ?? 0,
    needsReview: overrides.needsReview ?? 0,
    createdAt: 1000,
    updatedAt: 1000,
  };
}

function makeReviewState(questionId: string, overrides: Partial<ReviewState> = {}): ReviewState {
  return {
    questionId,
    deckId: 'deck-1',
    box: 1,
    dueAt: 0,
    timesSeen: 1,
    timesCorrect: 0,
    timesWrong: 1,
    ...overrides,
  };
}

describe('buildPracticeQueue', () => {
  it('applies 1-based range before filtering needsReview', () => {
    const questions = [
      makeQuestion('q1', 1, { needsReview: 0 }),
      makeQuestion('q2', 2, { needsReview: 1 }),
      makeQuestion('q3', 3, { needsReview: 0 }),
      makeQuestion('q4', 4, { needsReview: 0 }),
    ];

    expect(buildPracticeQueue(questions, { range: [2, 4], shuffle: false, seed: 1 })).toEqual([
      'q3',
      'q4',
    ]);
  });

  it('excludes needsReview questions and preserves order when shuffle is false', () => {
    const questions = [
      makeQuestion('q3', 3, { needsReview: 0 }),
      makeQuestion('q1', 1, { needsReview: 0 }),
      makeQuestion('q2', 2, { needsReview: 1 }), // excluded
      makeQuestion('q4', 4, { needsReview: 0 }),
    ];

    expect(buildPracticeQueue(questions, { shuffle: false, seed: 1 })).toEqual(['q1', 'q3', 'q4']);
  });

  it('produces deterministic shuffled queue for a given seed', () => {
    const questions = [
      makeQuestion('q1', 1),
      makeQuestion('q2', 2),
      makeQuestion('q3', 3),
      makeQuestion('q4', 4),
      makeQuestion('q5', 5),
    ];

    const run1 = buildPracticeQueue(questions, { shuffle: true, seed: 42 });
    const run2 = buildPracticeQueue(questions, { shuffle: true, seed: 42 });
    expect(run1).toEqual(run2);
    expect(new Set(run1)).toEqual(new Set(['q1', 'q2', 'q3', 'q4', 'q5']));
  });
});

describe('buildExamQueue', () => {
  it('excludes needsReview, samples N random unique questions deterministically, and clamps count', () => {
    const questions = [
      makeQuestion('q1', 1, { needsReview: 0 }),
      makeQuestion('q2', 2, { needsReview: 1 }), // excluded
      makeQuestion('q3', 3, { needsReview: 0 }),
      makeQuestion('q4', 4, { needsReview: 0 }),
      makeQuestion('q5', 5, { needsReview: 0 }),
      makeQuestion('q6', 6, { needsReview: 0 }),
    ];

    const exam1 = buildExamQueue(questions, { count: 3, shuffle: true, seed: 777 });
    const exam2 = buildExamQueue(questions, { count: 3, shuffle: true, seed: 777 });
    expect(exam1).toEqual(exam2);
    expect(exam1).toHaveLength(3);
    expect(new Set(exam1).size).toBe(3);
    expect(exam1).not.toContain('q2');

    // Clamp when count exceeds available valid questions
    const fullExam = buildExamQueue(questions, { count: 40, shuffle: false, seed: 1 });
    expect(fullExam).toEqual(['q1', 'q3', 'q4', 'q5', 'q6']);

    expect(buildExamQueue(questions, { count: 0, shuffle: true, seed: 1 })).toEqual([]);
  });

  it('still samples randomly when shuffle is false, only keeping deck order (R-6.2)', () => {
    const questions = Array.from({ length: 50 }, (_, i) => makeQuestion(`q${i + 1}`, i + 1));
    const orderOf = (id: string) => Number(id.slice(1));

    const firstPicks = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1) {
      const exam = buildExamQueue(questions, { count: 5, shuffle: false, seed });
      expect(exam).toHaveLength(5);
      expect([...exam].sort((a, b) => orderOf(a) - orderOf(b))).toEqual(exam);
      firstPicks.add(exam.join(','));

      // Same seed picks the same set regardless of the shuffle flag
      const shuffled = buildExamQueue(questions, { count: 5, shuffle: true, seed });
      expect(new Set(shuffled)).toEqual(new Set(exam));
    }
    // Not always the first 5 questions
    expect(firstPicks.size).toBeGreaterThan(1);
    expect(firstPicks.has('q1,q2,q3,q4,q5')).toBe(false);
  });
});

describe('selectWrongQuestions', () => {
  it('selects wrong questions (lastResult or timesWrong > timesCorrect), excludes needsReview and unseen', () => {
    const questions = [
      makeQuestion('q3', 3), // legacy lastResult: 'wrong'
      makeQuestion('q1', 1), // legacy timesWrong > timesCorrect even though lastResult: 'correct'
      makeQuestion('q2', 2, { needsReview: 1 }), // wrong but flagged needsReview -> excluded
      makeQuestion('q4', 4), // clean record -> excluded
      makeQuestion('q5', 5), // unseen -> excluded
    ];

    const states: ReviewState[] = [
      makeReviewState('q1', {
        timesSeen: 3,
        timesCorrect: 1,
        timesWrong: 2,
        lastResult: 'correct',
      }),
      makeReviewState('q2', { timesSeen: 1, timesCorrect: 0, timesWrong: 1, lastResult: 'wrong' }),
      makeReviewState('q3', { timesSeen: 5, timesCorrect: 4, timesWrong: 1, lastResult: 'wrong' }),
      makeReviewState('q4', {
        timesSeen: 3,
        timesCorrect: 2,
        timesWrong: 1,
        lastResult: 'correct',
      }),
    ];

    expect(selectWrongQuestions(questions, states)).toEqual(['q1', 'q3']);
  });

  it('requires 2 consecutive correct answers to leave the wrong pool even when timesWrong > timesCorrect', () => {
    const questions = [makeQuestion('q1', 1), makeQuestion('q2', 2)];
    const t0 = new Date(2026, 11, 2, 10, 0, 0).getTime();

    // q1 missed 3 times, q2 missed 1 time
    let s1 = nextReviewState(undefined, { questionId: 'q1', deckId: 'deck-1' }, false, t0);
    s1 = nextReviewState(s1, { questionId: 'q1', deckId: 'deck-1' }, false, t0 + 1000);
    s1 = nextReviewState(s1, { questionId: 'q1', deckId: 'deck-1' }, false, t0 + 2000);
    let s2 = nextReviewState(undefined, { questionId: 'q2', deckId: 'deck-1' }, false, t0);
    expect(selectWrongQuestions(questions, [s1, s2])).toEqual(['q1', 'q2']);

    // 1st consecutive correct answer -> still in wrong list!
    s1 = nextReviewState(s1, { questionId: 'q1', deckId: 'deck-1' }, true, t0 + 3000);
    s2 = nextReviewState(s2, { questionId: 'q2', deckId: 'deck-1' }, true, t0 + 3000);
    expect(s1.correctStreak).toBe(1);
    expect(s2.correctStreak).toBe(1);
    expect(selectWrongQuestions(questions, [s1, s2])).toEqual(['q1', 'q2']);

    // q2 answered wrong again -> streak resets to 0; q1 gets 2nd consecutive correct -> leaves despite timesWrong (3) > timesCorrect (2)
    s1 = nextReviewState(s1, { questionId: 'q1', deckId: 'deck-1' }, true, t0 + 4000);
    s2 = nextReviewState(s2, { questionId: 'q2', deckId: 'deck-1' }, false, t0 + 4000);
    expect(s1.correctStreak).toBe(2);
    expect(s2.correctStreak).toBe(0);
    expect(selectWrongQuestions(questions, [s1, s2])).toEqual(['q2']);

    // q2 gets 1 right then 1 right -> leaves too
    s2 = nextReviewState(s2, { questionId: 'q2', deckId: 'deck-1' }, true, t0 + 5000);
    expect(selectWrongQuestions(questions, [s1, s2])).toEqual(['q2']);
    s2 = nextReviewState(s2, { questionId: 'q2', deckId: 'deck-1' }, true, t0 + 6000);
    expect(selectWrongQuestions(questions, [s1, s2])).toEqual([]);
  });

  it('supports deterministic shuffle with seed', () => {
    const questions = Array.from({ length: 8 }, (_, i) => makeQuestion(`q${i + 1}`, i + 1));
    const states = questions.map((q) =>
      makeReviewState(q.id, { lastResult: 'wrong', correctStreak: 0 }),
    );

    const run1 = selectWrongQuestions(questions, states, { shuffle: true, seed: 99 });
    const run2 = selectWrongQuestions(questions, states, { shuffle: true, seed: 99 });
    expect(run1).toEqual(run2);
    expect(new Set(run1)).toEqual(new Set(questions.map((q) => q.id)));
  });
});

describe('selectDueQuestions', () => {
  it('selects dueAt <= now (earliest dueAt first) plus up to newPerDay unseen questions', () => {
    const now = new Date(2026, 11, 3, 12, 0, 0).getTime();
    const yesterday = startOfLocalDay(now, -1);
    const today = startOfLocalDay(now, 0);
    const tomorrow = startOfLocalDay(now, 1);

    const questions = [
      makeQuestion('q1', 1), // due today exact boundary (dueAt === now)
      makeQuestion('q2', 2), // overdue (yesterday)
      makeQuestion('q3', 3), // not due (tomorrow), introduced yesterday
      makeQuestion('q4', 4, { needsReview: 1 }), // unseen but needsReview -> skipped
      makeQuestion('q5', 5), // unseen #1
      makeQuestion('q6', 6), // unseen #2
      makeQuestion('q7', 7), // unseen #3 (beyond newPerDay=2)
    ];

    const states: ReviewState[] = [
      makeReviewState('q1', {
        box: 2,
        dueAt: now,
        firstReviewedAt: yesterday,
        lastReviewedAt: yesterday,
        timesCorrect: 1,
        timesWrong: 0,
        lastResult: 'correct',
      }),
      makeReviewState('q2', {
        box: 2,
        dueAt: yesterday,
        firstReviewedAt: yesterday - 86_400_000,
        lastReviewedAt: yesterday - 86_400_000,
        timesCorrect: 1,
        timesWrong: 0,
        lastResult: 'correct',
      }),
      makeReviewState('q3', {
        box: 2,
        dueAt: tomorrow,
        firstReviewedAt: yesterday,
        lastReviewedAt: today + 1000,
        timesSeen: 2,
        timesCorrect: 2,
        timesWrong: 0,
        lastResult: 'correct',
      }),
    ];

    expect(selectDueQuestions(questions, states, { now, newPerDay: 2 })).toEqual([
      'q2',
      'q1',
      'q5',
      'q6',
    ]);

    expect(selectDueQuestions(questions, states, { now, newPerDay: 0 })).toEqual(['q2', 'q1']);
  });

  it('caps new questions using questions newly introduced today and ignores other decks', () => {
    const now = new Date(2026, 11, 3, 15, 0, 0).getTime();
    const todayMorning = new Date(2026, 11, 3, 8, 30, 0).getTime();
    const yesterday = new Date(2026, 11, 2, 20, 0, 0).getTime();
    const tomorrow = startOfLocalDay(now, 1);

    const questions = Array.from({ length: 25 }, (_, i) => makeQuestion(`q${i + 1}`, i + 1));

    // 2 questions introduced today (q1 finished -> box 2 tomorrow; q2 legacy format -> timesSeen 1 today)
    // plus 1 question introduced yesterday and reviewed again today (should NOT eat today's new quota)
    // plus 1 state from another deck (should NOT affect this deck)
    const states: ReviewState[] = [
      makeReviewState('q1', {
        box: 2,
        dueAt: tomorrow,
        firstReviewedAt: todayMorning,
        lastReviewedAt: todayMorning,
        timesSeen: 1,
        timesCorrect: 1,
        timesWrong: 0,
      }),
      makeReviewState('q2', {
        box: 2,
        dueAt: tomorrow,
        lastReviewedAt: todayMorning,
        timesSeen: 1,
        timesCorrect: 1,
        timesWrong: 0,
      }),
      makeReviewState('q3', {
        box: 3,
        dueAt: startOfLocalDay(now, 3),
        firstReviewedAt: yesterday,
        lastReviewedAt: todayMorning,
        timesSeen: 2,
        timesCorrect: 2,
        timesWrong: 0,
      }),
      makeReviewState('other-deck-q', {
        deckId: 'deck-2',
        box: 2,
        dueAt: tomorrow,
        firstReviewedAt: todayMorning,
        lastReviewedAt: todayMorning,
        timesSeen: 1,
        timesCorrect: 1,
        timesWrong: 0,
      }),
    ];

    // Default newPerDay = 20 -> 2 already introduced today -> 18 unseen (q4..q21)
    const defaultResult = selectDueQuestions(questions, states, { now });
    expect(DEFAULT_NEW_QUESTIONS_PER_DAY).toBe(20);
    expect(defaultResult).toHaveLength(18);
    expect(defaultResult[0]).toBe('q4');
    expect(defaultResult[defaultResult.length - 1]).toBe('q21');
  });

  it('keeps box-1 wrong cards due today and removes them once answered right via nextReviewState', () => {
    const now = new Date(2026, 11, 3, 14, 0, 0).getTime();
    const questions = [makeQuestion('q1', 1), makeQuestion('q2', 2)];

    let s1 = nextReviewState(undefined, { questionId: 'q1', deckId: 'deck-1' }, false, now);
    const s2 = nextReviewState(undefined, { questionId: 'q2', deckId: 'deck-1' }, true, now);

    // Quota is 2 -> both introduced today; q1 wrong stays due today (box 1, dueAt = today 00:00)
    expect(selectDueQuestions(questions, [s1, s2], { now, newPerDay: 2 })).toEqual(['q1']);

    // Answering q1 right advances it to box 2 (dueAt = tomorrow) -> nothing due today
    s1 = nextReviewState(s1, { questionId: 'q1', deckId: 'deck-1' }, true, now + 5000);
    expect(selectDueQuestions(questions, [s1, s2], { now: now + 5000, newPerDay: 2 })).toEqual([]);
  });

  it('supports deterministic shuffle with seed', () => {
    const now = new Date(2026, 11, 3, 14, 0, 0).getTime();
    const questions = Array.from({ length: 10 }, (_, i) => makeQuestion(`q${i + 1}`, i + 1));

    const run1 = selectDueQuestions(questions, [], { now, newPerDay: 10, shuffle: true, seed: 7 });
    const run2 = selectDueQuestions(questions, [], { now, newPerDay: 10, shuffle: true, seed: 7 });
    expect(run1).toEqual(run2);
    expect(new Set(run1)).toEqual(new Set(questions.map((q) => q.id)));
  });
});

describe('selectBookmarked', () => {
  it('selects bookmarked studyable questions in deck order and excludes needsReview', () => {
    const questions = [
      makeQuestion('q3', 3, { bookmarked: 1 }),
      makeQuestion('q1', 1, { bookmarked: 1 }),
      makeQuestion('q2', 2, { bookmarked: 1, needsReview: 1 }),
      makeQuestion('q4', 4, { bookmarked: 0 }),
    ];

    expect(selectBookmarked(questions)).toEqual(['q1', 'q3']);
    expect(selectBookmarked([makeQuestion('q5', 1, { bookmarked: 0 })])).toEqual([]);
  });

  it('supports deterministic shuffle with seed', () => {
    const questions = Array.from({ length: 6 }, (_, i) =>
      makeQuestion(`q${i + 1}`, i + 1, { bookmarked: 1 }),
    );
    const run1 = selectBookmarked(questions, { shuffle: true, seed: 123 });
    const run2 = selectBookmarked(questions, { shuffle: true, seed: 123 });
    expect(run1).toEqual(run2);
    expect(new Set(run1)).toEqual(new Set(questions.map((q) => q.id)));
  });
});
