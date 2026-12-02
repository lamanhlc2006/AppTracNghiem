import { extractDocx } from './extractors/docx';
import { parseQuestions } from './parser/parseQuestions';
import type { DocLine, ImportErrorCode, ParseOptions, ParseResult } from './types';

export type { ImportErrorCode };

const MAX_FILE_BYTES = 50 * 1024 * 1024;

export type ImportFileResult =
  { ok: true; result: ParseResult; lines: DocLine[] } | { ok: false; code: ImportErrorCode };

function hasZipMagic(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : '';
}

/**
 * Validate, extract, and parse a user-selected document file into questions.
 */
export async function importFile(file: File, opts?: ParseOptions): Promise<ImportFileResult> {
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, code: 'FILE_TOO_LARGE' };
  }

  const ext = getExtension(file.name);
  if (ext === 'doc') {
    return { ok: false, code: 'DOC_LEGACY' };
  }

  if (ext === 'pdf') {
    // PDF extractor will be wired in T10.2
    return { ok: false, code: 'UNSUPPORTED_TYPE' };
  }

  if (ext !== 'docx') {
    return { ok: false, code: 'UNSUPPORTED_TYPE' };
  }

  let data: ArrayBuffer;
  try {
    data = await file.arrayBuffer();
  } catch {
    return { ok: false, code: 'CORRUPTED' };
  }

  const header = new Uint8Array(data.slice(0, 4));
  if (!hasZipMagic(header)) {
    return { ok: false, code: 'CORRUPTED' };
  }

  try {
    const extracted = await extractDocx(data);
    const result = parseQuestions(extracted.lines, {
      ...opts,
      flags: extracted.flags,
    });
    if (result.questions.length === 0) {
      return { ok: false, code: 'NO_QUESTIONS' };
    }
    return { ok: true, result, lines: extracted.lines };
  } catch {
    return { ok: false, code: 'CORRUPTED' };
  }
}
