import { describe, expect, it } from 'vitest';
import { lines, tableLines } from '../testing/docLines';
import { parseQuestions } from './parseQuestions';

describe('parseQuestions — state machine', () => {
  it('P1: parses standard format with 3 questions and answer-line source', () => {
    const input = lines(`Câu 1: Thủ đô của Việt Nam là?
A. Hà Nội
B. Huế
C. Đà Nẵng
D. TP.HCM
Đáp án: A

Câu 2: 2 + 2 = ?
A. 3
B. 4
C. 5
D. 6
Đáp án: B

Câu 3: Sông nào chảy qua Hà Nội?
A. Sông Hương
B. Sông Hồng
C. Sông Hàn
D. Sông Tiền
Đáp án: B`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(3);
    expect(result.questions[0]).toMatchObject({
      sourceNumber: 1,
      text: 'Thủ đô của Việt Nam là?',
      correctLabels: ['A'],
      correctSource: 'answer-line',
    });
    expect(result.questions[0]?.options).toHaveLength(4);
    expect(result.questions[1]?.correctLabels).toEqual(['B']);
    expect(result.questions[2]?.correctLabels).toEqual(['B']);
    expect(result.stats).toEqual({
      lines: input.length,
      questions: 3,
      withAnswer: 3,
      needsReview: 0,
    });
  });

  it('P7: splits 4 inline options on the same line as question header', () => {
    const input = lines(`Câu 3: Màu của lá cây?   A. Đỏ    B. Xanh    C. Vàng    D. Tím
Đáp án: B`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]?.text).toBe('Màu của lá cây?');
    expect(result.questions[0]?.options.map((o) => `${o.label}:${o.text}`)).toEqual([
      'A:Đỏ',
      'B:Xanh',
      'C:Vàng',
      'D:Tím',
    ]);
    expect(result.questions[0]?.correctLabels).toEqual(['B']);
  });

  it('P12: joins multi-line question text and multi-line options', () => {
    const input = lines(`Câu 1: Cho đoạn văn sau:
"Trăm năm trong cõi người ta"
Tác giả là ai?
A. Nguyễn Du
tác giả Truyện Kiều
B. Nguyễn Trãi
C. Hồ Xuân Hương
D. Bà Huyện Thanh Quan
Đáp án: A`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]?.text).toBe(
      'Cho đoạn văn sau:\n"Trăm năm trong cõi người ta"\nTác giả là ai?',
    );
    expect(result.questions[0]?.options[0]?.text).toBe('Nguyễn Du\ntác giả Truyện Kiều');
  });

  it('P17: preserves multi-line explanation without bleeding into next question', () => {
    const input = lines(`Câu 1: 1 + 1 = ?
A. 1
B. 2
Đáp án: B
Giải thích: Phép cộng cơ bản.
Dòng giải thích thứ hai.

Câu 2: 2 + 3 = ?
A. 4
B. 5
Đáp án: B`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0]?.explanation).toBe('Phép cộng cơ bản.\nDòng giải thích thứ hai.');
    expect(result.questions[1]?.text).toBe('2 + 3 = ?');
    expect(result.questions[1]?.explanation).toBeUndefined();
  });

  it('P18: ignores title and intro lines before question 1', () => {
    const input = lines(`ĐỀ ÔN TẬP MÔN TIN HỌC
Thời gian: 45 phút
Hướng dẫn: Chọn một đáp án đúng nhất.

Câu 1: CPU là viết tắt của?
A. Central Processing Unit
B. Computer Personal Unit
Đáp án: A`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]?.sourceNumber).toBe(1);
    expect(result.questions[0]?.text).toBe('CPU là viết tắt của?');
  });

  it('P21: accepts lowercase option labels a) b) c) d) and normalizes to uppercase', () => {
    const input = lines(`Câu 1: Chọn chữ cái đầu?
a) Alpha
b) Beta
c) Gamma
d) Delta
Đáp án: A`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]?.options.map((o) => o.label)).toEqual(['A', 'B', 'C', 'D']);
    expect(result.questions[0]?.correctLabels).toEqual(['A']);
  });

  it('P23: parses English "Question 1: ... Answer: B" format', () => {
    const input = lines(`Question 1: Which planet is closest to the Sun?
A. Venus
B. Mercury
C. Earth
D. Mars
Answer: B`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]).toMatchObject({
      sourceNumber: 1,
      text: 'Which planet is closest to the Sun?',
      correctLabels: ['B'],
      correctSource: 'answer-line',
    });
  });

  it('P2: detects prefix star marker (*B.) and strips asterisk from text', () => {
    const input = lines(`Câu 2. 2 + 2 = ?
A. 3
*B. 4
C. 5
D. 6`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.correctLabels).toEqual(['B']);
    expect(result.questions[0]?.correctSource).toBe('star-marker');
    expect(result.questions[0]?.options[1]).toEqual({
      label: 'B',
      text: '4',
      lockPosition: false,
    });
  });

  it('P3: detects suffix star marker (B. 4 (*)) and strips marker from text', () => {
    const input = lines(`Câu 2. 2 + 2 = ?
A. 3
B. 4 (*)
C. 5
D. 6`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.correctLabels).toEqual(['B']);
    expect(result.questions[0]?.correctSource).toBe('star-marker');
    expect(result.questions[0]?.options[1]).toEqual({
      label: 'B',
      text: '4',
      lockPosition: false,
    });
  });

  it('P19: marks options matching LOCK_POSITION as lockPosition = true', () => {
    const input = lines(`Câu 1: Chọn đáp án đúng?
A. Ý một
B. Ý hai
C. Cả A và B đều đúng
D. Tất cả các đáp án trên
Đáp án: C`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.options.map((o) => o.lockPosition)).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });

  it('P13: keeps numbered items inside question text instead of splitting into new questions', () => {
    const input = lines(`Câu 1: Các nhận định sau đúng hay sai?
1. ý thứ nhất
2. ý thứ hai
A. Cả 1 và 2 đúng
B. Chỉ 1 đúng
C. Chỉ 2 đúng
D. Cả hai sai
Đáp án: A`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]?.text).toBe(
      'Các nhận định sau đúng hay sai?\n1. ý thứ nhất\n2. ý thứ hai',
    );
    expect(result.questions[0]?.options).toHaveLength(4);
  });

  it('P14: detects consecutive numbered questions without "Câu" prefix', () => {
    const input = lines(`1. Thủ đô của Việt Nam là?
A. Hà Nội
B. Huế
Đáp án: A
2. 2 + 2 = ?
A. 3
B. 4
Đáp án: B`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(2);
    expect(result.questions[0]?.sourceNumber).toBe(1);
    expect(result.questions[1]?.sourceNumber).toBe(2);

    const disabled = parseQuestions(input, { allowNumberedQuestions: false });
    expect(disabled.questions).toHaveLength(0);

    const gapped = lines(`1. Câu một?
A. 1
B. 2
3. Câu ba?
A. 3
B. 4`);
    const forced = parseQuestions(gapped, { allowNumberedQuestions: true });
    expect(forced.questions).toHaveLength(2);
    expect(forced.warnings.map((w) => w.code)).toContain('NUMBER_SEQUENCE_GAP');
  });

  it('P22: emits NUMBER_SEQUENCE_GAP document warning when question numbers skip', () => {
    const input = lines(`Câu 1: A?
A. 1
B. 2
Đáp án: A
Câu 2: B?
A. 1
B. 2
Đáp án: A
Câu 4: D?
A. 1
B. 2
Đáp án: B`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(3);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatchObject({
      code: 'NUMBER_SEQUENCE_GAP',
    });
  });

  it('P9: matches trailing text answer key to questions by sourceNumber', () => {
    const input = lines(`Câu 1: Một?
A. 1
B. 2
C. 3
D. 4
Câu 2: Hai?
A. 1
B. 2
C. 3
D. 4
Câu 3: Ba?
A. 1
B. 2
C. 3
D. 4
Câu 4: Bốn?
A. 1
B. 2
C. 3
D. 4

ĐÁP ÁN
1.A  2.C  3-B  4 D`);

    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(4);
    expect(result.questions.map((q) => q.correctLabels)).toEqual([['A'], ['C'], ['B'], ['D']]);
    expect(result.questions.every((q) => q.correctSource === 'answer-key')).toBe(true);
  });

  it('P10: matches trailing Word table answer key (inTable) to questions', () => {
    const body = lines(`Câu 1: Một?
A. 1
B. 2
C. 3
D. 4
Câu 2: Hai?
A. 1
B. 2
C. 3
D. 4
ĐÁP ÁN`);
    const keyTable = tableLines(
      [
        ['1', '2'],
        ['C', 'B'],
      ],
      body.length,
    );

    const result = parseQuestions([...body, ...keyTable]);
    expect(result.questions).toHaveLength(2);
    expect(result.questions.map((q) => q.correctLabels)).toEqual([['C'], ['B']]);
    expect(result.questions[0]?.correctSource).toBe('answer-key');
  });

  it('P15: prefers answer-line over answer-key and emits CONFLICTING_ANSWERS', () => {
    const input = lines(`Câu 1: 2 + 2 = ?
A. 3
B. 4
C. 5
Đáp án: B

ĐÁP ÁN
1.C`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.correctLabels).toEqual(['B']);
    expect(result.questions[0]?.correctSource).toBe('answer-line');
    expect(result.questions[0]?.warnings).toContain('CONFLICTING_ANSWERS');
    expect(result.stats.needsReview).toBe(1);
  });

  it('P16: emits ANSWER_LABEL_NOT_FOUND when answer label does not exist in options', () => {
    const input = lines(`Câu 1: Chọn?
A. 1
B. 2
C. 3
D. 4
Đáp án: E`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.warnings).toContain('ANSWER_LABEL_NOT_FOUND');
    expect(result.stats.needsReview).toBe(1);
  });

  it('P4: infers correct answer when one option label is bold', () => {
    const input = lines(`Câu 1: 2 + 2 = ?
A. 3
**B.** 4
C. 5
D. 6`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.correctLabels).toEqual(['B']);
    expect(result.questions[0]?.correctSource).toBe('formatting');
    expect(result.stats.needsReview).toBe(0);

    const disabled = parseQuestions(input, { useFormatting: false });
    expect(disabled.questions[0]?.correctLabels).toEqual([]);
  });

  it('P5: ignores all-bold labels and selects red-colored option', () => {
    const input = lines(`Câu 1: 2 + 2 = ?
**A.** 3
**[[red]]B.[[/]]** [[red]]4[[/]]
**C.** 5
**D.** 6`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.correctLabels).toEqual(['B']);
    expect(result.questions[0]?.correctSource).toBe('formatting');
  });

  it('P6: does not pick an answer when all labels are bold and no other signal exists', () => {
    const input = lines(`Câu 1: 2 + 2 = ?
**A.** 3
**B.** 4
**C.** 5
**D.** 6`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.correctLabels).toEqual([]);
    expect(result.questions[0]?.correctSource).toBeUndefined();
    expect(result.questions[0]?.warnings).toContain('NO_CORRECT_ANSWER');
    expect(result.stats.needsReview).toBe(1);
    expect(result.stats.withAnswer).toBe(0);
  });

  it('flags needsReview when 2 options are red in a document where most questions mark only 1', () => {
    const input = lines(`Câu 1: Một?
A. 1
[[red]]B. 2[[/]]
C. 3
Câu 2: Hai?
[[red]]A. 1[[/]]
B. 2
C. 3
Câu 3: Ba?
A. 1
B. 2
[[red]]C. 3[[/]]
Câu 4: Bốn?
[[red]]A. 1[[/]]
B. 2
[[red]]C. 3[[/]]`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.correctLabels).toEqual(['B']);
    expect(result.questions[1]?.correctLabels).toEqual(['A']);
    expect(result.questions[2]?.correctLabels).toEqual(['C']);
    expect(result.questions[3]?.warnings).toContain('AMBIGUOUS_FORMATTING');
    expect(result.stats.needsReview).toBe(1);
  });

  it('P8: parses 2 inline options per line across 2 lines into 4 options', () => {
    const input = lines(`Câu 1: Chọn thành phố ở Việt Nam?
A. Hà Nội   B. Huế
C. Đà Nẵng   D. TP.HCM
Đáp án: A`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.options.map((o) => `${o.label}:${o.text}`)).toEqual([
      'A:Hà Nội',
      'B:Huế',
      'C:Đà Nẵng',
      'D:TP.HCM',
    ]);
  });

  it('P11: sets type "multi" when answer line or star markers specify multiple answers', () => {
    const input = lines(`Câu 1: Số nguyên tố?
A. 2
B. 4
C. 5
D. 6
Đáp án: A, C

Câu 2: Chọn nhiều bằng dấu sao?
*A. Đúng 1
B. Sai
*C. Đúng 2
D. Sai 2`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.type).toBe('multi');
    expect(result.questions[0]?.correctLabels).toEqual(['A', 'C']);
    expect(result.questions[1]?.type).toBe('multi');
    expect(result.questions[1]?.correctLabels).toEqual(['A', 'C']);
    expect(result.questions[1]?.correctSource).toBe('star-marker');
  });

  it('P20: parses NFD Vietnamese text with non-breaking spaces end-to-end', () => {
    const input = lines(
      'Ca\u0302u\u00A01:\u00A0Thu\u0309\u00A0\u0111o\u0302?\nA.\u00A0Ha\u0300\u00A0No\u0323\u0302i\nB.\u00A0Hue\u0302\u0301\n\u0110a\u0301p\u00A0a\u0301n:\u00A0A',
    );
    const result = parseQuestions(input);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]).toMatchObject({
      sourceNumber: 1,
      text: 'Thủ đô?',
      correctLabels: ['A'],
      type: 'single',
    });
  });

  it('emits TOO_FEW_OPTIONS and DUPLICATE_LABEL warnings during validation', () => {
    const input = lines(`Câu 1: Thiếu đáp án?
A. Chỉ một đáp án
Đáp án: A

Câu 2: Trùng nhãn B?
A. 1
B. 2
B. 2 bản sao
C. 3
Đáp án: C`);

    const result = parseQuestions(input);
    expect(result.questions[0]?.warnings).toContain('TOO_FEW_OPTIONS');
    expect(result.questions[1]?.warnings).toContain('DUPLICATE_LABEL');
    expect(result.stats).toEqual({
      lines: input.length,
      questions: 2,
      withAnswer: 2,
      needsReview: 1,
    });
  });

  it('P24: parses 500 generated questions in under 1 second', () => {
    const blocks: string[] = [];
    for (let i = 1; i <= 500; i++) {
      const answer = ['A', 'B', 'C', 'D'][i % 4]!;
      blocks.push(
        `Câu ${i}: Nội dung câu hỏi số ${i} với văn bản tiếng Việt?\nA. Đáp án A ${i}\nB. Đáp án B ${i}\nC. Đáp án C ${i}\nD. Đáp án D ${i}\nĐáp án: ${answer}`,
      );
    }
    const input = lines(blocks.join('\n\n'));

    const start = performance.now();
    const result = parseQuestions(input);
    const elapsedMs = performance.now() - start;

    expect(result.questions).toHaveLength(500);
    expect(result.stats.withAnswer).toBe(500);
    expect(result.stats.needsReview).toBe(0);
    expect(elapsedMs).toBeLessThan(1000);
  });
});

