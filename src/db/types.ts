export type ID = string; // crypto.randomUUID()

export interface Deck {
  id: ID;
  name: string;
  description?: string;
  sourceFileName?: string;
  sourceType: 'docx' | 'pdf' | 'manual' | 'backup';
  questionCount: number; // cache, cập nhật khi thêm/xoá câu
  createdAt: number; // epoch ms
  updatedAt: number;
  lastStudiedAt?: number;
}

export interface QuestionOption {
  id: ID;
  text: string;
  lockPosition?: boolean; // "Tất cả đều đúng", "Cả A và B"... -> không xáo vị trí
}

export interface Question {
  id: ID;
  deckId: ID;
  order: number; // thứ tự gốc trong tài liệu
  sourceNumber?: number; // số "Câu 12" gốc
  text: string;
  options: QuestionOption[]; // 2..8 đáp án
  correctOptionIds: ID[]; // >=1 phần tử; >1 => multi
  type: 'single' | 'multi';
  explanation?: string;
  bookmarked: 0 | 1; // number để index được
  needsReview: 0 | 1; // parse không chắc chắn / thiếu đáp án
  warnings?: string[]; // mã cảnh báo từ parser
  createdAt: number;
  updatedAt: number;
}

export interface ExamDraft {
  selections: Record<ID, ID[]>;
  flagged: ID[];
}

export interface Attempt {
  id: ID;
  deckId: ID;
  mode: 'practice' | 'exam' | 'wrong' | 'srs' | 'bookmark';
  startedAt: number;
  finishedAt?: number;
  durationSec?: number;
  total: number;
  correct: number;
  queue?: ID[];
  cursor?: number;
  seed?: number;
  /** Exam only: in-progress selections and review flags, saved so a reload does not lose work. */
  examDraft?: ExamDraft;
  settings: {
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    timeLimitSec?: number;
    count?: number;
  };
}

export interface AttemptAnswer {
  id: ID;
  attemptId: ID;
  questionId: ID;
  deckId: ID;
  selectedOptionIds: ID[];
  isCorrect: boolean;
  answeredAt: number;
  timeMs: number;
}

export interface ReviewState {
  questionId: ID; // primary key
  deckId: ID;
  box: 1 | 2 | 3 | 4 | 5; // Leitner
  dueAt: number;
  lastReviewedAt?: number;
  firstReviewedAt?: number;
  timesSeen: number;
  timesCorrect: number;
  timesWrong: number;
  lastResult?: 'correct' | 'wrong';
  correctStreak?: number;
}

export interface SourceFile {
  id: ID;
  deckId: ID;
  fileName: string;
  mime: string;
  size: number;
  blob: Blob;
  createdAt: number;
}

export interface Setting {
  key: string;
  value: unknown;
}
