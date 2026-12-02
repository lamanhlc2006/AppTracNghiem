import JSZip from 'jszip';
import { normalizeLines } from '../parser/normalize';
import type { DocLine, TextRun } from '../types';
import { buildNumbering, type NumberingResolver } from './docxNumbering';

export const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
export const M_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/math';

export interface DocxExtractFlags {
  hasImage: number[];
  hasEquation: number[];
}

export interface DocxExtractResult {
  lines: DocLine[];
  flags: DocxExtractFlags;
}

type RunStyle = Omit<TextRun, 'text'>;

function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Malformed XML in docx');
  }
  return doc;
}

function getWAttr(el: Element, localName: string): string | null {
  return (
    el.getAttributeNS(W_NS, localName) ??
    el.getAttribute(`w:${localName}`) ??
    el.getAttribute(localName)
  );
}

function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

function isWElement(node: Node, localName: string): boolean {
  return isElement(node) && node.namespaceURI === W_NS && node.localName === localName;
}

function isMElement(node: Node, localName: string): boolean {
  return isElement(node) && node.namespaceURI === M_NS && node.localName === localName;
}

function findDirectChild(parent: Element, ns: string, localName: string): Element | null {
  for (let i = 0; i < parent.childNodes.length; i++) {
    const child = parent.childNodes[i]!;
    if (isElement(child) && child.namespaceURI === ns && child.localName === localName) {
      return child;
    }
  }
  return null;
}

function parseToggle(el: Element): boolean {
  const val = getWAttr(el, 'val');
  if (val === null) {
    return true;
  }
  const lower = val.toLowerCase();
  return lower !== '0' && lower !== 'false';
}

