import { describe, expect, it } from 'vitest';
import { formatPercent, stripDiacritics } from './format';

describe('formatPercent', () => {
  it('rounds ratio to nearest integer percentage', () => {
    expect(formatPercent(0.756)).toBe('76%');
    expect(formatPercent(0.754)).toBe('75%');
  });

  it('handles 0, 1, and non-finite values', () => {
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(1)).toBe('100%');
    expect(formatPercent(Number.NaN)).toBe('0%');
  });
});

describe('stripDiacritics', () => {
  it('normalizes Vietnamese accents and đ/Đ to ASCII lowercase', () => {
    expect(stripDiacritics('Thủ đô Đồng Bằng Sông Cửu Long')).toBe(
      'thu do dong bang song cuu long',
    );
  });
});
