import { describe, expect, it } from 'vitest';
import type { TextRun } from '../types';
import { detectByFormatting, resolveDocumentFormatting } from './detectCorrect';

function makeOpt(
  labelRuns: TextRun[],
  textRuns: TextRun[],
): { labelRuns: TextRun[]; textRuns: TextRun[] } {
  return { labelRuns, textRuns };
}

describe('detectByFormatting', () => {
  it('P4: detects bold label on one option when others are plain', () => {
    const res = detectByFormatting([
      makeOpt([{ text: 'A.' }], [{ text: ' 3' }]),
      makeOpt([{ text: 'B.', bold: true }], [{ text: ' 4' }]),
      makeOpt([{ text: 'C.' }], [{ text: ' 5' }]),
      makeOpt([{ text: 'D.' }], [{ text: ' 6' }]),
    ]);
    expect(res).toEqual({ labels: ['B'], feature: 'bold', ambiguous: false });
  });

  it('P5: ignores bold when all labels are bold and selects red option', () => {
    const res = detectByFormatting([
      makeOpt([{ text: 'A.', bold: true }], [{ text: ' 3' }]),
      makeOpt([{ text: 'B.', bold: true, color: 'FF0000' }], [{ text: ' 4', color: 'FF0000' }]),
      makeOpt([{ text: 'C.', bold: true }], [{ text: ' 5' }]),
      makeOpt([{ text: 'D.', bold: true }], [{ text: ' 6' }]),
    ]);
    expect(res).toEqual({ labels: ['B'], feature: 'color', ambiguous: false });
  });

  it('P6: returns empty without ambiguity when all labels are bold and no other signal exists', () => {
    const res = detectByFormatting([
      makeOpt([{ text: 'A.', bold: true }], [{ text: ' 3' }]),
      makeOpt([{ text: 'B.', bold: true }], [{ text: ' 4' }]),
      makeOpt([{ text: 'C.', bold: true }], [{ text: ' 5' }]),
      makeOpt([{ text: 'D.', bold: true }], [{ text: ' 6' }]),
    ]);
    expect(res).toEqual({ labels: [], ambiguous: false });
  });

  it('marks conflicting features across options as ambiguous', () => {
    const res = detectByFormatting([
      makeOpt([{ text: 'A.', bold: true }], [{ text: ' 3' }]),
      makeOpt([{ text: 'B.', underline: true }], [{ text: ' 4' }]),
      makeOpt([{ text: 'C.' }], [{ text: ' 5' }]),
    ]);
    expect(res).toEqual({ labels: [], ambiguous: true });
  });

  it('detects distinct non-red color compared to majority', () => {
    const res = detectByFormatting([
      makeOpt([{ text: 'A.' }], [{ text: ' 3' }]),
      makeOpt([{ text: 'B.' }], [{ text: ' 4', color: '0000FF' }]),
      makeOpt([{ text: 'C.' }], [{ text: ' 5' }]),
    ]);
    expect(res).toEqual({ labels: ['B'], feature: 'color', ambiguous: false });
  });
});

describe('resolveDocumentFormatting', () => {
  it('flags a question with 2 red options as ambiguous when > 70% have 1 red option', () => {
    const resolved = resolveDocumentFormatting([
      { labels: ['B'], feature: 'color', ambiguous: false },
      { labels: ['A'], feature: 'color', ambiguous: false },
      { labels: ['C'], feature: 'color', ambiguous: false },
      { labels: ['A', 'D'], feature: 'color', ambiguous: false },
    ]);
    expect(resolved[0]).toEqual({ labels: ['B'], feature: 'color', ambiguous: false });
    expect(resolved[3]).toEqual({ labels: [], ambiguous: true });
  });
});
