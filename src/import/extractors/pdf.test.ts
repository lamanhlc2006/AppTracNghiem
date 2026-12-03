import { readFile } from 'node:fs/promises';
import path from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import { describe, expect, it } from 'vitest';
import { parseQuestions } from '../parser/parseQuestions';
import { extractPdf, groupPdfTextItems, PdfExtractError } from './pdf';

interface ExpectedFixture {
  count: number;
  answers: string[][];
}

const FIXTURES_DIR = path.resolve(process.cwd(), 'tests/fixtures');

async function loadExpected(): Promise<Record<string, ExpectedFixture>> {
  const raw = await readFile(path.join(FIXTURES_DIR, 'expected.json'), 'utf8');
  return JSON.parse(raw) as Record<string, ExpectedFixture>;
}

async function readFixtureBuffer(fileName: string): Promise<ArrayBuffer> {
  const buf = await readFile(path.join(FIXTURES_DIR, fileName));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

function makeItem(str: string, x: number, y: number, width: number, height = 12): TextItem {
  return {
    str,
    dir: 'ltr',
    transform: [height, 0, 0, height, x, y],
    width,
    height,
    fontName: 'f1',
    hasEOL: false,
  };
}

describe('extractPdf (T10.1 & T10.2)', () => {
  it.each(['p1-basic.pdf', 'p2-inline.pdf', 'p3-answer-key.pdf', 'p4-header-footer.pdf'])(
    'extracts and parses %s matching expected.json',
    async (fileName) => {
      const expectedAll = await loadExpected();
      const expected = expectedAll[fileName]!;
      const buffer = await readFixtureBuffer(fileName);

      const lines = await extractPdf(buffer);
      expect(lines.length).toBeGreaterThan(0);
      expect(lines.every((l) => l.source === 'pdf')).toBe(true);

      if (fileName === 'p1-basic.pdf') {
        expect(new Set(lines.map((l) => l.page))).toEqual(new Set([1, 2]));
      }

      if (fileName === 'p4-header-footer.pdf') {
        const joined = lines.map((l) => l.text).join('\n');
        expect(joined).not.toContain('TRƯỜNG THPT CHUYÊN');
        expect(joined).not.toContain('Tài liệu ôn tập nội bộ');
        expect(lines.some((l) => /^\d+$/.test(l.text.trim()))).toBe(false);
      }

      const parsed = parseQuestions(lines);
      expect(parsed.questions).toHaveLength(expected.count);
      expect(parsed.questions.map((q) => q.correctLabels)).toEqual(expected.answers);
      expect(parsed.stats.needsReview).toBe(0);
    },
  );

  it('rejects scanned/image-only p5-no-text.pdf with PDF_NO_TEXT', async () => {
    const buffer = await readFixtureBuffer('p5-no-text.pdf');
    await expect(extractPdf(buffer)).rejects.toMatchObject({
      name: 'PdfExtractError',
      code: 'PDF_NO_TEXT',
    });
  });

  it('rejects password-protected PDF with PDF_ENCRYPTED', async () => {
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
    const bytes = new TextEncoder().encode(encryptedPdf);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

    await expect(extractPdf(buffer)).rejects.toMatchObject({
      name: 'PdfExtractError',
      code: 'PDF_ENCRYPTED',
    });
  });

  it('rejects corrupted PDF bytes with CORRUPTED', async () => {
    const bytes = new TextEncoder().encode('%PDF-1.4\ntruncated-corrupted-body');
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

    let caught: unknown;
    try {
      await extractPdf(buffer);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(PdfExtractError);
    expect((caught as PdfExtractError).code).toBe('CORRUPTED');
  });

  it('R-10.1: keeps repeated quiz lines that land on the same margin row of many pages', async () => {
    // Fixed line spacing makes "Câu #: ...", "A. Đúng", "Đáp án: A" fall on the same y in the
    // bottom band of several pages; they must not be stripped as running footers.
    const regularBytes = await readFile(path.join(FIXTURES_DIR, 'fonts/NotoSans-Regular.ttf'));
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    const font = await doc.embedFont(regularBytes);
    const lines: string[] = [];
    for (let i = 1; i <= 30; i += 1) {
      lines.push(`Câu ${i}: Mệnh đề số ${i} là đúng hay sai?`, 'A. Đúng', 'B. Sai', 'Đáp án: A');
    }
    let page = doc.addPage([595, 842]);
    page.drawText('Đề ôn tập Đúng/Sai', { x: 50, y: 815, size: 10, font });
    let y = 790;
    for (const text of lines) {
      if (y < 50) {
        page = doc.addPage([595, 842]);
        page.drawText('Đề ôn tập Đúng/Sai', { x: 50, y: 815, size: 10, font });
        y = 790;
      }
      page.drawText(text, { x: 50, y, size: 12, font });
      y -= 18;
    }
    const bytes = await doc.save();
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

    const extracted = await extractPdf(buffer as ArrayBuffer);
    // The real running header is still removed
    expect(extracted.some((l) => l.text.includes('Đề ôn tập Đúng/Sai'))).toBe(false);

    const result = parseQuestions(extracted);
    expect(result.questions).toHaveLength(30);
    for (const q of result.questions) {
      expect(q.options.map((o) => o.text)).toEqual(['Đúng', 'Sai']);
      expect(q.correctLabels).toEqual(['A']);
    }
  });

  it('detects bold PDF font as secondary formatting signal for correct answers', async () => {
    const regularBytes = await readFile(path.join(FIXTURES_DIR, 'fonts/NotoSans-Regular.ttf'));
    const boldBytes = await readFile(path.join(FIXTURES_DIR, 'fonts/NotoSans-Bold.ttf'));

    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    const regular = await doc.embedFont(regularBytes);
    const bold = await doc.embedFont(boldBytes);

    const page = doc.addPage([595, 842]);
    let y = 780;
    const sample = [
      {
        q: 'Câu 1: Ngôn ngữ chạy trong trình duyệt là gì?',
        opts: ['Python', 'JavaScript', 'C++', 'Go'],
        correct: 1,
      },
      {
        q: 'Câu 2: Giao thức truyền siêu văn bản an toàn là gì?',
        opts: ['FTP', 'SMTP', 'HTTPS', 'DNS'],
        correct: 2,
      },
      {
        q: 'Câu 3: Hệ điều hành mã nguồn mở phổ biến là gì?',
        opts: ['Linux', 'DOS', 'macOS', 'iOS'],
        correct: 0,
      },
    ];

    for (const item of sample) {
      page.drawText(item.q, { x: 50, y, size: 12, font: regular });
      y -= 20;
      item.opts.forEach((opt, idx) => {
        const label = ['A', 'B', 'C', 'D'][idx]!;
        page.drawText(`${label}. ${opt}`, {
          x: 64,
          y,
          size: 11,
          font: idx === item.correct ? bold : regular,
        });
        y -= 18;
      });
      y -= 12;
    }

    const pdfBytes = await doc.save();
    const buffer = new Uint8Array(pdfBytes).buffer;

    const lines = await extractPdf(buffer);
    const jsOptionLine = lines.find((l) => l.text.includes('JavaScript'));
    expect(jsOptionLine?.runs.some((r) => r.bold === true)).toBe(true);

    const parsed = parseQuestions(lines);
    expect(parsed.questions).toHaveLength(3);
    expect(parsed.questions.map((q) => q.correctLabels)).toEqual([['B'], ['C'], ['A']]);
    expect(parsed.questions.every((q) => q.correctSource === 'formatting')).toBe(true);
  });

  it('groups items within |Δy| <= 0.5*height, sorts y desc / x asc, and inserts space on x gap', () => {
    // Out-of-order items:
    // - Line at y=700: "Câu 1:" (x=50, w=36) + "Thủ" (x=92, gap=6 > 0.25*12=3) + "đô?" (x=115, gap=3 -> no space? Wait: "Thủ " already or gap=6)
    // - Sub-item on same line with slight y jitter (y=703, |Δy|=3 <= 6): "đô?" at x=120
    // - Adjacent pieces on same line with tiny kerning gap (x=50+36=86 -> x=87, gap=1 <= 3): no extra space
    // - Second line lower down at y=680: "A. Hà Nội"
    const items: TextItem[] = [
      makeItem('A. Hà Nội', 50, 680, 55, 12),
      makeItem('đô?', 120, 703, 22, 12),
      makeItem('1:', 72, 700, 12, 12), // gap from x=50+21=71 is 1 <= 3 -> joined directly as "Câu1:" vs gap > 3
      makeItem('Thủ', 92, 700, 22, 12), // gap from x=72+12=84 is 8 > 3 -> space inserted
      makeItem('Câu', 50, 700, 21, 12),
    ];

    const lines = groupPdfTextItems(items, 1, 0);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({
      text: 'Câu1: Thủ đô?',
      source: 'pdf',
      page: 1,
      index: 0,
    });
    expect(lines[1]).toMatchObject({
      text: 'A. Hà Nội',
      source: 'pdf',
      page: 1,
      index: 1,
    });
  });
});
