import { describe, expect, it } from 'vitest';
import type { Attempt, AttemptAnswer, Question, ReviewState } from '../db/types';
import {
  accuracy,
  boxDistribution,
  deckMastery,
  recentExams,
  studyStreak,
  todayCount,
  topWrong,
} from './stats';

function makeQuestion(id: string, order: number): Question {
  return {
    id,
    deckId: 'deck-1',
    order,
    text: `Câu ${order}?`,
    options: [
      { id: `${id}-a`, text: 'A' },
      { id: `${id}-b`, text: 'B' },
    ],
    correctOptionIds: [`${id}-a`],
    type: 'single',
    bookmarked: 0,
    needsReview: 0,
    createdAt: 1000,
    updatedAt: 1000,
  };
}

function makeState(
  questionId: string,
  box: 1 | 2 | 3 | 4 | 5,
  overrides: Partial<ReviewState> = {},
): ReviewState {
  return {
    questionId,
    deckId: 'deck-1',
    box,
    dueAt: 0,
    timesSeen: 1,
    timesCorrect: 1,
    timesWrong: 0,
    ...overrides,
  };
}

describe('deckMastery', () => {
  it('returns 0 for empty deck and computes ratio of box >= 4 questions', () => {
    expect(deckMastery([], [])).toBe(0);

    const questions = [
      makeQuestion('q1', 1),
      makeQuestion('q2', 2),
      makeQuestion('q3', 3),
      makeQuestion('q4', 4),
      makeQuestion('q5', 5), // unseen
    ];
    const states: ReviewState[] = [
      makeState('q1', 4),
      makeState('q2', 5),
      makeState('q3', 3),
      makeState('q4', 1),
      makeState('deleted-q', 5), // orphan state ignored
    ];

    expect(deckMastery(questions, states)).toBeCloseTo(2 / 5, 5);
  });
});

describe('accuracy', () => {
  it('returns 0 when empty and computes correct answer ratio', () => {
    expect(accuracy([])).toBe(0);

    const answers: Pick<AttemptAnswer, 'isCorrect'>[] = [
      { isCorrect: true },
      { isCorrect: false },
      { isCorrect: true },
      { isCorrect: true },
    ];
    expect(accuracy(answers)).toBeCloseTo(0.75, 5);
  });
});

describe('boxDistribution', () => {
  it('counts boxes 1..5 and unseen questions while ignoring orphan states', () => {
    const questions = [
      makeQuestion('q1', 1),
      makeQuestion('q2', 2),
      makeQuestion('q3', 3),
      makeQuestion('q4', 4),
      makeQuestion('q5', 5),
      makeQuestion('q6', 6),
      makeQuestion('q7', 7),
    ];
    const states: ReviewState[] = [
      makeState('q1', 1),
      makeState('q2', 1),
      makeState('q3', 2),
      makeState('q4', 4),
      makeState('q5', 5),
      makeState('orphan', 3),
    ];

    expect(boxDistribution(questions, states)).toEqual({
      1: 2,
      2: 1,
      3: 0,
      4: 1,
      5: 1,
      unseen: 2,
    });
  });
});

describe('studyStreak', () => {
  it('returns 0 when empty or when neither today nor yesterday was studied', () => {
    const today = new Date(2026, 11, 5, 10, 0, 0).getTime();
    expect(studyStreak([], today)).toBe(0);

    const twoDaysAgo = new Date(2026, 11, 3, 18, 0, 0).getTime();
    const threeDaysAgo = new Date(2026, 11, 2, 12, 0, 0).getTime();
    expect(studyStreak([twoDaysAgo, threeDaysAgo], today)).toBe(0);
  });

  it('counts consecutive days including today, deduplicates same day, and stops at gaps', () => {
    const today = new Date(2026, 11, 5, 9, 0, 0).getTime();
    const dates = [
      new Date(2026, 11, 5, 8, 0, 0).getTime(),
      new Date(2026, 11, 5, 22, 0, 0).getTime(), // same day (today)
      new Date(2026, 11, 4, 23, 59, 0).getTime(), // yesterday near midnight
      new Date(2026, 11, 3, 0, 1, 0).getTime(), // 2 days ago just after midnight
      // gap on Dec 2
      new Date(2026, 11, 1, 15, 0, 0).getTime(),
    ];

    expect(studyStreak(dates, today)).toBe(3);
  });

  it('preserves active streak ending yesterday when user has not studied yet today', () => {
    const today = new Date(2026, 11, 5, 8, 30, 0).getTime();
    const dates = [
      new Date(2026, 11, 4, 14, 0, 0).getTime(),
      new Date(2026, 11, 3, 11, 0, 0).getTime(),
    ];

    expect(studyStreak(dates, today)).toBe(2);
  });

  it('ignores future timestamps and NaN', () => {
    const today = new Date(2026, 11, 5, 10, 0, 0).getTime();
    const tomorrow = new Date(2026, 11, 6, 10, 0, 0).getTime();
    expect(studyStreak([tomorrow, Number.NaN], today)).toBe(0);
    expect(studyStreak([today, tomorrow], today)).toBe(1);
  });
});

