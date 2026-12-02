import { db } from '../db';
import type { ID, Question, QuestionOption } from '../types';
import type { ParsedQuestion, ParseWarningCode } from '../../import/types';
import { newId } from '../../lib/id';

const REVIEW_WARNING_CODES = new Set<string>([
  'NO_CORRECT_ANSWER',
  'TOO_FEW_OPTIONS',
  'CONFLICTING_ANSWERS',
  'ANSWER_LABEL_NOT_FOUND',
  'AMBIGUOUS_FORMATTING',
]);

/** Determine whether a question requires user review before study. */
export function computeNeedsReview(
  optionsCount: number,
  correctCount: number,
  warnings?: readonly string[],
): 0 | 1 {
  if (optionsCount < 2 || correctCount < 1) {
    return 1;
  }
  if (warnings?.some((w) => REVIEW_WARNING_CODES.has(w))) {
    return 1;
  }
  return 0;
}

/** Convert a ParsedQuestion into a persisted Question entity with UUID option IDs. */
export function buildQuestionFromParsed(
  deckId: ID,
  parsed: ParsedQuestion,
  order: number,
  now = Date.now(),
): Question {
  const labelToId = new Map<string, ID>();
  const options: QuestionOption[] = parsed.options.map((opt) => {
    const id = newId();
    labelToId.set(opt.label.toUpperCase(), id);
    const item: QuestionOption = { id, text: opt.text };
    if (opt.lockPosition) {
      item.lockPosition = true;
    }
    return item;
  });

  const correctOptionIds: ID[] = [];
  for (const label of parsed.correctLabels) {
    const optId = labelToId.get(label.toUpperCase());
    if (optId && !correctOptionIds.includes(optId)) {
      correctOptionIds.push(optId);
    }
  }

  const warnings: ParseWarningCode[] | undefined =
    parsed.warnings.length > 0 ? [...parsed.warnings] : undefined;

  const question: Question = {
    id: newId(),
    deckId,
    order,
    text: parsed.text,
    options,
    correctOptionIds,
    type: correctOptionIds.length > 1 ? 'multi' : 'single',
    bookmarked: 0,
    needsReview: computeNeedsReview(options.length, correctOptionIds.length, warnings),
    createdAt: now,
    updatedAt: now,
  };

  if (parsed.sourceNumber !== undefined) {
    question.sourceNumber = parsed.sourceNumber;
  }
  if (parsed.explanation !== undefined) {
    question.explanation = parsed.explanation;
  }
  if (warnings) {
    question.warnings = warnings;
  }

  return question;
}

/** Read all questions of a deck ordered by their `order` field. */
export async function getQuestionsByDeck(deckId: ID): Promise<Question[]> {
  return db.questions.where('deckId').equals(deckId).sortBy('order');
}

/** Read a single question by ID. */
export async function getQuestion(id: ID): Promise<Question | undefined> {
  return db.questions.get(id);
}

/** Toggle bookmark state (0 | 1) for a question and return the new state. */
export async function toggleQuestionBookmark(id: ID): Promise<0 | 1 | undefined> {
  const existing = await db.questions.get(id);
  if (!existing) {
    return undefined;
  }
  const next: 0 | 1 = existing.bookmarked === 1 ? 0 : 1;
  await db.questions.update(id, { bookmarked: next, updatedAt: Date.now() });
  return next;
}

export interface UpdateQuestionInput {
  text: string;
  options: { id?: ID; text: string; lockPosition: boolean }[];
  correctIndexes: number[];
  explanation?: string;
}

/** Update an existing question, recomputing `needsReview`, warnings, and `updatedAt`. */
export async function updateQuestion(id: ID, input: UpdateQuestionInput): Promise<void> {
  const existing = await db.questions.get(id);
  if (!existing) {
    throw new Error('Question not found');
  }

  const options: QuestionOption[] = input.options.map((opt) => {
    const item: QuestionOption = {
      id: opt.id ?? newId(),
      text: opt.text,
    };
    if (opt.lockPosition) {
      item.lockPosition = true;
    }
    return item;
  });

  const correctOptionIds: ID[] = [];
  for (const idx of input.correctIndexes) {
    const target = options[idx];
    if (target && !correctOptionIds.includes(target.id)) {
      correctOptionIds.push(target.id);
    }
  }

  const warnings = (existing.warnings ?? []).filter((w) => !REVIEW_WARNING_CODES.has(w));
  if (options.length < 2) {
    warnings.push('TOO_FEW_OPTIONS');
  }
  if (correctOptionIds.length === 0) {
    warnings.push('NO_CORRECT_ANSWER');
  }

  const now = Date.now();
  const updated: Question = {
    ...existing,
    text: input.text,
    options,
    correctOptionIds,
    type: correctOptionIds.length > 1 ? 'multi' : 'single',
    needsReview: computeNeedsReview(options.length, correctOptionIds.length, warnings),
    updatedAt: now,
  };

  if (input.explanation) {
    updated.explanation = input.explanation;
  } else {
    delete updated.explanation;
  }

  if (warnings.length > 0) {
    updated.warnings = warnings;
  } else {
    delete updated.warnings;
  }

  await db.questions.put(updated);
}
