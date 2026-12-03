import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fontkit from '@pdf-lib/fontkit';
import {
  AlignmentType,
  Document,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  WidthType,
} from 'docx';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

interface SampleQuestion {
  text: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation?: string;
}

interface ExpectedEntry {
  count: number;
  answers: string[][];
}

const LABELS = ['A', 'B', 'C', 'D'] as const;

const SAMPLE_QUESTIONS: SampleQuestion[] = [
  {
    text: 'Thủ đô của nước Việt Nam là thành phố nào?',
    options: ['Hà Nội', 'Huế', 'Đà Nẵng', 'Cần Thơ'],
    correctIndex: 0,
    explanation: 'Hà Nội là thủ đô của nước Cộng hoà xã hội chủ nghĩa Việt Nam.',
  },
  {
    text: 'Sông nào dài nhất chảy qua vùng Đồng bằng sông Cửu Long?',
    options: ['Sông Hồng', 'Sông Mã', 'Sông Mê Kông (Cửu Long)', 'Sông Đà'],
    correctIndex: 2,
  },
  {
    text: 'Đỉnh núi cao nhất Việt Nam nằm ở dãy núi nào?',
    options: ['Trường Sơn', 'Hoàng Liên Sơn', 'Tam Đảo', 'Bạch Mã'],
    correctIndex: 1,
  },
  {
    text: 'Ngày Quốc khánh nước Cộng hoà xã hội chủ nghĩa Việt Nam là ngày nào?',
    options: ['30/04', '19/05', '01/05', '02/09'],
    correctIndex: 3,
  },
];

// 1x1 pixel red PNG
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';

function makeFormattingDoc(
  questions: SampleQuestion[],
  styleKind: 'bold' | 'underline' | 'red' | 'highlight',
): Document {
  const children: Paragraph[] = [];

  questions.forEach((q, qIdx) => {
    children.push(new Paragraph({ text: `Câu ${qIdx + 1}: ${q.text}` }));

    q.options.forEach((optText, optIdx) => {
      const isCorrect = optIdx === q.correctIndex;
      const label = `${LABELS[optIdx]}. `;
      if (!isCorrect) {
        children.push(new Paragraph({ text: `${label}${optText}` }));
        return;
      }

      if (styleKind === 'bold') {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: label, bold: true }), new TextRun({ text: optText })],
          }),
        );
      } else if (styleKind === 'underline') {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: label, underline: { type: UnderlineType.SINGLE } }),
              new TextRun({ text: optText }),
            ],
          }),
        );
      } else if (styleKind === 'red') {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `${label}${optText}`, color: 'FF0000' })],
          }),
        );
      } else {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `${label}${optText}`, highlight: 'yellow' })],
          }),
        );
      }
    });
  });

  return new Document({ sections: [{ children }] });
}

function makeBasicDoc(questions: SampleQuestion[]): Document {
  const children: Paragraph[] = [new Paragraph({ text: 'ĐỀ ÔN TẬP KIẾN THỨC CHUNG' })];

  questions.forEach((q, qIdx) => {
    children.push(new Paragraph({ text: `Câu ${qIdx + 1}: ${q.text}` }));
    q.options.forEach((optText, optIdx) => {
      children.push(new Paragraph({ text: `${LABELS[optIdx]}. ${optText}` }));
    });
    children.push(new Paragraph({ text: `Đáp án: ${LABELS[q.correctIndex]}` }));
    if (q.explanation) {
      children.push(new Paragraph({ text: `Giải thích: ${q.explanation}` }));
    }
  });

  return new Document({ sections: [{ children }] });
}

function makeAnswerTableDoc(questions: SampleQuestion[]): Document {
  const children: (Paragraph | Table)[] = [];

  questions.forEach((q, qIdx) => {
    children.push(new Paragraph({ text: `Câu ${qIdx + 1}: ${q.text}` }));
    q.options.forEach((optText, optIdx) => {
      children.push(new Paragraph({ text: `${LABELS[optIdx]}. ${optText}` }));
    });
  });

  children.push(new Paragraph({ text: 'ĐÁP ÁN' }));

  const numberCells = questions.map(
    (_, idx) =>
      new TableCell({
        children: [new Paragraph({ text: String(idx + 1) })],
        width: { size: 25, type: WidthType.PERCENTAGE },
      }),
  );
  const answerCells = questions.map(
    (q) =>
      new TableCell({
        children: [new Paragraph({ text: LABELS[q.correctIndex]! })],
        width: { size: 25, type: WidthType.PERCENTAGE },
      }),
  );

  children.push(
    new Table({
      rows: [new TableRow({ children: numberCells }), new TableRow({ children: answerCells })],
    }),
  );

  return new Document({ sections: [{ children }] });
}

