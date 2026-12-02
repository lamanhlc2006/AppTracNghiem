import { describe, expect, it } from 'vitest';
import type { Question } from '../db/types';
import { buildExamQueue, buildPracticeQueue } from './session';

function makeQuestion(id: string, order: number, needsReview: 0 | 1 = 0): Question {
  return {
    id,
    deckId: 'deck-1',
    order,
    text: `Câu ${order}`,
    options: [
      { id: `${id}-a`, text: 'A' },
      { id: `${id}-b`, text: 'B' },
    ],
    correctOptionIds: [`${id}-a`],
    type: 'single',
    bookmarked: 0,
    needsReview,
    createdAt: 1000,
    updatedAt: 1000,
  };
}

describe('buildPracticeQueue', () => {
  it('excludes needsReview questions and preserves order when shuffle is false', () => {
    const questions = [
      makeQuestion('q3', 3, 0),
      makeQuestion('q1', 1, 0),
      makeQuestion('q2', 2, 1), // excluded
      makeQuestion('q4', 4, 0),
    ];

    expect(buildPracticeQueue(questions, { shuffle: false, seed: 1 })).toEqual(['q1', 'q3', 'q4']);
  });

  it('applies 1-based range before filtering needsReview', () => {
    const questions = [
      makeQuestion('q1', 1, 0),
      makeQuestion('q2', 2, 1),
      makeQuestion('q3', 3, 0),
      makeQuestion('q4', 4, 0),
    ];

    expect(buildPracticeQueue(questions, { range: [2, 4], shuffle: false, seed: 1 })).toEqual([
      'q3',
      'q4',
    ]);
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
      makeQuestion('q1', 1, 0),
      makeQuestion('q2', 2, 1), // excluded
      makeQuestion('q3', 3, 0),
      makeQuestion('q4', 4, 0),
      makeQuestion('q5', 5, 0),
      makeQuestion('q6', 6, 0),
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

    // Respects non-shuffled slice when shuffle is false
    expect(buildExamQueue(questions, { count: 2, shuffle: false, seed: 1 })).toEqual(['q1', 'q3']);
    expect(buildExamQueue(questions, { count: 0, shuffle: true, seed: 1 })).toEqual([]);
  });
});
