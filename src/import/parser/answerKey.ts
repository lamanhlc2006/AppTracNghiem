import type { DocLine } from '../types';
import { ANSWER_KEY_HEADER, ANSWER_KEY_PAIR, OPTION_START, QUESTION_START } from './patterns';

export interface AnswerKeyResult {
  key: Map<number, string[]>;
  consumedIndexes: Set<number>;
}

const PURE_NUM_RE = /^(?:câu|cau|q)?\s*(\d{1,4})\s*[.:)]?$/iu;
const PURE_LETTER_RE = /^([A-H])(?:\s*(?:[,;&/]|và|and)\s*([A-H]))*$/i;
const MULTI_LETTER_RE = /[A-H]/gi;

function addKeyEntry(key: Map<number, string[]>, num: number, labels: string[]): void {
  if (labels.length === 0) {
    return;
  }
  const existing = key.get(num) ?? [];
  for (const raw of labels) {
    const label = raw.toUpperCase();
    if (!existing.includes(label)) {
      existing.push(label);
    }
  }
  key.set(num, existing);
}

function parseTableBlock(tableLines: DocLine[]): {
  key: Map<number, string[]>;
  consumedIndexes: Set<number>;
} {
  const key = new Map<number, string[]>();
  const consumedIndexes = new Set<number>();

  // Group cells by table row
  const rowsMap = new Map<number, { col: number; line: DocLine }[]>();
  for (const line of tableLines) {
    if (!line.inTable) {
      continue;
    }
    const list = rowsMap.get(line.inTable.row) ?? [];
    list.push({ col: line.inTable.col, line });
    rowsMap.set(line.inTable.row, list);
  }

  const rowNums = [...rowsMap.keys()].sort((a, b) => a - b);

  // Build ordered cell arrays per row (keeping col index)
  const rows = rowNums.map((r) => {
    const cells = rowsMap.get(r)!;
    cells.sort((a, b) => a.col - b.col);
    const byCol = new Map<number, string>();
    for (const c of cells) {
      const prev = byCol.get(c.col);
      byCol.set(c.col, prev ? `${prev} ${c.line.text}` : c.line.text);
    }
    return { row: r, cells, byCol };
  });

  // 1) Try cells with combined "1A" / "1.A" pairs
  for (const line of tableLines) {
    const pairs = [...line.text.matchAll(ANSWER_KEY_PAIR)];
    if (pairs.length > 0) {
      for (const m of pairs) {
        addKeyEntry(key, Number(m[1]), [m[2]!]);
      }
      consumedIndexes.add(line.index);
    }
  }

  // 2) Try paired horizontal rows: row i = question numbers, row i+1 = answer letters
  for (let i = 0; i < rows.length - 1; i++) {
    const numRow = rows[i]!;
    const ansRow = rows[i + 1]!;

    const cols = [...numRow.byCol.keys()].filter((c) => ansRow.byCol.has(c));
    if (cols.length === 0) {
      continue;
    }

    const matchedCols: { num: number; letters: string[] }[] = [];
    for (const c of cols) {
      const numText = numRow.byCol.get(c)!.trim();
      const ansText = ansRow.byCol.get(c)!.trim();
      const numMatch = PURE_NUM_RE.exec(numText);
      const ansMatch = PURE_LETTER_RE.exec(ansText);
      if (numMatch && ansMatch) {
        const letters = (ansText.match(MULTI_LETTER_RE) ?? []).map((s) => s.toUpperCase());
        matchedCols.push({ num: Number(numMatch[1]), letters });
      }
    }

    // Require majority of columns in the pair to match num->letter
    if (matchedCols.length >= 1 && matchedCols.length >= Math.ceil(cols.length * 0.5)) {
      for (const item of matchedCols) {
        addKeyEntry(key, item.num, item.letters);
      }
      for (const c of numRow.cells) {
        consumedIndexes.add(c.line.index);
      }
      for (const c of ansRow.cells) {
        consumedIndexes.add(c.line.index);
      }
      i += 1; // skip paired answer row
    }
  }

  // 3) Try vertical / alternating column pairs within a row: [1, A, 2, B]
  for (const r of rows) {
    const sorted = [...r.byCol.entries()].sort((a, b) => a[0] - b[0]);
    if (sorted.length < 2 || sorted.length % 2 !== 0) {
      continue;
    }
    const rowPairs: { num: number; letters: string[] }[] = [];
    let allValid = true;
    for (let j = 0; j < sorted.length; j += 2) {
      const numText = sorted[j]![1].trim();
      const ansText = sorted[j + 1]![1].trim();
      const numMatch = PURE_NUM_RE.exec(numText);
      const ansMatch = PURE_LETTER_RE.exec(ansText);
      if (!numMatch || !ansMatch) {
        allValid = false;
        break;
      }
      const letters = (ansText.match(MULTI_LETTER_RE) ?? []).map((s) => s.toUpperCase());
      rowPairs.push({ num: Number(numMatch[1]), letters });
    }
    if (allValid && rowPairs.length > 0) {
      for (const p of rowPairs) {
        addKeyEntry(key, p.num, p.letters);
      }
      for (const c of r.cells) {
        consumedIndexes.add(c.line.index);
      }
    }
  }

  return { key, consumedIndexes };
}