function makeImageDoc(questions: SampleQuestion[]): Document {
  const pngBuffer = Buffer.from(TINY_PNG_BASE64, 'base64');
  const children: Paragraph[] = [];

  questions.forEach((q, qIdx) => {
    if (qIdx === 1) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `Câu ${qIdx + 1}: ${q.text} ` }),
            new ImageRun({
              type: 'png',
              data: pngBuffer,
              transformation: { width: 32, height: 32 },
            }),
          ],
        }),
      );
    } else {
      children.push(new Paragraph({ text: `Câu ${qIdx + 1}: ${q.text}` }));
    }

    q.options.forEach((optText, optIdx) => {
      children.push(new Paragraph({ text: `${LABELS[optIdx]}. ${optText}` }));
    });
    children.push(new Paragraph({ text: `Đáp án: ${LABELS[q.correctIndex]}` }));
  });

  return new Document({ sections: [{ children }] });
}

function makeNumberingDoc(questions: SampleQuestion[]): Document {
  const children: Paragraph[] = [];

  questions.forEach((q, qIdx) => {
    children.push(
      new Paragraph({
        text: q.text,
        numbering: { reference: 'question-num', level: 0 },
      }),
    );

    q.options.forEach((optText) => {
      children.push(
        new Paragraph({
          text: optText,
          numbering: { reference: 'option-num', level: 0, instance: qIdx + 1 },
        }),
      );
    });

    children.push(new Paragraph({ text: `Đáp án: ${LABELS[q.correctIndex]}` }));
  });

  return new Document({
    numbering: {
      config: [
        {
          reference: 'question-num',
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: 'Câu %1:',
              alignment: AlignmentType.LEFT,
            },
          ],
        },
        {
          reference: 'option-num',
          levels: [
            {
              level: 0,
              format: LevelFormat.UPPER_LETTER,
              text: '%1.',
              alignment: AlignmentType.LEFT,
            },
          ],
        },
      ],
    },
    sections: [{ children }],
  });
}

async function createPdfWithFont(fontBytes: Buffer): Promise<{ doc: PDFDocument; font: PDFFont }> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(fontBytes);
  return { doc, font };
}

function addA4Page(doc: PDFDocument): PDFPage {
  return doc.addPage([595, 842]);
}

async function makeBasicPdf(questions: SampleQuestion[], fontBytes: Buffer): Promise<Uint8Array> {
  const { doc, font } = await createPdfWithFont(fontBytes);
  const perPage = 2;

  for (let pageIdx = 0; pageIdx < Math.ceil(questions.length / perPage); pageIdx += 1) {
    const page = addA4Page(doc);
    let y = 780;
    if (pageIdx === 0) {
      page.drawText('ĐỀ ÔN TẬP PDF CƠ BẢN', { x: 50, y, size: 14, font });
      y -= 28;
    }

    const slice = questions.slice(pageIdx * perPage, (pageIdx + 1) * perPage);
    slice.forEach((q, localIdx) => {
      const qNum = pageIdx * perPage + localIdx + 1;
      page.drawText(`Câu ${qNum}: ${q.text}`, { x: 50, y, size: 12, font });
      y -= 20;
      q.options.forEach((optText, optIdx) => {
        page.drawText(`${LABELS[optIdx]}. ${optText}`, { x: 64, y, size: 11, font });
        y -= 18;
      });
      page.drawText(`Đáp án: ${LABELS[q.correctIndex]}`, { x: 50, y, size: 11, font });
      y -= 18;
      if (q.explanation) {
        page.drawText(`Giải thích: ${q.explanation}`, { x: 50, y, size: 11, font });
        y -= 18;
      }
      y -= 14;
    });
  }

  return doc.save();
}

async function makeInlinePdf(questions: SampleQuestion[], fontBytes: Buffer): Promise<Uint8Array> {
  const { doc, font } = await createPdfWithFont(fontBytes);
  const page = addA4Page(doc);
  let y = 780;

  questions.forEach((q, qIdx) => {
    page.drawText(`Câu ${qIdx + 1}: ${q.text}`, { x: 50, y, size: 12, font });
    y -= 22;

    // Place all 4 options on the same baseline y with horizontal spacing to test x-grouping
    let x = 50;
    q.options.forEach((optText, optIdx) => {
      const chunk = `${LABELS[optIdx]}. ${optText}`;
      page.drawText(chunk, { x, y, size: 11, font });
      x += font.widthOfTextAtSize(chunk, 11) + 22;
    });
    y -= 20;

    page.drawText(`Đáp án: ${LABELS[q.correctIndex]}`, { x: 50, y, size: 11, font });
    y -= 26;
  });

  return doc.save();
}

