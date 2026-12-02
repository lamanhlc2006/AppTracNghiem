import { describe, expect, it } from 'vitest';
import {
  ANSWER_KEY_HEADER,
  ANSWER_KEY_PAIR,
  ANSWER_LINE,
  EXPLANATION_LINE,
  INLINE_OPTION,
  LOCK_POSITION,
  NUMBERED_START,
  OPTION_START,
  QUESTION_START,
  STAR_SUFFIX,
} from './patterns';

describe('parser regex patterns', () => {
  it('QUESTION_START matches question headers and rejects non-questions', () => {
    const matches = [
      ['Câu 1: Thủ đô của Việt Nam là?', '1', 'Thủ đô của Việt Nam là?'],
      ['Cau 12 - Chọn đáp án đúng', '12', 'Chọn đáp án đúng'],
      ['Question 3. What is 2+2?', '3', 'What is 2+2?'],
      ['Q4) Pick one', '4', 'Pick one'],
    ] as const;

    for (const [input, num, text] of matches) {
      const m = QUESTION_START.exec(input);
      expect(m, input).not.toBeNull();
      expect(m?.[1]).toBe(num);
      expect(m?.[2]).toBe(text);
    }

    expect(QUESTION_START.test('Quá trình quang hợp diễn ra ở đâu?')).toBe(false);
    expect(QUESTION_START.test('Câu hỏi ôn tập chương 1')).toBe(false);
  });

  it('NUMBERED_START matches numbered lines and rejects invalid ones', () => {
    const matches = [
      ['1. Thủ đô là?', '1', 'Thủ đô là?'],
      [' 2) Kết quả của phép tính?', '2', 'Kết quả của phép tính?'],
      ['10. Chọn ý đúng', '10', 'Chọn ý đúng'],
    ] as const;

    for (const [input, num, text] of matches) {
      const m = NUMBERED_START.exec(input);
      expect(m, input).not.toBeNull();
      expect(m?.[1]).toBe(num);
      expect(m?.[2]).toBe(text);
    }

    expect(NUMBERED_START.test('1.A')).toBe(false);
    expect(NUMBERED_START.test('2026 là năm gì?')).toBe(false);
  });

  it('OPTION_START matches option lines and rejects normal sentences', () => {
    const matches = [
      ['A. Hà Nội', undefined, 'A', 'Hà Nội'],
      ['*B. 4', '*', 'B', '4'],
      ['c) Đà Nẵng', undefined, 'c', 'Đà Nẵng'],
      ['D: TP.HCM', undefined, 'D', 'TP.HCM'],
    ] as const;

    for (const [input, star, label, text] of matches) {
      const m = OPTION_START.exec(input);
      expect(m, input).not.toBeNull();
      expect(m?.[1]).toBe(star);
      expect(m?.[2]).toBe(label);
      expect(m?.[3]).toBe(text);
    }

    expect(OPTION_START.test('A và B đều đúng')).toBe(false);
    expect(OPTION_START.test('I. Phần mở đầu')).toBe(false);
  });

  it('INLINE_OPTION finds multiple inline option markers using matchAll', () => {
    const line1 = [...'A. Đỏ  B. Xanh  C. Vàng  D. Tím'.matchAll(INLINE_OPTION)].map((m) => m[2]);
    expect(line1).toEqual(['A', 'B', 'C', 'D']);

    const line2 = [...'Câu 3: Màu lá? A. Đỏ  *B. Xanh'.matchAll(INLINE_OPTION)].map((m) => [
      m[1],
      m[2],
    ]);
    expect(line2).toEqual([
      [undefined, 'A'],
      ['*', 'B'],
    ]);

    const line3 = [...'C) 10  D) 20'.matchAll(INLINE_OPTION)].map((m) => m[2]);
    expect(line3).toEqual(['C', 'D']);

    expect([...'Không có nhãn nào ở đây'.matchAll(INLINE_OPTION)]).toHaveLength(0);
    expect([...'Chữ A.không cách'.matchAll(INLINE_OPTION)]).toHaveLength(0);
  });

  it('ANSWER_LINE matches single and multi answer lines and rejects others', () => {
    expect(ANSWER_LINE.exec('Đáp án: A')?.[1]).toBe('A');
    expect(ANSWER_LINE.exec('ĐA: B.')?.[1]).toBe('B');
    expect(ANSWER_LINE.exec('Answer: A, C')?.[1]).toBe('A, C');
    expect(ANSWER_LINE.exec('Chọn A và D')?.[1]).toBe('A và D');

    expect(ANSWER_LINE.test('Đáp án: Tất cả đều đúng')).toBe(false);
    expect(ANSWER_LINE.test('Đáp án của câu này là gì?')).toBe(false);
  });

  it('EXPLANATION_LINE matches explanation prefixes and rejects unrelated text', () => {
    expect(EXPLANATION_LINE.exec('Giải thích: Vì 2 + 2 = 4')?.[1]).toBe('Vì 2 + 2 = 4');
    expect(EXPLANATION_LINE.exec('Lời giải - Áp dụng định lý')?.[1]).toBe('Áp dụng định lý');
    expect(EXPLANATION_LINE.exec('Explanation: Correct by definition')?.[1]).toBe(
      'Correct by definition',
    );

    expect(EXPLANATION_LINE.test('Câu 1: Giải thích hiện tượng')).toBe(false);
    expect(EXPLANATION_LINE.test('A. Lời giải đúng')).toBe(false);
  });

  it('ANSWER_KEY_HEADER matches key table headers and rejects answer lines', () => {
    expect(ANSWER_KEY_HEADER.test('ĐÁP ÁN')).toBe(true);
    expect(ANSWER_KEY_HEADER.test('Bảng đáp án:')).toBe(true);
    expect(ANSWER_KEY_HEADER.test('Answer Key')).toBe(true);

    expect(ANSWER_KEY_HEADER.test('Đáp án: A')).toBe(false);
    expect(ANSWER_KEY_HEADER.test('Bảng đáp án chi tiết câu 1')).toBe(false);
  });

  it('ANSWER_KEY_PAIR extracts pairs using matchAll and rejects non-pairs', () => {
    const pairs1 = [...'1.A  2.C  3-B  4 D  5A'.matchAll(ANSWER_KEY_PAIR)].map((m) => [m[1], m[2]]);
    expect(pairs1).toEqual([
      ['1', 'A'],
      ['2', 'C'],
      ['3', 'B'],
      ['4', 'D'],
      ['5', 'A'],
    ]);

    const pairs2 = [...'10:H  11)E'.matchAll(ANSWER_KEY_PAIR)].map((m) => [m[1], m[2]]);
    expect(pairs2).toEqual([
      ['10', 'H'],
      ['11', 'E'],
    ]);

    const pairs3 = [...'12-F'.matchAll(ANSWER_KEY_PAIR)].map((m) => [m[1], m[2]]);
    expect(pairs3).toEqual([['12', 'F']]);

    expect([...'1.Z  2.I'.matchAll(ANSWER_KEY_PAIR)]).toHaveLength(0);
    expect([...'Câu một đáp án A'.matchAll(ANSWER_KEY_PAIR)]).toHaveLength(0);
  });

  it('STAR_SUFFIX matches trailing star markers and rejects normal text', () => {
    expect(STAR_SUFFIX.test('4 (*)')).toBe(true);
    expect(STAR_SUFFIX.test('Hà Nội (*)')).toBe(true);
    expect(STAR_SUFFIX.test('Đáp án đúng *')).toBe(true);

    expect(STAR_SUFFIX.test('*B. 4')).toBe(false);
    expect(STAR_SUFFIX.test('a*b')).toBe(false);
  });

  it('LOCK_POSITION matches fixed-position option texts and rejects regular options', () => {
    expect(LOCK_POSITION.test('Tất cả các đáp án trên đều đúng')).toBe(true);
    expect(LOCK_POSITION.test('Cả A và B đều đúng')).toBe(true);
    expect(LOCK_POSITION.test('Không có phương án nào đúng')).toBe(true);
    expect(LOCK_POSITION.test('All of the above')).toBe(true);

    expect(LOCK_POSITION.test('Hà Nội')).toBe(false);
    expect(LOCK_POSITION.test('A và B là hai điểm')).toBe(false);
  });
});
