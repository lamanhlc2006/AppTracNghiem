import type { PDFPageProxy, TextItem, TextMarkedContent } from 'pdfjs-dist/types/src/display/api';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { normalizeLines, normalizeText } from '../parser/normalize';
import {
  ANSWER_KEY_HEADER,
  ANSWER_LETTERS_ONLY,
  ANSWER_LINE,
  ANSWER_PREFIX,
  EXPLANATION_LINE,
  NUMBERED_START,
  OPTION_START,
  QUESTION_START,
} from '../parser/patterns';
import type { DocLine, TextRun } from '../types';

export type PdfExtractErrorCode = 'PDF_NO_TEXT' | 'PDF_ENCRYPTED' | 'CORRUPTED';

/** Typed error thrown when a PDF cannot be extracted as readable quiz text. */
export class PdfExtractError extends Error {
  readonly code: PdfExtractErrorCode;

  constructor(code: PdfExtractErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'PdfExtractError';
    this.code = code;
  }
}

export interface PositionedPdfItem {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  fontName: string;
}

interface LineBucket {
  y: number;
  height: number;
  items: PositionedPdfItem[];
}

interface PositionedDocLine {
  line: DocLine;
  y: number;
  page: number;
  pageHeight: number;
}

const BOLD_FONT_RE = /bold|black|heavy|semibold|demibold/i;
const TOP_BAND_RATIO = 0.85;
const BOTTOM_BAND_RATIO = 0.15;
const EXPLICIT_PAGE_NUMBER_RE = /^(?:trang|page)\s+\d+(?:\s*(?:\/|of|trên)\s*\d+)?$/i;
const DASHED_PAGE_NUMBER_RE = /^[-–—[\]()]\s*\d+\s*[-–—[\]()]$/;
const BARE_MARGIN_PAGE_NUMBER_RE = /^\d{1,4}(?:\s*\/\s*\d{1,4})?$/;

function isTextItem(item: TextItem | TextMarkedContent): item is TextItem {
  return 'str' in item;
}

function toPositionedItem(item: TextItem): PositionedPdfItem | null {
  if (!item.str) {
    return null;
  }
  const transform = item.transform as number[];
  const x = Number(transform[4] ?? 0);
  const y = Number(transform[5] ?? 0);
  const scaleY = Math.hypot(Number(transform[2] ?? 0), Number(transform[3] ?? 0));
  const rawHeight = item.height > 0 ? item.height : scaleY;
  const fontSize = rawHeight > 0 ? rawHeight : 12;
  const width = Number.isFinite(item.width) && item.width >= 0 ? item.width : 0;

  return {
    str: item.str,
    x,
    y,
    width,
    fontSize,
    fontName: item.fontName ?? '',
  };
}

function resolveBoldFontNames(
  items: readonly (TextItem | TextMarkedContent)[],
  styles: Record<string, { fontFamily?: string } | undefined> | undefined,
  page: PDFPageProxy,
): Set<string> {
  const boldFonts = new Set<string>();
  const seenFontNames = new Set<string>();

  if (styles) {
    for (const fontName of Object.keys(styles)) {
      seenFontNames.add(fontName);
    }
  }
  for (const raw of items) {
    if (isTextItem(raw) && raw.fontName) {
      seenFontNames.add(raw.fontName);
    }
  }

  const commonObjs = page.commonObjs as unknown as {
    has?: (name: string) => boolean;
    get: (name: string) => unknown;
  };

  for (const fontName of seenFontNames) {
    if (BOLD_FONT_RE.test(fontName)) {
      boldFonts.add(fontName);
      continue;
    }

    const family = styles?.[fontName]?.fontFamily;
    if (family && BOLD_FONT_RE.test(family)) {
      boldFonts.add(fontName);
      continue;
    }

    try {
      const hasFont = typeof commonObjs.has === 'function' ? commonObjs.has(fontName) : true;
      if (!hasFont) {
        continue;
      }
      const fontObj = commonObjs.get(fontName) as
        | { bold?: boolean; black?: boolean; name?: string; fallbackName?: string }
        | null
        | undefined;
      if (!fontObj || typeof fontObj !== 'object') {
        continue;
      }
      if (
        fontObj.bold === true ||
        fontObj.black === true ||
        (typeof fontObj.name === 'string' && BOLD_FONT_RE.test(fontObj.name)) ||
        (typeof fontObj.fallbackName === 'string' && BOLD_FONT_RE.test(fontObj.fallbackName))
      ) {
        boldFonts.add(fontName);
      }
    } catch {
      // Ignore font lookups that are not resolved in commonObjs
    }
  }

  return boldFonts;
}

