// @vitest-environment jsdom
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { Document, Packer, Paragraph } from 'docx';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { STRINGS } from '../lib/strings';
import { importFile } from './importFile';

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests/fixtures');

async function loadFixtureFile(fileName: string): Promise<File> {
  const buf = await readFile(path.join(FIXTURES_DIR, fileName));
  const type = fileName.endsWith('.pdf')
    ? 'application/pdf'
    : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return new File([new Uint8Array(buf)], fileName, { type });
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

  it('returns UNSUPPORTED_TYPE for unsupported extensions and CORRUPTED for invalid .pdf', async () => {
    const txt = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    expect(await importFile(txt)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });

    const truncatedPdf = new File(['%PDF-1.4'], 'sample.pdf', { type: 'application/pdf' });
    expect(await importFile(truncatedPdf)).toEqual({ ok: false, code: 'CORRUPTED' });

    const fakePdf = new File(['not actually a pdf'], 'fake.pdf', { type: 'application/pdf' });
    expect(await importFile(fakePdf)).toEqual({ ok: false, code: 'CORRUPTED' });
  });

  it('imports p1-basic.pdf and p4-header-footer.pdf with sourceType pdf', async () => {
    const p1 = await loadFixtureFile('p1-basic.pdf');
    const res1 = await importFile(p1);
    expect(res1.ok).toBe(true);
    if (res1.ok) {
      expect(res1.sourceType).toBe('pdf');
      expect(res1.result.questions).toHaveLength(4);
      expect(res1.result.questions.map((q) => q.correctLabels)).toEqual([
        ['A'],
        ['C'],
        ['B'],
        ['D'],
      ]);
    }

    const p4 = await loadFixtureFile('p4-header-footer.pdf');
    const res4 = await importFile(p4);
    expect(res4.ok).toBe(true);
    if (res4.ok) {
      expect(res4.sourceType).toBe('pdf');
      expect(res4.result.questions).toHaveLength(4);
      expect(res4.lines.some((l) => l.text.includes('TRƯỜNG THPT CHUYÊN'))).toBe(false);
    }
  });

  it('returns PDF_NO_TEXT for p5-no-text.pdf and PDF_ENCRYPTED for password-protected PDF', async () => {
    const p5 = await loadFixtureFile('p5-no-text.pdf');
    expect(await importFile(p5)).toEqual({ ok: false, code: 'PDF_NO_TEXT' });

    const encryptedPdf = [
      '%PDF-1.4',
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
      '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
      '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj',
      '4 0 obj << /Filter /Standard /V 1 /R 2 /O (0123456789abcdef0123456789abcdef) /U (0123456789abcdef0123456789abcdef) /P -4 >> endobj',
      'xref',
      '0 5',
      '0000000000 65535 f ',
      '0000000009 00000 n ',
      '0000000058 00000 n ',
      '0000000115 00000 n ',
      '0000000190 00000 n ',
      'trailer << /Size 5 /Root 1 0 R /Encrypt 4 0 R >>',
      'startxref',
      '320',
      '%%EOF',
    ].join('\n');
    const encryptedFile = new File([encryptedPdf], 'locked.pdf', { type: 'application/pdf' });
    expect(await importFile(encryptedFile)).toEqual({ ok: false, code: 'PDF_ENCRYPTED' });
  });

  it('returns NO_QUESTIONS when a valid PDF has readable text but no quiz questions', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([595, 842]);
    page.drawText('General reading notes without any multiple-choice questions inside.', {
      x: 50,
      y: 760,
      size: 12,
      font,
    });
    const pdfBytes = await doc.save();
    const file = new File([new Uint8Array(pdfBytes)], 'notes.pdf', { type: 'application/pdf' });
    expect(await importFile(file)).toEqual({ ok: false, code: 'NO_QUESTIONS' });
  });

  it('detects extensionless PDF from Android picker by magic bytes', async () => {
    const buf = await readFile(path.join(FIXTURES_DIR, 'p1-basic.pdf'));
    const file = new File([new Uint8Array(buf)], 'document:5678');
    const res = await importFile(file);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.sourceType).toBe('pdf');
      expect(res.result.questions).toHaveLength(4);
    }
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
