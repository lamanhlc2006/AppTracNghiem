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

/** Read all questions across all decks. */
export async function getAllQuestions(): Promise<Question[]> {
  return db.questions.toArray();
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

function resolveQuestionFields(
  input: UpdateQuestionInput,
  existingWarnings: readonly string[] = [],
) {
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

  const warnings = existingWarnings.filter((w) => !REVIEW_WARNING_CODES.has(w));
  if (options.length < 2) {
    warnings.push('TOO_FEW_OPTIONS');
  }
  if (correctOptionIds.length === 0) {
    warnings.push('NO_CORRECT_ANSWER');
  }

  return {
    options,
    correctOptionIds,
    type: (correctOptionIds.length > 1 ? 'multi' : 'single') as 'single' | 'multi',
    warnings,
    needsReview: computeNeedsReview(options.length, correctOptionIds.length, warnings),
  };
}

/** Update an existing question, recomputing `needsReview`, warnings, and `updatedAt`. */
export async function updateQuestion(id: ID, input: UpdateQuestionInput): Promise<void> {
  const existing = await db.questions.get(id);
  if (!existing) {
    throw new Error('Question not found');
  }

  const resolved = resolveQuestionFields(input, existing.warnings);
  const now = Date.now();
  const updated: Question = {
    ...existing,
    text: input.text,
    options: resolved.options,
    correctOptionIds: resolved.correctOptionIds,
    type: resolved.type,
    needsReview: resolved.needsReview,
    updatedAt: now,
  };

  if (input.explanation) {
    updated.explanation = input.explanation;
  } else {
    delete updated.explanation;
  }

  if (resolved.warnings.length > 0) {
    updated.warnings = resolved.warnings;
  } else {
    delete updated.warnings;
  }

  await db.questions.put(updated);
}

/** Add a new manual question to a deck and update `deck.questionCount`. */
export async function addQuestion(deckId: ID, input: UpdateQuestionInput): Promise<ID> {
  const id = newId();
  const now = Date.now();
  const resolved = resolveQuestionFields(input);

  await db.transaction('rw', db.decks, db.questions, async () => {
    const existing = await db.questions.where('deckId').equals(deckId).toArray();
    const maxOrder = existing.reduce((max, q) => (q.order > max ? q.order : max), 0);

    const question: Question = {
      id,
      deckId,
      order: maxOrder + 1,
      text: input.text,
      options: resolved.options,
      correctOptionIds: resolved.correctOptionIds,
      type: resolved.type,
      bookmarked: 0,
      needsReview: resolved.needsReview,
      createdAt: now,
      updatedAt: now,
    };
    if (input.explanation) {
      question.explanation = input.explanation;
    }
    if (resolved.warnings.length > 0) {
      question.warnings = resolved.warnings;
    }

    await db.questions.add(question);
    await db.decks.update(deckId, {
      questionCount: existing.length + 1,
      updatedAt: now,
    });
  });

  return id;
}

/** Delete a single question and update `deck.questionCount` in one transaction. */
export async function deleteQuestion(id: ID): Promise<void> {
  await db.transaction('rw', db.decks, db.questions, db.reviewStates, async () => {
    const question = await db.questions.get(id);
    if (!question) {
      return;
    }
    await db.questions.delete(id);
    await db.reviewStates.delete(id);
    const remaining = await db.questions.where('deckId').equals(question.deckId).count();
    await db.decks.update(question.deckId, {
      questionCount: remaining,
      updatedAt: Date.now(),
    });
  });
}