function parseKeyRegion(lines: DocLine[], startIdx: number): AnswerKeyResult | null {
  const region = lines.slice(startIdx + 1, startIdx + 51);
  if (region.length === 0) {
    return null;
  }

  const tableLines = region.filter((l) => l.inTable !== undefined);
  const textLines = region.filter((l) => l.inTable === undefined);

  // Reject if normal questions or options appear in plain text lines of the candidate region
  if (textLines.some((l) => QUESTION_START.test(l.text) || OPTION_START.test(l.text))) {
    return null;
  }

  const key = new Map<number, string[]>();
  const consumedIndexes = new Set<number>([lines[startIdx]!.index]);

  if (tableLines.length > 0) {
    const parsedTable = parseTableBlock(tableLines);
    for (const [num, labels] of parsedTable.key.entries()) {
      addKeyEntry(key, num, labels);
    }
    for (const idx of parsedTable.consumedIndexes) {
      consumedIndexes.add(idx);
    }
  }

  let pairLineCount = 0;
  for (const line of textLines) {
    const pairs = [...line.text.matchAll(ANSWER_KEY_PAIR)];
    if (pairs.length > 0) {
      pairLineCount += 1;
      for (const m of pairs) {
        addKeyEntry(key, Number(m[1]), [m[2]!]);
      }
      consumedIndexes.add(line.index);
    }
  }

  if (key.size === 0) {
    return null;
  }

  // If mostly non-table text, ensure pairs are the dominant content
  if (tableLines.length === 0 && pairLineCount < Math.ceil(textLines.length * 0.5)) {
    return null;
  }

  return { key, consumedIndexes };
}

/**
 * Detect and extract an answer key section at the end of a document
 * (plain text pairs like "1.A 2.C" or table rows/cells with `inTable`).
 */
export function extractAnswerKey(lines: DocLine[]): AnswerKeyResult {
  // Search from bottom up for an explicit ANSWER_KEY_HEADER
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!;
    if (ANSWER_KEY_HEADER.test(line.text)) {
      const parsed = parseKeyRegion(lines, i);
      if (parsed) {
        return parsed;
      }
    }
  }

  // Fallback: check if the document ends with an answer-key table without a header
  if (lines.length > 0 && lines[lines.length - 1]!.inTable !== undefined) {
    let tableStart = lines.length - 1;
    while (tableStart > 0 && lines[tableStart - 1]!.inTable !== undefined) {
      tableStart -= 1;
    }
    const trailingTable = lines.slice(tableStart);
    const parsedTable = parseTableBlock(trailingTable);
    if (
      parsedTable.key.size >= 2 &&
      parsedTable.consumedIndexes.size >= Math.ceil(trailingTable.length * 0.7)
    ) {
      return parsedTable;
    }
  }

  return { key: new Map(), consumedIndexes: new Set() };
}
