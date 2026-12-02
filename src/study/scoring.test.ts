import { describe, expect, it } from 'vitest';
import { isAnswerCorrect } from './scoring';

describe('isAnswerCorrect', () => {
  it('scores single-choice questions correctly', () => {
    const q = { correctOptionIds: ['opt-b'] };
    expect(isAnswerCorrect(q, ['opt-b'])).toBe(true);
    expect(isAnswerCorrect(q, ['opt-a'])).toBe(false);
    expect(isAnswerCorrect(q, [])).toBe(false);
    expect(isAnswerCorrect(q, ['opt-a', 'opt-b'])).toBe(false);
  });

  it('scores multi-choice questions requiring exact match regardless of order', () => {
    const q = { correctOptionIds: ['opt-a', 'opt-c'] };
    expect(isAnswerCorrect(q, ['opt-a', 'opt-c'])).toBe(true);
    expect(isAnswerCorrect(q, ['opt-c', 'opt-a'])).toBe(true);
    // Missing one
    expect(isAnswerCorrect(q, ['opt-a'])).toBe(false);
    // Extra wrong option
    expect(isAnswerCorrect(q, ['opt-a', 'opt-b', 'opt-c'])).toBe(false);
    // Duplicate ID must not pass as 2 distinct answers
    expect(isAnswerCorrect(q, ['opt-a', 'opt-a'])).toBe(false);
    // Empty
    expect(isAnswerCorrect(q, [])).toBe(false);
  });

  it('returns false when question has no correctOptionIds', () => {
    expect(isAnswerCorrect({ correctOptionIds: [] }, [])).toBe(false);
  });
});
