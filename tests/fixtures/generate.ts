import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

async function main(): Promise<void> {
  const outDir = path.dirname(fileURLToPath(import.meta.url));
  await mkdir(outDir, { recursive: true });

  const q4 = SAMPLE_QUESTIONS;
  const q3 = SAMPLE_QUESTIONS.slice(0, 3);

  const specs: { fileName: string; doc: Document; questions: SampleQuestion[] }[] = [
    { fileName: 'd1-basic.docx', doc: makeBasicDoc(q4), questions: q4 },
    { fileName: 'd2-bold.docx', doc: makeFormattingDoc(q4, 'bold'), questions: q4 },
    { fileName: 'd3-underline.docx', doc: makeFormattingDoc(q4, 'underline'), questions: q4 },
    { fileName: 'd4-red.docx', doc: makeFormattingDoc(q4, 'red'), questions: q4 },
    { fileName: 'd5-highlight.docx', doc: makeFormattingDoc(q4, 'highlight'), questions: q4 },
    { fileName: 'd6-numbering.docx', doc: makeNumberingDoc(q4), questions: q4 },
    { fileName: 'd7-answer-table.docx', doc: makeAnswerTableDoc(q4), questions: q4 },
    { fileName: 'd8-image.docx', doc: makeImageDoc(q3), questions: q3 },
  ];

  const expected: Record<string, ExpectedEntry> = {};

  for (const spec of specs) {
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

  await writeFile(path.join(outDir, 'expected.json'), `${JSON.stringify(expected, null, 2)}\n`);
  console.log(`Generated ${specs.length} docx fixtures + d9-fake.docx in ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