async function makeAnswerKeyPdf(
  questions: SampleQuestion[],
  fontBytes: Buffer,
): Promise<Uint8Array> {
  const { doc, font } = await createPdfWithFont(fontBytes);
  const page = addA4Page(doc);
  let y = 780;

  questions.forEach((q, qIdx) => {
    page.drawText(`Câu ${qIdx + 1}: ${q.text}`, { x: 50, y, size: 12, font });
    y -= 20;
    q.options.forEach((optText, optIdx) => {
      page.drawText(`${LABELS[optIdx]}. ${optText}`, { x: 64, y, size: 11, font });
      y -= 18;
    });
    y -= 10;
  });

  y -= 10;
  page.drawText('ĐÁP ÁN', { x: 50, y, size: 12, font });
  y -= 20;
  const keyLine = questions.map((q, idx) => `${idx + 1}.${LABELS[q.correctIndex]}`).join('   ');
  page.drawText(keyLine, { x: 50, y, size: 11, font });

  return doc.save();
}

async function makeHeaderFooterPdf(
  questions: SampleQuestion[],
  fontBytes: Buffer,
): Promise<Uint8Array> {
  const { doc, font } = await createPdfWithFont(fontBytes);
  const pages = [addA4Page(doc), addA4Page(doc), addA4Page(doc)];
  const totalPages = pages.length;

  pages.forEach((page, pageIdx) => {
    page.drawText('TRƯỜNG THPT CHUYÊN - ĐỀ ÔN TẬP TRẮC NGHIỆM 2026', {
      x: 50,
      y: 810,
      size: 10,
      font,
    });
    page.drawText(`Tài liệu ôn tập nội bộ - Trang ${pageIdx + 1} / ${totalPages}`, {
      x: 50,
      y: 42,
      size: 10,
      font,
    });
    // Also place bare page numbers on pages 2-3 to test standalone page-number stripping
    if (pageIdx > 0) {
      page.drawText(`${pageIdx + 1}`, { x: 295, y: 24, size: 10, font });
    }
  });

  // Page 1: Q1 + first half of Q2 near the bottom margin (y > 140 so outside footer band)
  const p1 = pages[0]!;
  let y1 = 740;
  const q1 = questions[0]!;
  p1.drawText(`Câu 1: ${q1.text}`, { x: 50, y: y1, size: 12, font });
  y1 -= 20;
  q1.options.forEach((optText, optIdx) => {
    p1.drawText(`${LABELS[optIdx]}. ${optText}`, { x: 64, y: y1, size: 11, font });
    y1 -= 18;
  });
  p1.drawText(`Đáp án: ${LABELS[q1.correctIndex]}`, { x: 50, y: y1, size: 11, font });

  const q2 = questions[1]!;
  let yQ2Top = 250;
  p1.drawText(`Câu 2: ${q2.text}`, { x: 50, y: yQ2Top, size: 12, font });
  yQ2Top -= 20;
  for (let optIdx = 0; optIdx < 2; optIdx += 1) {
    p1.drawText(`${LABELS[optIdx]}. ${q2.options[optIdx]}`, {
      x: 64,
      y: yQ2Top,
      size: 11,
      font,
    });
    yQ2Top -= 18;
  }

  // Page 2: second half of Q2 (immediately after page 1 footer / page 2 header) + Q3
  const p2 = pages[1]!;
  let y2 = 740;
  for (let optIdx = 2; optIdx < 4; optIdx += 1) {
    p2.drawText(`${LABELS[optIdx]}. ${q2.options[optIdx]}`, { x: 64, y: y2, size: 11, font });
    y2 -= 18;
  }
  p2.drawText(`Đáp án: ${LABELS[q2.correctIndex]}`, { x: 50, y: y2, size: 11, font });
  y2 -= 30;

  const q3 = questions[2]!;
  p2.drawText(`Câu 3: ${q3.text}`, { x: 50, y: y2, size: 12, font });
  y2 -= 20;
  q3.options.forEach((optText, optIdx) => {
    p2.drawText(`${LABELS[optIdx]}. ${optText}`, { x: 64, y: y2, size: 11, font });
    y2 -= 18;
  });
  p2.drawText(`Đáp án: ${LABELS[q3.correctIndex]}`, { x: 50, y: y2, size: 11, font });

  // Page 3: Q4
  const p3 = pages[2]!;
  let y3 = 740;
  const q4 = questions[3]!;
  p3.drawText(`Câu 4: ${q4.text}`, { x: 50, y: y3, size: 12, font });
  y3 -= 20;
  q4.options.forEach((optText, optIdx) => {
    p3.drawText(`${LABELS[optIdx]}. ${optText}`, { x: 64, y: y3, size: 11, font });
    y3 -= 18;
  });
  p3.drawText(`Đáp án: ${LABELS[q4.correctIndex]}`, { x: 50, y: y3, size: 11, font });
  y3 -= 18;
  if (q4.explanation) {
    p3.drawText(`Giải thích: ${q4.explanation}`, { x: 50, y: y3, size: 11, font });
  }

  return doc.save();
}