function groupPdfTextItemsWithMeta(
  items: readonly (TextItem | TextMarkedContent)[],
  pageNumber: number,
  pageHeight: number,
  startIndex = 0,
  boldFontNames?: ReadonlySet<string>,
): PositionedDocLine[] {
  const positioned: PositionedPdfItem[] = [];
  for (const raw of items) {
    if (!isTextItem(raw)) {
      continue;
    }
    const item = toPositionedItem(raw);
    if (item) {
      positioned.push(item);
    }
  }

  positioned.sort((a, b) => b.y - a.y || a.x - b.x);

  const buckets: LineBucket[] = [];
  for (const item of positioned) {
    let bestBucket: LineBucket | null = null;
    let bestDelta = Number.POSITIVE_INFINITY;

    for (const bucket of buckets) {
      const threshold = 0.5 * Math.max(bucket.height, item.fontSize);
      const delta = Math.abs(item.y - bucket.y);
      if (delta <= threshold && delta < bestDelta) {
        bestDelta = delta;
        bestBucket = bucket;
      }
    }

    if (bestBucket) {
      bestBucket.items.push(item);
      bestBucket.height = Math.max(bestBucket.height, item.fontSize);
    } else {
      buckets.push({
        y: item.y,
        height: item.fontSize,
        items: [item],
      });
    }
  }

  buckets.sort((a, b) => b.y - a.y);

  return buckets.map((bucket, idx) => {
    const lineItems = [...bucket.items].sort((a, b) => a.x - b.x);
    const runs: TextRun[] = [];
    let text = '';

    const pushSegment = (segment: string, bold: boolean) => {
      if (!segment) {
        return;
      }
      text += segment;
      const last = runs[runs.length - 1];
      if (last && Boolean(last.bold) === bold) {
        last.text += segment;
      } else {
        runs.push(bold ? { text: segment, bold: true } : { text: segment });
      }
    };

    for (let i = 0; i < lineItems.length; i += 1) {
      const curr = lineItems[i]!;
      const currBold = boldFontNames?.has(curr.fontName) ?? false;
      if (i > 0) {
        const prev = lineItems[i - 1]!;
        const prevBold = boldFontNames?.has(prev.fontName) ?? false;
        const gap = curr.x - (prev.x + prev.width);
        const refSize = Math.max(prev.fontSize, curr.fontSize);
        if (gap > 0.25 * refSize && !/\s$/.test(text) && !/^\s/.test(curr.str)) {
          pushSegment(' ', prevBold && currBold);
        }
      }
      pushSegment(curr.str, currBold);
    }

    return {
      line: {
        text,
        runs,
        source: 'pdf' as const,
        page: pageNumber,
        index: startIndex + idx,
      },
      y: bucket.y,
      page: pageNumber,
      pageHeight,
    };
  });
}

/**
 * Group PDF text items into ordered `DocLine`s according to Spec 6.3 step 3:
 * - group items with `|Δy| <= 0.5 * height`
 * - sort lines by `y` descending (top to bottom), items in a line by `x` ascending
 * - insert a space when horizontal gap `> 0.25 * fontSize`
 */
export function groupPdfTextItems(
  items: readonly (TextItem | TextMarkedContent)[],
  pageNumber: number,
  startIndex = 0,
  boldFontNames?: ReadonlySet<string>,
): DocLine[] {
  return groupPdfTextItemsWithMeta(items, pageNumber, 842, startIndex, boldFontNames).map(
    (entry) => entry.line,
  );
}

function getMarginZone(y: number, pageHeight: number): 'top' | 'bottom' | null {
  if (pageHeight <= 0) {
    return null;
  }
  if (y >= pageHeight * TOP_BAND_RATIO) {
    return 'top';
  }
  if (y <= pageHeight * BOTTOM_BAND_RATIO) {
    return 'bottom';
  }
  return null;
}

function normalizeHeaderFooterSignature(text: string): string {
  return normalizeText(text).toLowerCase().replace(/\d+/g, '#');
}

/**
 * Lines that carry quiz content must never be treated as a running header/footer:
 * with fixed line spacing, short repeated lines ("A. Đúng", "Đáp án: A", "Câu #: ...") easily
 * land on the same y in the margin band of most pages and would otherwise be deleted (R-10.1).
 */
function looksLikeQuizContent(text: string): boolean {
  const t = normalizeText(text);
  return (
    QUESTION_START.test(t) ||
    NUMBERED_START.test(t) ||
    OPTION_START.test(t) ||
    ANSWER_PREFIX.test(t) ||
    ANSWER_LINE.test(t) ||
    ANSWER_LETTERS_ONLY.test(t) ||
    EXPLANATION_LINE.test(t) ||
    ANSWER_KEY_HEADER.test(t)
  );
}

/** Running headers/footers are the outermost lines of a page; only those are candidates. */
const EDGE_LINES_PER_PAGE = 3;

function headerFooterKey(entry: PositionedDocLine, isEdgeLine: boolean): string | null {
  if (!isEdgeLine) {
    return null;
  }
  const zone = getMarginZone(entry.y, entry.pageHeight);
  if (!zone || looksLikeQuizContent(entry.line.text)) {
    return null;
  }
  const sig = normalizeHeaderFooterSignature(entry.line.text);
  if (!sig) {
    return null;
  }
  const yBucket = Math.round(entry.y / 12);
  return `${zone}|${yBucket}|${sig}`;
}

