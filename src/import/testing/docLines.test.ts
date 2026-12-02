import { describe, expect, it } from 'vitest';
import { lines, tableLines } from './docLines';

describe('lines', () => {
  it('parses bold prefix run as in **B.** 4', () => {
    const res = lines('**B.** 4');
    expect(res).toHaveLength(1);
    expect(res[0]).toEqual({
      text: 'B. 4',
      runs: [{ text: 'B.', bold: true }, { text: ' 4' }],
      source: 'text',
      index: 0,
    });
  });

  it('supports underline, red color, and yellow highlight markup', () => {
    const res = lines('__A.__ 1\n[[red]]C. 3[[/]]\n[[hl]]D. 4[[/]]');
    expect(res).toHaveLength(3);
    expect(res[0]?.runs).toEqual([{ text: 'A.', underline: true }, { text: ' 1' }]);
    expect(res[1]?.runs).toEqual([{ text: 'C. 3', color: 'FF0000' }]);
    expect(res[2]?.runs).toEqual([{ text: 'D. 4', highlight: 'yellow' }]);
    expect(res.map((l) => l.index)).toEqual([0, 1, 2]);
  });

  it('does not treat single-star markers as bold markup', () => {
    const res = lines('*B. 4\nC. 5 (*)');
    expect(res[0]?.text).toBe('*B. 4');
    expect(res[0]?.runs).toEqual([{ text: '*B. 4' }]);
    expect(res[1]?.text).toBe('C. 5 (*)');
  });

  it('handles empty lines and nested markers', () => {
    const res = lines('**[[red]]B. 4[[/]]**\n');
    expect(res).toHaveLength(2);
    expect(res[0]?.runs).toEqual([{ text: 'B. 4', bold: true, color: 'FF0000' }]);
    expect(res[1]?.text).toBe('');
    expect(res[1]?.runs).toEqual([]);
  });
});

describe('tableLines', () => {
  it('creates DocLine per cell with inTable coordinates and sequential index', () => {
    const res = tableLines(
      [
        ['1', '2'],
        ['A', 'C'],
      ],
      10,
    );
    expect(res).toHaveLength(4);
    expect(res[0]).toMatchObject({ text: '1', index: 10, inTable: { row: 0, col: 0 } });
    expect(res[1]).toMatchObject({ text: '2', index: 11, inTable: { row: 0, col: 1 } });
    expect(res[2]).toMatchObject({ text: 'A', index: 12, inTable: { row: 1, col: 0 } });
    expect(res[3]).toMatchObject({ text: 'C', index: 13, inTable: { row: 1, col: 1 } });
  });
});
