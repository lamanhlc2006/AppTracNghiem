import { describe, expect, it } from 'vitest';
import { lines, tableLines } from '../testing/docLines';
import { extractAnswerKey } from './answerKey';

describe('extractAnswerKey', () => {
  it('P9: extracts text answer key pairs after header and marks consumed indexes', () => {
    const doc = lines(`Câu 1: A?
A. 1
B. 2

ĐÁP ÁN
1.A  2.C  3-B  4 D`);

    const res = extractAnswerKey(doc);
    expect([...res.key.entries()]).toEqual([
      [1, ['A']],
      [2, ['C']],
      [3, ['B']],
      [4, ['D']],
    ]);
    expect(res.consumedIndexes).toEqual(new Set([4, 5]));
  });

  it('P10: extracts horizontal Word table (row of numbers + row of letters)', () => {
    const header = lines('Bảng đáp án:');
    const table = tableLines(
      [
        ['1', '2', '3', '4'],
        ['A', 'C', 'B', 'D'],
      ],
      header.length,
    );
    const doc = [...header, ...table];

    const res = extractAnswerKey(doc);
    expect([...res.key.entries()]).toEqual([
      [1, ['A']],
      [2, ['C']],
      [3, ['B']],
      [4, ['D']],
    ]);
    expect(res.consumedIndexes.size).toBe(doc.length);
  });

  it('P10: extracts compact "1A" cells inside a table even without header', () => {
    const doc = [
      ...lines('Câu 1: Test?\nA. 1\nB. 2'),
      ...tableLines([['1A', '2C', '3B', '4D']], 3),
    ];

    const res = extractAnswerKey(doc);
    expect([...res.key.entries()]).toEqual([
      [1, ['A']],
      [2, ['C']],
      [3, ['B']],
      [4, ['D']],
    ]);
    expect(res.consumedIndexes).toEqual(new Set([3, 4, 5, 6]));
  });

  it('ignores ANSWER_KEY_HEADER if followed by normal questions', () => {
    const doc = lines(`Đáp án
Câu 1: Nội dung?
A. 1
B. 2`);
    const res = extractAnswerKey(doc);
    expect(res.key.size).toBe(0);
    expect(res.consumedIndexes.size).toBe(0);
  });
});
