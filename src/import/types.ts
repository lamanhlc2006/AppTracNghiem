export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string; // hex 'FF0000', đã chuẩn hoá in hoa, không '#'
  highlight?: string; // 'yellow' | hex shading ...
}

export interface DocLine {
  text: string; // = runs.map(r => r.text).join('')
  runs: TextRun[];
  source: 'docx' | 'pdf' | 'text';
  page?: number; // pdf
  index: number; // số thứ tự dòng, dùng cho thông báo lỗi
  inTable?: { row: number; col: number };
}

export interface ParsedQuestion {
  sourceNumber?: number;
  text: string;
  options: { label: string; text: string; lockPosition: boolean }[];
  correctLabels: string[]; // ['B'] hoặc ['A','C']
  correctSource?: 'answer-line' | 'answer-key' | 'star-marker' | 'formatting';
  type: 'single' | 'multi';
  explanation?: string;
  warnings: ParseWarningCode[];
  lineRange: [number, number];
}

export type ParseWarningCode =
  | 'NO_CORRECT_ANSWER'
  | 'TOO_FEW_OPTIONS'
  | 'DUPLICATE_LABEL'
  | 'LABEL_GAP'
  | 'CONFLICTING_ANSWERS'
  | 'ANSWER_LABEL_NOT_FOUND'
  | 'HAS_IMAGE'
  | 'HAS_EQUATION'
  | 'AMBIGUOUS_FORMATTING'
  | 'NUMBER_SEQUENCE_GAP';

export interface ParseResult {
  questions: ParsedQuestion[];
  warnings: { code: string; message: string; lineIndex?: number }[]; // cảnh báo cấp tài liệu
  stats: { lines: number; questions: number; withAnswer: number; needsReview: number };
}

export interface DocxFlags {
  hasImage?: number[];
  hasEquation?: number[];
}

export interface ParseOptions {
  allowNumberedQuestions?: 'auto' | boolean; // mặc định 'auto'
  useFormatting?: boolean; // mặc định true
  maxOptions?: number; // mặc định 8 (A–H)
  flags?: DocxFlags;
}

export type ImportErrorCode =
  | 'DOC_LEGACY'
  | 'UNSUPPORTED_TYPE'
  | 'CORRUPTED'
  | 'PDF_NO_TEXT'
  | 'PDF_ENCRYPTED'
  | 'NO_QUESTIONS'
  | 'FILE_TOO_LARGE';