describe('topWrong', () => {
  it('returns top n most wrong existing questions sorted by timesWrong, rate, then order', () => {
    const q1 = makeQuestion('q1', 1);
    const q2 = makeQuestion('q2', 2);
    const q3 = makeQuestion('q3', 3);
    const q4 = makeQuestion('q4', 4);

    const states: ReviewState[] = [
      makeState('q1', 1, { timesSeen: 4, timesCorrect: 2, timesWrong: 2 }),
      makeState('q2', 1, { timesSeen: 3, timesCorrect: 1, timesWrong: 2 }), // higher error rate than q1 (2/3 vs 2/4)
      makeState('q3', 1, { timesSeen: 6, timesCorrect: 1, timesWrong: 5 }),
      makeState('q4', 3, { timesSeen: 2, timesCorrect: 2, timesWrong: 0 }), // 0 wrong -> excluded
      makeState('deleted-q', 1, { timesSeen: 10, timesCorrect: 0, timesWrong: 10 }), // deleted -> skipped
    ];

    const result = topWrong([q1, q2, q3, q4], states, 2);
    expect(result.map((r) => r.question.id)).toEqual(['q3', 'q2']);
    expect(result[0]?.timesWrong).toBe(5);
    expect(topWrong([q1, q2], states, 0)).toEqual([]);
  });
});

describe('todayCount', () => {
  it('counts only answers within local calendar day boundaries of today', () => {
    const today = new Date(2026, 11, 5, 14, 0, 0).getTime();
    const answers: Pick<AttemptAnswer, 'answeredAt'>[] = [
      { answeredAt: new Date(2026, 11, 4, 23, 59, 59, 999).getTime() }, // yesterday
      { answeredAt: new Date(2026, 11, 5, 0, 0, 0, 0).getTime() }, // today start
      { answeredAt: new Date(2026, 11, 5, 23, 59, 59, 999).getTime() }, // today end
      { answeredAt: new Date(2026, 11, 6, 0, 0, 0, 0).getTime() }, // tomorrow
    ];

    expect(todayCount(answers, today)).toBe(2);
    expect(todayCount([], today)).toBe(0);
  });
});

describe('recentExams', () => {
  it('filters finished exams, sorts newest first, limits count, and computes /10 score', () => {
    const makeExam = (
      id: string,
      startedAt: number,
      finishedAt: number | undefined,
      correct: number,
      total: number,
      mode: Attempt['mode'] = 'exam',
    ): Attempt => ({
      id,
      deckId: 'deck-1',
      mode,
      startedAt,
      finishedAt,
      total,
      correct,
      settings: { shuffleQuestions: true, shuffleOptions: true },
    });

    const attempts: Attempt[] = [
      makeExam('unfinished-exam', 1000, undefined, 0, 10),
      makeExam('practice-run', 1100, 1200, 8, 10, 'practice'),
      makeExam('e1', 1000, 2000, 7, 10),
      makeExam('e2', 3000, 4000, 9, 10),
      makeExam('e3', 5000, 6000, 5, 8),
    ];

    const list = recentExams(attempts, 2);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ attemptId: 'e3', score10: 6.3, correct: 5, total: 8 });
    expect(list[1]).toMatchObject({ attemptId: 'e2', score10: 9, correct: 9, total: 10 });
  });
});
