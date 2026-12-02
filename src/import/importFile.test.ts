// @vitest-environment jsdom
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Document, Packer, Paragraph } from 'docx';
import { describe, expect, it } from 'vitest';
import { STRINGS } from '../lib/strings';
import { importFile } from './importFile';

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests/fixtures');

async function loadFixtureFile(fileName: string): Promise<File> {
  const buf = await readFile(path.join(FIXTURES_DIR, fileName));
  return new File([new Uint8Array(buf)], fileName, {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

describe('importFile', () => {
  it('imports d1-basic.docx successfully with parsed questions and lines', async () => {
    const file = await loadFixtureFile('d1-basic.docx');
    const res = await importFile(file);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.result.questions).toHaveLength(4);
      expect(res.result.questions.map((q) => q.correctLabels)).toEqual([
        ['A'],
        ['C'],
        ['B'],
        ['D'],
      ]);
      expect(res.lines.length).toBeGreaterThan(0);
    }
  });

  it('D9: returns CORRUPTED for d9-fake.docx (text file renamed to .docx)', async () => {
    const file = await loadFixtureFile('d9-fake.docx');
    const res = await importFile(file);
    expect(res).toEqual({ ok: false, code: 'CORRUPTED' });
    expect(STRINGS.importErrors.CORRUPTED).toBeTruthy();
  });

  it('returns DOC_LEGACY for .doc files', async () => {
    const file = new File(['legacy'], 'de-thi.doc', { type: 'application/msword' });
    const res = await importFile(file);
    expect(res).toEqual({ ok: false, code: 'DOC_LEGACY' });
  });

  it('returns UNSUPPORTED_TYPE for unsupported extensions and temporary .pdf', async () => {
    const txt = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    expect(await importFile(txt)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });

    const pdf = new File(['%PDF-1.4'], 'sample.pdf', { type: 'application/pdf' });
    expect(await importFile(pdf)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });
  });

  it('returns FILE_TOO_LARGE when file size exceeds 50 MB', async () => {
    const file = new File(['x'], 'big.docx');
    Object.defineProperty(file, 'size', { value: 50 * 1024 * 1024 + 1 });
    const res = await importFile(file);
    expect(res).toEqual({ ok: false, code: 'FILE_TOO_LARGE' });
  });

  it('returns NO_QUESTIONS when a valid .docx has no quiz questions', async () => {
    const doc = new Document({
      sections: [{ children: [new Paragraph({ text: 'Tài liệu ghi chú thông thường.' })] }],
    });
    const buffer = await Packer.toBuffer(doc);
    const file = new File([new Uint8Array(buffer)], 'empty-quiz.docx');
    const res = await importFile(file);
    expect(res).toEqual({ ok: false, code: 'NO_QUESTIONS' });
  });
});

describe('importFile — review fixes (Phase 2)', () => {
  const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0];

  it('R-2.2: a .doc renamed to .docx is reported as DOC_LEGACY, not CORRUPTED', async () => {
    const file = new File([new Uint8Array(OLE)], 'de-thi.docx');
    expect(await importFile(file)).toEqual({ ok: false, code: 'DOC_LEGACY' });
  });

  it('R-2.2: a Word file without extension (Android picker) is detected by content', async () => {
    const buf = await readFile(path.join(FIXTURES_DIR, 'd1-basic.docx'));
    const file = new File([new Uint8Array(buf)], 'document:1234');
    const res = await importFile(file);
    expect(res.ok).toBe(true);
  });

  it('R-2.2: a ZIP that is not a Word file is UNSUPPORTED_TYPE', async () => {
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    zip.file('xl/workbook.xml', '<workbook/>');
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const file = new File([new Uint8Array(bytes)], 'bang-tinh.xlsx');
    expect(await importFile(file)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });
  });
});