async function makeNoTextPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = addA4Page(doc);
  page.drawRectangle({
    x: 50,
    y: 120,
    width: 495,
    height: 640,
    color: rgb(0.95, 0.95, 0.95),
    borderColor: rgb(0.3, 0.3, 0.3),
    borderWidth: 2,
  });
  page.drawRectangle({
    x: 80,
    y: 520,
    width: 420,
    height: 160,
    color: rgb(0.85, 0.88, 0.92),
  });
  return doc.save();
}

async function main(): Promise<void> {
  const outDir = path.dirname(fileURLToPath(import.meta.url));
  await mkdir(outDir, { recursive: true });
  const pdfOnly = process.argv.includes('--pdf-only');

  const q4 = SAMPLE_QUESTIONS;
  const q3 = SAMPLE_QUESTIONS.slice(0, 3);

  const expectedPath = path.join(outDir, 'expected.json');
  let expected: Record<string, ExpectedEntry> = {};
  if (pdfOnly) {
    try {
      expected = JSON.parse(await readFile(expectedPath, 'utf8')) as Record<string, ExpectedEntry>;
    } catch {
      expected = {};
    }
  }

  const docxSpecs: { fileName: string; doc: Document; questions: SampleQuestion[] }[] = [
    { fileName: 'd1-basic.docx', doc: makeBasicDoc(q4), questions: q4 },
    { fileName: 'd2-bold.docx', doc: makeFormattingDoc(q4, 'bold'), questions: q4 },
    { fileName: 'd3-underline.docx', doc: makeFormattingDoc(q4, 'underline'), questions: q4 },
    { fileName: 'd4-red.docx', doc: makeFormattingDoc(q4, 'red'), questions: q4 },
    { fileName: 'd5-highlight.docx', doc: makeFormattingDoc(q4, 'highlight'), questions: q4 },
    { fileName: 'd6-numbering.docx', doc: makeNumberingDoc(q4), questions: q4 },
    { fileName: 'd7-answer-table.docx', doc: makeAnswerTableDoc(q4), questions: q4 },
    { fileName: 'd8-image.docx', doc: makeImageDoc(q3), questions: q3 },
  ];

  if (!pdfOnly) {
    for (const spec of docxSpecs) {
      const buffer = await Packer.toBuffer(spec.doc);
      await writeFile(path.join(outDir, spec.fileName), buffer);
      expected[spec.fileName] = {
        count: spec.questions.length,
        answers: spec.questions.map((q) => [LABELS[q.correctIndex]!]),
      };
    }

    await writeFile(
      path.join(outDir, 'd9-fake.docx'),
      'Đây là file văn bản thuần được đổi đuôi thành .docx để kiểm tra lỗi CORRUPTED.\n',
      'utf8',
    );
  }

  const regularFont = await readFile(path.join(outDir, 'fonts', 'NotoSans-Regular.ttf'));
  const pdfSpecs: { fileName: string; bytes: Uint8Array; questions: SampleQuestion[] }[] = [
    { fileName: 'p1-basic.pdf', bytes: await makeBasicPdf(q4, regularFont), questions: q4 },
    { fileName: 'p2-inline.pdf', bytes: await makeInlinePdf(q4, regularFont), questions: q4 },
    {
      fileName: 'p3-answer-key.pdf',
      bytes: await makeAnswerKeyPdf(q4, regularFont),
      questions: q4,
    },
    {
      fileName: 'p4-header-footer.pdf',
      bytes: await makeHeaderFooterPdf(q4, regularFont),
      questions: q4,
    },
  ];

  for (const spec of pdfSpecs) {
    await writeFile(path.join(outDir, spec.fileName), spec.bytes);
    expected[spec.fileName] = {
      count: spec.questions.length,
      answers: spec.questions.map((q) => [LABELS[q.correctIndex]!]),
    };
  }

  await writeFile(path.join(outDir, 'p5-no-text.pdf'), await makeNoTextPdf());

  await writeFile(expectedPath, `${JSON.stringify(expected, null, 2)}\n`);
  console.log(
    `Generated ${pdfOnly ? 0 : docxSpecs.length} docx + ${pdfSpecs.length + 1} pdf fixtures in ${outDir}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
