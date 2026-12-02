import { describe, expect, it } from 'vitest';
import type { QuestionOption } from '../db/types';
import { arrangeOptions, createRng, deriveQuestionSeed, shuffle } from './shuffle';

describe('shuffle & arrangeOptions', () => {
  it('produces identical sequence for the same seed', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const first = shuffle(items, createRng(12345));
    const second = shuffle(items, createRng(12345));
    const different = shuffle(items, createRng(99999));

    expect(first).toEqual(second);
    expect(first).not.toEqual(different);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); // input untouched
  });

  it('keeps lockPosition options at their original positions and reassigns A..D labels', () => {
    const options: QuestionOption[] = [
      { id: '1', text: 'Một' },
      { id: '2', text: 'Hai' },
      { id: '3', text: 'Ba' },
      { id: '4', text: 'Tất cả đều đúng', lockPosition: true },
    ];

    for (let seed = 1; seed <= 20; seed++) {
      const arranged = arrangeOptions(options, createRng(seed), true);
      expect(arranged).toHaveLength(4);
      expect(arranged.map((a) => a.displayLabel)).toEqual(['A', 'B', 'C', 'D']);
      expect(arranged[3]?.option.id).toBe('4');
      expect(arranged[3]?.displayLabel).toBe('D');
    }
  });

  it('preserves original order when enabled is false and derives deterministic question seeds', () => {
    const options: QuestionOption[] = [
      { id: '1', text: 'A' },
      { id: '2', text: 'B' },
    ];
    const arranged = arrangeOptions(options, createRng(42), false);
    expect(arranged.map((a) => `${a.displayLabel}:${a.option.id}`)).toEqual(['A:1', 'B:2']);

    expect(deriveQuestionSeed(100, 0)).toBe(deriveQuestionSeed(100, 0));
    expect(deriveQuestionSeed(100, 0)).not.toBe(deriveQuestionSeed(100, 1));
  });
});
