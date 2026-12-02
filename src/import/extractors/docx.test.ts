// @vitest-environment jsdom
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseQuestions } from '../parser/parseQuestions';
import { extractDocx, W_NS } from './docx';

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

describe('extractDocx', () => {
  it.each([
    'd1-basic.docx',
    'd2-bold.docx',
    'd3-underline.docx',
    'd4-red.docx',
    'd5-highlight.docx',
  ])('extracts and parses %s matching expected.json', async (fileName) => {
    const expectedAll = await loadExpected();
    const expected = expectedAll[fileName]!;
    const buffer = await readFixtureBuffer(fileName);

    const extracted = await extractDocx(buffer);
    const parsed = parseQuestions(extracted.lines);

    expect(parsed.questions).toHaveLength(expected.count);
    expect(parsed.questions.map((q) => q.correctLabels)).toEqual(expected.answers);
    expect(parsed.stats.needsReview).toBe(0);
  });

  it('handles w:tab, w:br, w:shd, w:ins and skips w:delText', async () => {
    const zip = new JSZip();
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="${W_NS}">
        <w:body>
          <w:p>
            <w:r><w:t>Câu 1:</w:t><w:tab/><w:t>Thủ đô?</w:t><w:br/><w:t>A. Hà Nội</w:t></w:r>
          </w:p>
          <w:p>
            <w:r><w:rPr><w:shd w:fill="FFFF00"/></w:rPr><w:t>B. Huế</w:t></w:r>
            <w:del><w:r><w:delText> (đã xoá)</w:delText></w:r></w:del>
            <w:ins><w:r><w:t> mới</w:t></w:r></w:ins>
          </w:p>
        </w:body>
      </w:document>`;
    zip.file('word/document.xml', xml);
    const buffer = await zip.generateAsync({ type: 'arraybuffer' });

    const extracted = await extractDocx(buffer);
    expect(extracted.lines.map((l) => l.text)).toEqual([
      'Câu 1: Thủ đô?',
      'A. Hà Nội',
      'B. Huế mới',
    ]);
    expect(extracted.lines[2]?.runs[0]?.highlight).toBe('FFFF00');
  });
});
