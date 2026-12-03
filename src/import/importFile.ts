import { extractDocx, NotDocxError } from './extractors/docx';
import { extractPdf, PdfExtractError } from './extractors/pdf';
import { parseQuestions } from './parser/parseQuestions';
import type { DocLine, DocxFlags, ImportErrorCode, ParseOptions, ParseResult } from './types';

export type { ImportErrorCode };

const MAX_FILE_BYTES = 50 * 1024 * 1024;

export type ImportFileResult =
  | {
      ok: true;
      result: ParseResult;
      lines: DocLine[];
      /** Image/equation line markers — must be passed again when re-parsing `lines`. */
      flags: DocxFlags;
      sourceType: 'docx' | 'pdf';
    }
  | { ok: false; code: ImportErrorCode };

type FileKind = 'zip' | 'ole' | 'pdf' | 'unknown';

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return bytes.length >= signature.length && signature.every((b, i) => bytes[i] === b);
}

/**
 * Detect the real file type from its first bytes. Android file pickers may hand us
 * names without an extension, and users sometimes rename .doc to .docx.
 */
function detectKind(bytes: Uint8Array): FileKind {
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return 'zip'; // PK\x03\x04
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'ole'; // Word 97-2003
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) return 'pdf'; // %PDF
  return 'unknown';
}

function getExtension(fileName: string): string {
  const slash = Math.max(fileName.lastIndexOf('/'), fileName.lastIndexOf('\\'));
  const base = fileName.slice(slash + 1);
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
}

function buildParseOutcome(
  lines: DocLine[],
  flags: DocxFlags,
  sourceType: 'docx' | 'pdf',
  opts?: ParseOptions,
): ImportFileResult {
  const result = parseQuestions(lines, { ...opts, flags });
  if (result.questions.length === 0) {
    return { ok: false, code: 'NO_QUESTIONS' };
  }
  return {
    ok: true,
    result,
    lines,
    flags,
    sourceType,
  };
}

/**
 * Validate, extract, and parse a user-selected document file into questions.
 */
export async function importFile(file: File, opts?: ParseOptions): Promise<ImportFileResult> {
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, code: 'FILE_TOO_LARGE' };
  }

  const ext = getExtension(file.name);

  let data: ArrayBuffer;
  try {
    data = await file.arrayBuffer();
  } catch {
    return { ok: false, code: 'CORRUPTED' };
  }

  const kind = detectKind(new Uint8Array(data.slice(0, 8)));

  if (kind === 'ole' || (ext === 'doc' && kind !== 'zip')) {
    return { ok: false, code: 'DOC_LEGACY' };
  }

  if (kind === 'pdf') {
    try {
      const lines = await extractPdf(data);
      return buildParseOutcome(lines, {}, 'pdf', opts);
    } catch (err) {
      if (err instanceof PdfExtractError) {
        return { ok: false, code: err.code };
      }
      return { ok: false, code: 'CORRUPTED' };
    }
  }

  if (kind !== 'zip') {
    return {
      ok: false,
      code: ext === 'docx' || ext === 'pdf' ? 'CORRUPTED' : 'UNSUPPORTED_TYPE',
    };
  }

  try {
    const extracted = await extractDocx(data);
    return buildParseOutcome(extracted.lines, extracted.flags, 'docx', opts);
  } catch (err) {
    // A ZIP that is not a Word file (.xlsx, .pptx, .zip...) is unsupported, not broken.
    if (err instanceof NotDocxError && ext !== 'docx') {
      return { ok: false, code: 'UNSUPPORTED_TYPE' };
    }
    return { ok: false, code: 'CORRUPTED' };
  }
}
