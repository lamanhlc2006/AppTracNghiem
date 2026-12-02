import { describe, expect, it } from 'vitest';
import { lines } from '../testing/docLines';
import { normalizeLines, normalizeText } from './normalize';

describe('normalizeText', () => {
  it('P20: normalizes NFD Vietnamese text and special spaces', () => {
    const nfdWithNbsp =
      'Ca\u0302u\u00A01:\u2007Thu\u0309\u202F\u0111o\u0302\u00A0  Vie\u0323\u0302t\u00A0Nam  ';
    const normalized = normalizeText(nfdWithNbsp);
    expect(normalized).toBe('Câu 1: Thủ đô Việt Nam');
    expect(normalized).toBe(normalized.normalize('NFC'));
  });

  it('collapses multiple spaces and trims edges', () => {
    expect(normalizeText('   A.   Hà   Nội\t\t ')).toBe('A. Hà Nội');
    expect(normalizeText(' \u00A0\u2007\u202F ')).toBe('');
  });
});

describe('normalizeLines', () => {
  it('P20: normalizes runs while keeping spaces between runs intact', () => {
    const input = lines('**B.**\u00A0  4\nCa\u0302u\u00A01:\u202FTe\u0302n');
    const out = normalizeLines(input);
    expect(out).toHaveLength(2);
    expect(out[0]?.text).toBe('B. 4');
    expect(out[0]?.runs).toEqual([{ text: 'B.', bold: true }, { text: ' 4' }]);
    expect(out[1]?.text).toBe('Câu 1: Tên');
  });

  it('drops empty and whitespace-only lines while preserving original index', () => {
    const input = lines('Câu 1: A\n\n   \u00A0\u202F  \nA. Một\n\nB. Hai');
    const out = normalizeLines(input);
    expect(out.map((l) => ({ index: l.index, text: l.text }))).toEqual([
      { index: 0, text: 'Câu 1: A' },
      { index: 3, text: 'A. Một' },
      { index: 5, text: 'B. Hai' },
    ]);
  });
});
