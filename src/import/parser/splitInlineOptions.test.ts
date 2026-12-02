import { describe, expect, it } from 'vitest';
import { splitInlineOptions } from './splitInlineOptions';

describe('splitInlineOptions', () => {
  it('P7: splits 4 inline options and preserves text before A', () => {
    const res = splitInlineOptions(
      'Câu 3: Màu của lá cây?   A. Đỏ    B. Xanh    C. Vàng    D. Tím',
    );
    expect(res).toEqual({
      before: 'Câu 3: Màu của lá cây?',
      options: [
        { label: 'A', text: 'Đỏ', star: false },
        { label: 'B', text: 'Xanh', star: false },
        { label: 'C', text: 'Vàng', star: false },
        { label: 'D', text: 'Tím', star: false },
      ],
    });
  });

  it('P8: splits 2 options per line using startLabel for second line', () => {
    const line1 = splitInlineOptions('A. Hà Nội    B. Huế', 'A');
    const line2 = splitInlineOptions('C. Đà Nẵng    D. TP.HCM', 'C');

    expect(line1).toEqual({
      before: '',
      options: [
        { label: 'A', text: 'Hà Nội', star: false },
        { label: 'B', text: 'Huế', star: false },
      ],
    });
    expect(line2).toEqual({
      before: '',
      options: [
        { label: 'C', text: 'Đà Nẵng', star: false },
        { label: 'D', text: 'TP.HCM', star: false },
      ],
    });
  });

  it('does not split when only a single label is present ("A. Lincoln là ai?")', () => {
    expect(splitInlineOptions('A. Lincoln là ai?')).toBeNull();
  });

  it('does not split non-consecutive labels like A and C without B', () => {
    expect(splitInlineOptions('So sánh A. và C. trong hình')).toBeNull();
  });

  it('recognizes prefix and suffix star markers on inline options', () => {
    const res = splitInlineOptions('A. 3   *B. 4   C. 5 (*)   D. 6');
    expect(res?.options).toEqual([
      { label: 'A', text: '3', star: false },
      { label: 'B', text: '4', star: true },
      { label: 'C', text: '5', star: true },
      { label: 'D', text: '6', star: false },
    ]);
  });
});