function parseRPr(rPr: Element | null): RunStyle {
  if (!rPr) {
    return {};
  }
  const style: RunStyle = {};

  const b = findDirectChild(rPr, W_NS, 'b');
  if (b) {
    style.bold = parseToggle(b);
  }

  const iEl = findDirectChild(rPr, W_NS, 'i');
  if (iEl) {
    style.italic = parseToggle(iEl);
  }

  const u = findDirectChild(rPr, W_NS, 'u');
  if (u) {
    const val = (getWAttr(u, 'val') ?? 'single').toLowerCase();
    style.underline = val !== 'none' && val !== '0' && val !== 'false';
  }

  const colorEl = findDirectChild(rPr, W_NS, 'color');
  if (colorEl) {
    const val = getWAttr(colorEl, 'val');
    if (val && val.toLowerCase() !== 'auto') {
      style.color = val.replace(/^#/, '').toUpperCase();
    }
  }

  const hlEl = findDirectChild(rPr, W_NS, 'highlight');
  if (hlEl) {
    const val = getWAttr(hlEl, 'val');
    if (val && val.toLowerCase() !== 'none') {
      style.highlight = val;
    }
  }

  if (!style.highlight) {
    const shdEl = findDirectChild(rPr, W_NS, 'shd');
    if (shdEl) {
      const fill = getWAttr(shdEl, 'fill');
      if (fill) {
        const upper = fill.replace(/^#/, '').toUpperCase();
        if (upper !== 'AUTO' && upper !== 'FFFFFF') {
          style.highlight = upper;
        }
      }
    }
  }

  return style;
}

interface StyleEntry {
  runStyle: RunStyle;
  hidden?: boolean;
  numPr?: { numId?: string; ilvl?: number };
}

/** Text a user hid in Word (w:vanish) must never reach the quiz. */
function parseHidden(rPr: Element | null): boolean | undefined {
  if (!rPr) {
    return undefined;
  }
  const vanish = findDirectChild(rPr, W_NS, 'vanish');
  return vanish ? parseToggle(vanish) : undefined;
}

/** Thrown when a ZIP file is not a Word document (no word/document.xml). */
export class NotDocxError extends Error {
  constructor() {
    super('Missing word/document.xml');
    this.name = 'NotDocxError';
  }
}

function parseNumPr(pPr: Element | null): { numId?: string; ilvl?: number } | undefined {
  if (!pPr) {
    return undefined;
  }
  const numPr = findDirectChild(pPr, W_NS, 'numPr');
  if (!numPr) {
    return undefined;
  }
  const numIdEl = findDirectChild(numPr, W_NS, 'numId');
  const ilvlEl = findDirectChild(numPr, W_NS, 'ilvl');
  const numId = numIdEl ? (getWAttr(numIdEl, 'val') ?? undefined) : undefined;
  const ilvlRaw = ilvlEl ? getWAttr(ilvlEl, 'val') : null;
  const ilvl = ilvlRaw !== null && !Number.isNaN(Number(ilvlRaw)) ? Number(ilvlRaw) : undefined;
  return { numId, ilvl };
}

function buildStyleMap(stylesXml: Document | null): Map<string, StyleEntry> {
  const map = new Map<string, StyleEntry>();
  if (!stylesXml) {
    return map;
  }
  const styleEls = stylesXml.getElementsByTagNameNS(W_NS, 'style');
  for (let i = 0; i < styleEls.length; i++) {
    const el = styleEls[i]!;
    const styleId = getWAttr(el, 'styleId');
    if (!styleId) {
      continue;
    }
    const rPr = findDirectChild(el, W_NS, 'rPr');
    const pPr = findDirectChild(el, W_NS, 'pPr');
    const numPr = parseNumPr(pPr);
    if (rPr || numPr) {
      map.set(styleId, {
        runStyle: parseRPr(rPr),
        hidden: parseHidden(rPr),
        numPr,
      });
    }
  }
  return map;
}

function mergeStyles(...styles: (RunStyle | undefined)[]): RunStyle {
  const merged: RunStyle = {};
  for (const s of styles) {
    if (!s) {
      continue;
    }
    if (s.bold !== undefined) merged.bold = s.bold;
    if (s.italic !== undefined) merged.italic = s.italic;
    if (s.underline !== undefined) merged.underline = s.underline;
    if (s.color !== undefined) merged.color = s.color;
    if (s.highlight !== undefined) merged.highlight = s.highlight;
  }

  const cleaned: RunStyle = {};
  if (merged.bold) cleaned.bold = true;
  if (merged.italic) cleaned.italic = true;
  if (merged.underline) cleaned.underline = true;
  if (merged.color) cleaned.color = merged.color;
  if (merged.highlight) cleaned.highlight = merged.highlight;
  return cleaned;
}

function appendRunText(runs: TextRun[], style: RunStyle, text: string): void {
  if (!text) {
    return;
  }
  const prev = runs[runs.length - 1];
  if (
    prev &&
    Boolean(prev.bold) === Boolean(style.bold) &&
    Boolean(prev.italic) === Boolean(style.italic) &&
    Boolean(prev.underline) === Boolean(style.underline) &&
    prev.color === style.color &&
    prev.highlight === style.highlight
  ) {
    prev.text += text;
  } else {
    runs.push({ ...style, text });
  }
}

function containsImageNode(el: Element): boolean {
  return (
    el.getElementsByTagNameNS(W_NS, 'drawing').length > 0 ||
    el.getElementsByTagNameNS(W_NS, 'pict').length > 0
  );
}

interface ExtractContext {
  styleMap: Map<string, StyleEntry>;
  numbering: NumberingResolver;
  rawLines: DocLine[];
  flags: DocxExtractFlags;
  nextIndex: () => number;
}

function extractParagraph(
  pEl: Element,
  ctx: ExtractContext,
  inTable?: { row: number; col: number },
): void {
  const pPr = findDirectChild(pEl, W_NS, 'pPr');
  const pStyleEl = pPr ? findDirectChild(pPr, W_NS, 'pStyle') : null;
  const pStyleId = pStyleEl ? getWAttr(pStyleEl, 'val') : null;
  const pStyleEntry = pStyleId ? ctx.styleMap.get(pStyleId) : undefined;
  const pStyle = pStyleEntry?.runStyle;

  const directNumPr = parseNumPr(pPr);
  const styleNumPr = pStyleEntry?.numPr;
  const effectiveNumId = directNumPr?.numId ?? styleNumPr?.numId;
  const effectiveIlvl = directNumPr?.ilvl ?? styleNumPr?.ilvl ?? 0;
  const numberingPrefix = effectiveNumId
    ? ctx.numbering.nextLabel(effectiveNumId, effectiveIlvl)
    : null;

  // Word draws the auto-number with the paragraph-mark formatting (pPr/rPr), so a bold
  // or red paragraph also has a bold/red label.
  const paraMarkRPr = pPr ? findDirectChild(pPr, W_NS, 'rPr') : null;
  const labelStyle = mergeStyles(pStyle, parseRPr(paraMarkRPr));
  const pHidden = pStyleEntry?.hidden;

  let currentRuns: TextRun[] = numberingPrefix
    ? [{ ...labelStyle, text: `${numberingPrefix} ` }]
    : [];
  let hasImage = false;
  let hasEquation = false;

  const flushLine = (): void => {
    const index = ctx.nextIndex();
    const line: DocLine = {
      text: currentRuns.map((r) => r.text).join(''),
      runs: currentRuns,
      source: 'docx',
      index,
    };
    if (inTable) {
      line.inTable = inTable;
    }
    ctx.rawLines.push(line);
    if (hasImage) {
      ctx.flags.hasImage.push(index);
    }
    if (hasEquation) {
      ctx.flags.hasEquation.push(index);
    }
    currentRuns = [];
    hasImage = false;
    hasEquation = false;
  };

  const visitRun = (rEl: Element): void => {
    const rPr = findDirectChild(rEl, W_NS, 'rPr');
    const rStyleEl = rPr ? findDirectChild(rPr, W_NS, 'rStyle') : null;
    const rStyleId = rStyleEl ? getWAttr(rStyleEl, 'val') : null;
    const rStyle = rStyleId ? ctx.styleMap.get(rStyleId)?.runStyle : undefined;
    const directStyle = parseRPr(rPr);
    const style = mergeStyles(pStyle, rStyle, directStyle);
    const hidden =
      parseHidden(rPr) ?? (rStyleId ? ctx.styleMap.get(rStyleId)?.hidden : undefined) ?? pHidden;
    if (hidden) {
      return;
    }

    for (let i = 0; i < rEl.childNodes.length; i++) {
      const child = rEl.childNodes[i]!;
      if (!isElement(child)) {
        continue;
      }
      if (isWElement(child, 't')) {
        appendRunText(currentRuns, style, child.textContent ?? '');
      } else if (isWElement(child, 'tab')) {
        appendRunText(currentRuns, style, ' ');
      } else if (isWElement(child, 'noBreakHyphen')) {
        appendRunText(currentRuns, style, '-');
      } else if (isWElement(child, 'br') || isWElement(child, 'cr')) {
        flushLine();
      } else if (isWElement(child, 'object')) {
        // Embedded OLE object: in exam papers this is almost always a MathType equation.
        hasEquation = true;
        appendRunText(currentRuns, style, '[công thức]');
      } else if (isWElement(child, 'drawing') || isWElement(child, 'pict')) {
        hasImage = true;
      } else if (child.localName === 'AlternateContent' && containsImageNode(child)) {
        hasImage = true;
      }
    }
  };

  const visitContainer = (container: Element): void => {
    for (let i = 0; i < container.childNodes.length; i++) {
      const child = container.childNodes[i]!;
      if (!isElement(child)) {
        continue;
      }
      if (isWElement(child, 'r')) {
        visitRun(child);
      } else if (isMElement(child, 'oMath') || isMElement(child, 'oMathPara')) {
        hasEquation = true;
        appendRunText(currentRuns, mergeStyles(pStyle), '[công thức]');
      } else if (isWElement(child, 'sdt')) {
        const sdtContent = findDirectChild(child, W_NS, 'sdtContent');
        if (sdtContent) {
          visitContainer(sdtContent);
        }
      } else if (
        isWElement(child, 'ins') ||
        isWElement(child, 'moveTo') ||
        isWElement(child, 'hyperlink') ||
        isWElement(child, 'smartTag') ||
        isWElement(child, 'fldSimple') ||
        isWElement(child, 'customXml') ||
        isWElement(child, 'dir') ||
        isWElement(child, 'bdo')
      ) {
        visitContainer(child);
      }
    }
  };

  visitContainer(pEl);
  flushLine();
}

function extractTable(tblEl: Element, ctx: ExtractContext): void {
  let rowIdx = 0;
  for (let i = 0; i < tblEl.childNodes.length; i++) {
    const tr = tblEl.childNodes[i]!;
    if (!isElement(tr) || !isWElement(tr, 'tr')) {
      continue;
    }
    let colIdx = 0;
    for (let j = 0; j < tr.childNodes.length; j++) {
      const tc = tr.childNodes[j]!;
      if (!isElement(tc) || !isWElement(tc, 'tc')) {
        continue;
      }
      extractBlockContainer(tc, ctx, { row: rowIdx, col: colIdx });
      colIdx += 1;
    }
    rowIdx += 1;
  }
}

function extractBlockContainer(
  container: Element,
  ctx: ExtractContext,
  inTable?: { row: number; col: number },
): void {
  for (let i = 0; i < container.childNodes.length; i++) {
    const child = container.childNodes[i]!;
    if (!isElement(child)) {
      continue;
    }
    if (isWElement(child, 'p')) {
      extractParagraph(child, ctx, inTable);
    } else if (isWElement(child, 'tbl')) {
      extractTable(child, ctx);
    } else if (isWElement(child, 'sdt')) {
      const sdtContent = findDirectChild(child, W_NS, 'sdtContent');
      if (sdtContent) {
        extractBlockContainer(sdtContent, ctx, inTable);
      }
    }
  }
}

/** Extract structured DocLines and warning flags from a `.docx` ArrayBuffer. */
export async function extractDocx(data: ArrayBuffer): Promise<DocxExtractResult> {
  const zip = await JSZip.loadAsync(data);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new NotDocxError();
  }

  const docXml = parseXml(await docFile.async('string'));
  const stylesFile = zip.file('word/styles.xml');
  const stylesXml = stylesFile ? parseXml(await stylesFile.async('string')) : null;
  const styleMap = buildStyleMap(stylesXml);

  const numberingFile = zip.file('word/numbering.xml');
  const numberingXml = numberingFile ? parseXml(await numberingFile.async('string')) : null;
  const numbering = buildNumbering(numberingXml);

  const body = docXml.getElementsByTagNameNS(W_NS, 'body')[0];
  if (!body) {
    throw new Error('Missing w:body in word/document.xml');
  }

  const rawLines: DocLine[] = [];
  const flags: DocxExtractFlags = { hasImage: [], hasEquation: [] };
  let lineCounter = 0;

  extractBlockContainer(body, {
    styleMap,
    numbering,
    rawLines,
    flags,
    nextIndex: () => lineCounter++,
  });

  return {
    lines: normalizeLines(rawLines),
    flags,
  };
}
