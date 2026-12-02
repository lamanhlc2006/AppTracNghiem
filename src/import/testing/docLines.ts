import type { DocLine, TextRun } from '../types';

type RunStyle = Omit<TextRun, 'text'>;

const MARKER_RE = /\*\*(.+?)\*\*|__(.+?)__|\[\[red\]\](.+?)\[\[\/\]\]|\[\[hl\]\](.+?)\[\[\/\]\]/s;

function parseRuns(input: string, baseStyle: RunStyle = {}): TextRun[] {
  if (input.length === 0) {
    return [];
  }

  const runs: TextRun[] = [];
  let rest = input;

  while (rest.length > 0) {
    const match = MARKER_RE.exec(rest);
    if (!match) {
      runs.push({ ...baseStyle, text: rest });
      break;
    }

    if (match.index > 0) {
      runs.push({ ...baseStyle, text: rest.slice(0, match.index) });
    }

    let inner = '';
    const nextStyle: RunStyle = { ...baseStyle };
    if (match[1] !== undefined) {
      inner = match[1];
      nextStyle.bold = true;
    } else if (match[2] !== undefined) {
      inner = match[2];
      nextStyle.underline = true;
    } else if (match[3] !== undefined) {
      inner = match[3];
      nextStyle.color = 'FF0000';
    } else if (match[4] !== undefined) {
      inner = match[4];
      nextStyle.highlight = 'yellow';
    }

    runs.push(...parseRuns(inner, nextStyle));
    rest = rest.slice(match.index + match[0].length);
  }

  return runs;
}

/** Build DocLine[] from plain text with mini inline markup for tests. */
export function lines(src: string): DocLine[] {
  return src.split(/\r?\n/).map((raw, index) => {
    const runs = parseRuns(raw);
    return {
      text: runs.map((r) => r.text).join(''),
      runs,
      source: 'text',
      index,
    };
  });
}

/** Build DocLine[] representing table cells with `inTable: { row, col }`. */
export function tableLines(rows: string[][], startIndex = 0): DocLine[] {
  const result: DocLine[] = [];
  let index = startIndex;

  rows.forEach((row, rowIndex) => {
    row.forEach((cell, colIndex) => {
      const runs = parseRuns(cell);
      result.push({
        text: runs.map((r) => r.text).join(''),
        runs,
        source: 'text',
        index,
        inTable: { row: rowIndex, col: colIndex },
      });
      index += 1;
    });
  });

  return result;
}
