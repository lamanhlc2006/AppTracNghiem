import { describe, expect, it } from 'vitest';
import { formatDate } from './date';

describe('formatDate', () => {
  it('formats epoch ms to DD/MM/YYYY with zero-padded day and month', () => {
    const ts = new Date(2026, 11, 2, 15, 30, 0).getTime(); // Dec 2, 2026 local
    expect(formatDate(ts)).toBe('02/12/2026');

    const jan = new Date(2026, 0, 5, 8, 0, 0).getTime(); // Jan 5, 2026 local
    expect(formatDate(jan)).toBe('05/01/2026');
  });
});
