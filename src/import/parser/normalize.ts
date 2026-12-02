import type { DocLine, TextRun } from '../types';

const SPECIAL_SPACES_RE = /[\u00A0\u2007\u202F\t\r\n]+/g;
const MULTI_SPACE_RE = / {2,}/g;

function normalizeSpacesPreserveEdges(s: string): string {
  return s.normalize('NFC').replace(SPECIAL_SPACES_RE, ' ').replace(MULTI_SPACE_RE, ' ');
}

/** Normalize text: NFC, replace non-breaking/special spaces with ASCII space, collapse spaces, and trim. */
export function normalizeText(s: string): string {
  return normalizeSpacesPreserveEdges(s).trim();
}

function normalizeRuns(runs: TextRun[]): TextRun[] {
  const result: TextRun[] = [];
  let prevEndedWithSpace = true; // trims leading space on the first run

  for (const run of runs) {
    let text = normalizeSpacesPreserveEdges(run.text);
    if (prevEndedWithSpace) {
      text = text.replace(/^ +/, '');
    }
    if (text.length === 0) {
      continue;
    }
    prevEndedWithSpace = text.endsWith(' ');
    result.push({ ...run, text });
  }

  // Trim trailing space on the last non-empty run
  while (result.length > 0) {
    const last = result[result.length - 1]!;
    const trimmed = last.text.replace(/ +$/, '');
    if (trimmed.length === 0) {
      result.pop();
    } else {
      if (trimmed !== last.text) {
        result[result.length - 1] = { ...last, text: trimmed };
      }
      break;
    }
  }

  return result;
}

/** Normalize all runs in each DocLine, drop empty lines, and preserve original `index`. */
export function normalizeLines(docLines: DocLine[]): DocLine[] {
  const output: DocLine[] = [];

  for (const line of docLines) {
    const sourceRuns: TextRun[] =
      line.runs.length > 0 ? line.runs : line.text.length > 0 ? [{ text: line.text }] : [];
    const runs = normalizeRuns(sourceRuns);
    const text = runs.map((r) => r.text).join('');
    if (text.length === 0) {
      continue;
    }
    output.push({
      ...line,
      text,
      runs,
    });
  }

  return output;
}