function isPageNumberOnlyLine(text: string, inMarginBand: boolean): boolean {
  const trimmed = normalizeText(text);
  if (!trimmed) {
    return false;
  }
  if (EXPLICIT_PAGE_NUMBER_RE.test(trimmed) || DASHED_PAGE_NUMBER_RE.test(trimmed)) {
    return true;
  }
  return inMarginBand && BARE_MARGIN_PAGE_NUMBER_RE.test(trimmed);
}

function stripHeadersFootersAndPageNumbers(
  entries: PositionedDocLine[],
  numPages: number,
): DocLine[] {
  const repeatingKeys = new Set<string>();

  // Position of each entry within its page (entries are ordered top-to-bottom per page).
  const lineCountByPage = new Map<number, number>();
  const rankInPage = entries.map((entry) => {
    const rank = lineCountByPage.get(entry.page) ?? 0;
    lineCountByPage.set(entry.page, rank + 1);
    return rank;
  });
  const isEdge = entries.map((entry, i) => {
    const rank = rankInPage[i]!;
    const total = lineCountByPage.get(entry.page) ?? 0;
    return rank < EDGE_LINES_PER_PAGE || rank >= total - EDGE_LINES_PER_PAGE;
  });
  const keys = entries.map((entry, i) => headerFooterKey(entry, isEdge[i]!));

  if (numPages >= 2) {
    const pagesByKey = new Map<string, Set<number>>();
    for (const [i, entry] of entries.entries()) {
      const key = keys[i];
      if (!key) {
        continue;
      }
      let pages = pagesByKey.get(key);
      if (!pages) {
        pages = new Set<number>();
        pagesByKey.set(key, pages);
      }
      pages.add(entry.page);
    }

    const minPages = Math.max(2, Math.ceil(numPages * 0.6));
    for (const [key, pages] of pagesByKey) {
      if (pages.size >= minPages) {
        repeatingKeys.add(key);
      }
    }
  }

  const kept: DocLine[] = [];
  for (const [i, entry] of entries.entries()) {
    const key = keys[i];
    if (key && repeatingKeys.has(key)) {
      continue;
    }
    const inMarginBand = getMarginZone(entry.y, entry.pageHeight) !== null;
    if (isPageNumberOnlyLine(entry.line.text, inMarginBand)) {
      continue;
    }
    kept.push({
      ...entry.line,
      index: kept.length,
    });
  }

  return kept;
}

async function loadPdfJs() {
  if (import.meta.env.MODE === 'test') {
    return import('pdfjs-dist/legacy/build/pdf.mjs');
  }
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs;
}

function isPasswordError(
  err: unknown,
  PasswordExceptionCtor?: new (...args: never[]) => unknown,
): boolean {
  if (PasswordExceptionCtor && err instanceof PasswordExceptionCtor) {
    return true;
  }
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name?: unknown }).name === 'PasswordException'
  );
}

/**
 * Extract normalized `DocLine[]` from a PDF `ArrayBuffer`.
 * Strips repeating headers/footers and page numbers, propagates bold font styling,
 * and rejects scanned/empty (`PDF_NO_TEXT`), password-protected (`PDF_ENCRYPTED`),
 * or malformed (`CORRUPTED`) PDFs.
 */
export async function extractPdf(data: ArrayBuffer): Promise<DocLine[]> {
  const pdfjs = await loadPdfJs();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(data.slice(0)),
    fontExtraProperties: true,
    verbosity: 0,
  });

  try {
    const pdf = await loadingTask.promise;
    const rawEntries: PositionedDocLine[] = [];
    let nextIndex = 0;

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      try {
        await page.getOperatorList();
      } catch {
        // Non-fatal: continue with text content styles when operator list isn't available
      }
      const content = await page.getTextContent();
      const boldFonts = resolveBoldFontNames(
        content.items,
        content.styles as Record<string, { fontFamily?: string } | undefined> | undefined,
        page,
      );
      const pageEntries = groupPdfTextItemsWithMeta(
        content.items,
        pageNum,
        viewport.height,
        nextIndex,
        boldFonts,
      );
      rawEntries.push(...pageEntries);
      nextIndex += pageEntries.length;
    }

    const filteredLines = stripHeadersFootersAndPageNumbers(rawEntries, pdf.numPages);
    const normalizedLines = normalizeLines(filteredLines);
    const nonSpaceChars = normalizedLines.reduce(
      (sum, line) => sum + line.text.replace(/\s+/g, '').length,
      0,
    );

    if (normalizedLines.length === 0 || nonSpaceChars < 20 * pdf.numPages) {
      throw new PdfExtractError('PDF_NO_TEXT');
    }

    return normalizedLines;
  } catch (err) {
    if (err instanceof PdfExtractError) {
      throw err;
    }
    if (isPasswordError(err, pdfjs.PasswordException)) {
      throw new PdfExtractError('PDF_ENCRYPTED');
    }
    throw new PdfExtractError('CORRUPTED', err instanceof Error ? err.message : undefined);
  } finally {
    await loadingTask.destroy();
  }
}