describe('parseQuestions — review fixes (Phase 1)', () => {
  const parse = (src: string) => parseQuestions(lines(src)).questions;

  it('R-1.1: reads answer lines with trailing text, brackets, "là" and next-line answers', () => {
    const cases: [string, string][] = [
      ['Đáp án: A. Hà Nội', 'A'],
      ['Đáp án: (B)', 'B'],
      ['Đáp án đúng là B', 'B'],
      ['Đáp án:\nB', 'B'],
    ];
    for (const [answer, expected] of cases) {
      const [q] = parse(`Câu 1: Thủ đô?\nA. Hà Nội\nB. Huế\n${answer}`);
      expect(q?.correctLabels, answer).toEqual([expected]);
      expect(q?.options[1]?.text, answer).toBe('Huế');
    }
  });

  it('R-1.1: an unreadable answer line is not glued onto the last option', () => {
    const [q] = parse('Câu 1: X?\nA. 1\nB. 2\nĐáp án: 3');
    expect(q?.options[1]?.text).toBe('2');
    expect(q?.warnings).toContain('NO_CORRECT_ANSWER');
  });

  it('R-1.2: numbered instructions before the first question are not questions', () => {
    const qs = parse(
      'ĐỀ THI\n1. Thời gian 45 phút\n2. Không dùng tài liệu\nCâu 1: X?\nA. 1\nB. 2\nĐáp án: B',
    );
    expect(qs).toHaveLength(1);
    expect(qs[0]?.text).toBe('X?');
  });

  it('R-1.3: splits inline options without a space after the dot', () => {
    const [q] = parse('Câu 1: X?\nA.Hà Nội B.Huế C.Vinh D.Hội An\nĐáp án: A');
    expect(q?.options.map((o) => o.text)).toEqual(['Hà Nội', 'Huế', 'Vinh', 'Hội An']);
  });

  it('R-1.4: reads lowercase and compact answer keys', () => {
    for (const key of ['1.a 2.b', '1A2B']) {
      const qs = parse(`Câu 1: X?\nA. 1\nB. 2\nCâu 2: Y?\nA. 1\nB. 2\nĐÁP ÁN\n${key}`);
      expect(
        qs.map((q) => q.correctLabels),
        key,
      ).toEqual([['A'], ['B']]);
      expect(qs[1]?.options[1]?.text, key).toBe('2');
    }
  });

  it('R-1.5: a section heading ends the current question', () => {
    const qs = parse('Câu 1: X?\n*A. 1\nB. 2\nPHẦN II. TỰ LUẬN\nCâu 2: Y?\nA. 3\nB. 4\nĐáp án: A');
    expect(qs[0]?.options[1]?.text).toBe('2');
    expect(qs).toHaveLength(2);
  });
});
