// @vitest-environment jsdom
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseQuestions } from '../parser/parseQuestions';
import { extractDocx, M_NS, W_NS } from './docx';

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
    'd6-numbering.docx',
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

  it('D7: extracts answer table from d7-answer-table.docx and parses answers', async () => {
    const expectedAll = await loadExpected();
    const expected = expectedAll['d7-answer-table.docx']!;
    const buffer = await readFixtureBuffer('d7-answer-table.docx');

    const extracted = await extractDocx(buffer);
    expect(extracted.lines.some((l) => l.inTable !== undefined)).toBe(true);

    const parsed = parseQuestions(extracted.lines);
    expect(parsed.questions).toHaveLength(expected.count);
    expect(parsed.questions.map((q) => q.correctLabels)).toEqual(expected.answers);
    expect(parsed.questions[0]?.correctSource).toBe('answer-key');
  });

  it('D8: parses d8-image.docx and attaches HAS_IMAGE warning to question with image', async () => {
    const expectedAll = await loadExpected();
    const expected = expectedAll['d8-image.docx']!;
    const buffer = await readFixtureBuffer('d8-image.docx');

    const extracted = await extractDocx(buffer);
    expect(extracted.flags.hasImage).toHaveLength(1);

    const parsed = parseQuestions(extracted.lines, { flags: extracted.flags });
    expect(parsed.questions).toHaveLength(expected.count);
    expect(parsed.questions.map((q) => q.correctLabels)).toEqual(expected.answers);
    expect(parsed.questions[0]?.warnings).not.toContain('HAS_IMAGE');
    expect(parsed.questions[1]?.warnings).toContain('HAS_IMAGE');
    expect(parsed.questions[2]?.warnings).not.toContain('HAS_IMAGE');
  });

  it('extracts content controls (w:sdt) and equations (m:oMath) with HAS_EQUATION', async () => {
    const zip = new JSZip();
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="${W_NS}" xmlns:m="${M_NS}">
        <w:body>
          <w:sdt>
            <w:sdtContent>
              <w:p>
                <w:r><w:t>Câu 1: Giá trị của </w:t></w:r>
                <m:oMath><m:r><m:t>x^2</m:t></m:r></m:oMath>
                <w:r><w:t> khi x = 2?</w:t></w:r>
              </w:p>
              <w:p><w:r><w:t>A. 2</w:t></w:r></w:p>
              <w:p><w:r><w:t>B. 4</w:t></w:r></w:p>
              <w:p><w:r><w:t>Đáp án: B</w:t></w:r></w:p>
            </w:sdtContent>
          </w:sdt>
        </w:body>
      </w:document>`;
    zip.file('word/document.xml', xml);
    const buffer = await zip.generateAsync({ type: 'arraybuffer' });

    const extracted = await extractDocx(buffer);
    const parsed = parseQuestions(extracted.lines, { flags: extracted.flags });

    expect(parsed.questions).toHaveLength(1);
    expect(parsed.questions[0]?.text).toBe('Giá trị của [công thức] khi x = 2?');
    expect(parsed.questions[0]?.warnings).toContain('HAS_EQUATION');
  });
});

describe('extractDocx — review fixes (Phase 2)', () => {
  async function extractXml(bodyXml: string, extraFiles: Record<string, string> = {}) {
    const zip = new JSZip();
    zip.file(
      'word/document.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="${W_NS}" xmlns:m="${M_NS}"><w:body>${bodyXml}</w:body></w:document>`,
    );
    for (const [name, content] of Object.entries(extraFiles)) {
      zip.file(name, content);
    }
    return extractDocx(await zip.generateAsync({ type: 'arraybuffer' }));
  }

  it('R-2.1: skips hidden text (w:vanish), directly or via a character style', async () => {
    const styles = `<?xml version="1.0" encoding="UTF-8"?>
      <w:styles xmlns:w="${W_NS}">
        <w:style w:type="character" w:styleId="An"><w:rPr><w:vanish/></w:rPr></w:style>
      </w:styles>`;
    const { lines } = await extractXml(
      `<w:p><w:r><w:t>D. Con mèo</w:t></w:r></w:p>
       <w:p><w:r><w:rPr><w:vanish/></w:rPr><w:t>Ghi chú ẩn: đáp án là B</w:t></w:r></w:p>
       <w:p><w:r><w:t xml:space="preserve">Hiện </w:t></w:r><w:r><w:rPr><w:rStyle w:val="An"/></w:rPr><w:t>ẩn</w:t></w:r></w:p>`,
      { 'word/styles.xml': styles },
    );
    expect(lines.map((l) => l.text)).toEqual(['D. Con mèo', 'Hiện']);
  });

  it('R-2.3: flags MathType objects (w:object) as equations', async () => {
    const { lines, flags } = await extractXml(
      `<w:p><w:r><w:t xml:space="preserve">Câu 1: Tính </w:t></w:r><w:r><w:object><v:shape xmlns:v="urn:schemas-microsoft-com:vml"/></w:object></w:r></w:p>`,
    );
    expect(lines[0]?.text).toBe('Câu 1: Tính [công thức]');
    expect(flags.hasEquation).toEqual([0]);
  });

  it('R-2.3: reads text inside w:fldSimple and w:customXml', async () => {
    const { lines } = await extractXml(
      `<w:p><w:fldSimple w:instr="PAGE"><w:r><w:t>Câu 1</w:t></w:r></w:fldSimple><w:customXml><w:r><w:t>: Hỏi?</w:t></w:r></w:customXml></w:p>`,
    );
    expect(lines[0]?.text).toBe('Câu 1: Hỏi?');
  });

  it('R-2.4: auto-number label takes the paragraph-mark formatting', async () => {
    const numbering = `<?xml version="1.0" encoding="UTF-8"?>
      <w:numbering xmlns:w="${W_NS}">
        <w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="upperLetter"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum>
        <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
      </w:numbering>`;
    const { lines } = await extractXml(
      `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:rPr><w:b/></w:rPr></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Hà Nội</w:t></w:r></w:p>`,
      { 'word/numbering.xml': numbering },
    );
    expect(lines[0]?.text).toBe('A. Hà Nội');
    expect(lines[0]?.runs[0]?.bold).toBe(true);
  });
});
