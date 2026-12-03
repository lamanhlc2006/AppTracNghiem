import { z } from 'zod';
import { db } from './db';
import type { Attempt, AttemptAnswer, Deck, ID, Question, ReviewState, Setting } from './types';

export const BACKUP_APP_ID = 'AppTracNghiem' as const;
export const BACKUP_SCHEMA_VERSION = 1 as const;

export type BackupErrorCode =
  'INVALID_JSON' | 'INVALID_SCHEMA' | 'UNSUPPORTED_VERSION' | 'DECK_NOT_FOUND';

export class BackupError extends Error {
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'BackupError';
    this.code = code;
  }
}

const deckSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  description: z.string().optional(),
  sourceFileName: z.string().optional(),
  sourceType: z.enum(['docx', 'pdf', 'manual', 'backup']),
  questionCount: z.number().int().nonnegative(),
  createdAt: z.number(),
  updatedAt: z.number(),
  lastStudiedAt: z.number().optional(),
});

const questionOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string(),
  lockPosition: z.boolean().optional(),
});

const questionSchema = z.object({
  id: z.string().min(1),
  deckId: z.string().min(1),
  order: z.number(),
  sourceNumber: z.number().optional(),
  text: z.string(),
  options: z.array(questionOptionSchema),
  correctOptionIds: z.array(z.string()),
  type: z.enum(['single', 'multi']),
  explanation: z.string().optional(),
  bookmarked: z.union([z.literal(0), z.literal(1)]),
  needsReview: z.union([z.literal(0), z.literal(1)]),
  warnings: z.array(z.string()).optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

const examDraftSchema = z.object({
  selections: z.record(z.string(), z.array(z.string())),
  flagged: z.array(z.string()),
});

const attemptSchema = z.object({
  id: z.string().min(1),
  deckId: z.string().min(1),
  mode: z.enum(['practice', 'exam', 'wrong', 'srs', 'bookmark']),
  startedAt: z.number(),
  finishedAt: z.number().optional(),
  durationSec: z.number().optional(),
  total: z.number(),
  correct: z.number(),
  queue: z.array(z.string()).optional(),
  cursor: z.number().optional(),
  seed: z.number().optional(),
  examDraft: examDraftSchema.optional(),
  settings: z.object({
    shuffleQuestions: z.boolean(),
    shuffleOptions: z.boolean(),
    timeLimitSec: z.number().optional(),
    count: z.number().optional(),
  }),
});

const attemptAnswerSchema = z.object({
  id: z.string().min(1),
  attemptId: z.string().min(1),
  questionId: z.string().min(1),
  deckId: z.string().min(1),
  selectedOptionIds: z.array(z.string()),
  isCorrect: z.boolean(),
  answeredAt: z.number(),
  timeMs: z.number(),
});

const reviewStateSchema = z.object({
  questionId: z.string().min(1),
  deckId: z.string().min(1),
  box: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  dueAt: z.number(),
  lastReviewedAt: z.number().optional(),
  firstReviewedAt: z.number().optional(),
  timesSeen: z.number(),
  timesCorrect: z.number(),
  timesWrong: z.number(),
  lastResult: z.enum(['correct', 'wrong']).optional(),
  correctStreak: z.number().optional(),
});

const settingSchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
});

const backupHeaderSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  schemaVersion: z.number().int().positive(),
});

export const backupFileSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.number(),
  decks: z.array(deckSchema),
  questions: z.array(questionSchema),
  attempts: z.array(attemptSchema).default([]),
  attemptAnswers: z.array(attemptAnswerSchema).default([]),
  reviewStates: z.array(reviewStateSchema).default([]),
  settings: z.array(settingSchema).default([]),
});

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  schemaVersion: number;
  exportedAt: number;
  decks: Deck[];
  questions: Question[];
  attempts: Attempt[];
  attemptAnswers: AttemptAnswer[];
  reviewStates: ReviewState[];
  settings: Setting[];
}

export type BackupImportMode = 'merge' | 'replace';

export interface BackupImportResult {
  mode: BackupImportMode;
  decksImported: number;
  questionsImported: number;
}

/** Validate raw JSON string or object into a typed `BackupFile`. */
export function parseBackupData(input: unknown): BackupFile {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input) as unknown;
    } catch {
      throw new BackupError('INVALID_JSON');
    }
  }

  const header = backupHeaderSchema.safeParse(raw);
  if (!header.success) {
    throw new BackupError('INVALID_SCHEMA');
  }
  if (header.data.schemaVersion > BACKUP_SCHEMA_VERSION) {
    throw new BackupError('UNSUPPORTED_VERSION');
  }

  const parsed = backupFileSchema.safeParse(raw);
  if (!parsed.success) {
    throw new BackupError('INVALID_SCHEMA');
  }

  return parsed.data as BackupFile;
}

/**
 * Export all study data (excluding `sourceFiles` blobs) as a `BackupFile`.
 */
export async function exportAll(now = Date.now()): Promise<BackupFile> {
  return db.transaction(
    'r',
    [db.decks, db.questions, db.attempts, db.attemptAnswers, db.reviewStates, db.settings],
    async () => {
      const [decks, questions, attempts, attemptAnswers, reviewStates, settings] =
        await Promise.all([
          db.decks.toArray(),
          db.questions.toArray(),
          db.attempts.toArray(),
          db.attemptAnswers.toArray(),
          db.reviewStates.toArray(),
          db.settings.toArray(),
        ]);

      return {
        app: BACKUP_APP_ID,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: now,
        decks,
        questions,
        attempts,
        attemptAnswers,
        reviewStates,
        settings,
      };
    },
  );
}

/**
 * Export a single deck and its questions (without study history) for sharing.
 */
export async function exportDeck(deckId: ID, now = Date.now()): Promise<BackupFile> {
  return db.transaction('r', [db.decks, db.questions], async () => {
    const deck = await db.decks.get(deckId);
    if (!deck) {
      throw new BackupError('DECK_NOT_FOUND');
    }
    const questions = await db.questions.where('deckId').equals(deckId).sortBy('order');

    return {
      app: BACKUP_APP_ID,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: now,
      decks: [deck],
      questions,
      attempts: [],
      attemptAnswers: [],
      reviewStates: [],
      settings: [],
    };
  });
}

/**
 * Import a backup payload (`merge` or `replace`) inside a single Dexie transaction.
 * Rejects invalid schemas or `schemaVersion` newer than the current app version.
 * Any failure rolls back the transaction cleanly without losing existing data.
 */
export async function importBackup(
  input: unknown,
  mode: BackupImportMode,
): Promise<BackupImportResult> {
  const backup = parseBackupData(input);

  return db.transaction(
    'rw',
    [
      db.decks,
      db.questions,
      db.attempts,
      db.attemptAnswers,
      db.reviewStates,
      db.settings,
      db.sourceFiles,
    ],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.decks.clear(),
          db.questions.clear(),
          db.attempts.clear(),
          db.attemptAnswers.clear(),
          db.reviewStates.clear(),
          db.settings.clear(),
          db.sourceFiles.clear(),
        ]);

        if (backup.decks.length > 0) await db.decks.bulkPut(backup.decks);
        if (backup.questions.length > 0) await db.questions.bulkPut(backup.questions);
        if (backup.attempts.length > 0) await db.attempts.bulkPut(backup.attempts);
        if (backup.attemptAnswers.length > 0) {
          await db.attemptAnswers.bulkPut(backup.attemptAnswers);
        }
        if (backup.reviewStates.length > 0) await db.reviewStates.bulkPut(backup.reviewStates);
        if (backup.settings.length > 0) await db.settings.bulkPut(backup.settings);

        return {
          mode,
          decksImported: backup.decks.length,
          questionsImported: backup.questions.length,
        };
      }

      const [
        existingDecks,
        existingQuestions,
        existingAttempts,
        existingAnswers,
        existingReviews,
        existingSettings,
      ] = await Promise.all([
        db.decks.toArray(),
        db.questions.toArray(),
        db.attempts.toArray(),
        db.attemptAnswers.toArray(),
        db.reviewStates.toArray(),
        db.settings.toArray(),
      ]);

      const deckById = new Map(existingDecks.map((d) => [d.id, d]));
      const decksToPut: Deck[] = [];
      const touchedDeckIds = new Set<ID>();

      for (const incoming of backup.decks) {
        const existing = deckById.get(incoming.id);
        if (!existing || incoming.updatedAt > existing.updatedAt) {
          decksToPut.push(incoming);
          deckById.set(incoming.id, incoming);
          touchedDeckIds.add(incoming.id);
        }
      }
      if (decksToPut.length > 0) {
        await db.decks.bulkPut(decksToPut);
      }

      const questionById = new Map(existingQuestions.map((q) => [q.id, q]));
      const questionsToPut: Question[] = [];
      for (const incoming of backup.questions) {
        const existing = questionById.get(incoming.id);
        if (!existing || incoming.updatedAt > existing.updatedAt) {
          questionsToPut.push(incoming);
          questionById.set(incoming.id, incoming);
          touchedDeckIds.add(incoming.deckId);
        }
      }
      if (questionsToPut.length > 0) {
        await db.questions.bulkPut(questionsToPut);
      }

      const attemptById = new Map(existingAttempts.map((a) => [a.id, a]));
      const attemptsToPut: Attempt[] = [];
      for (const incoming of backup.attempts) {
        const existing = attemptById.get(incoming.id);
        if (!existing || (existing.finishedAt === undefined && incoming.finishedAt !== undefined)) {
          attemptsToPut.push(incoming);
          attemptById.set(incoming.id, incoming);
        }
      }
      if (attemptsToPut.length > 0) {
        await db.attempts.bulkPut(attemptsToPut);
      }

      const existingAnswerIds = new Set(existingAnswers.map((a) => a.id));
      const answersToAdd = backup.attemptAnswers.filter((a) => !existingAnswerIds.has(a.id));
      if (answersToAdd.length > 0) {
        await db.attemptAnswers.bulkPut(answersToAdd);
      }

      const reviewByQuestionId = new Map(existingReviews.map((r) => [r.questionId, r]));
      const reviewsToPut: ReviewState[] = [];
      for (const incoming of backup.reviewStates) {
        const existing = reviewByQuestionId.get(incoming.questionId);
        if (
          !existing ||
          (incoming.lastReviewedAt ?? 0) > (existing.lastReviewedAt ?? 0) ||
          ((incoming.lastReviewedAt ?? 0) === (existing.lastReviewedAt ?? 0) &&
            incoming.timesSeen > existing.timesSeen)
        ) {
          reviewsToPut.push(incoming);
          reviewByQuestionId.set(incoming.questionId, incoming);
        }
      }
      if (reviewsToPut.length > 0) {
        await db.reviewStates.bulkPut(reviewsToPut);
      }

      const existingSettingKeys = new Set(existingSettings.map((s) => s.key));
      const settingsToAdd = backup.settings.filter((s) => !existingSettingKeys.has(s.key));
      if (settingsToAdd.length > 0) {
        await db.settings.bulkPut(settingsToAdd);
      }

      // Sync cached questionCount for merged decks whose questions may have changed.
      for (const deckId of touchedDeckIds) {
        const count = await db.questions.where('deckId').equals(deckId).count();
        await db.decks.update(deckId, { questionCount: count });
      }

      return {
        mode,
        decksImported: decksToPut.length,
        questionsImported: questionsToPut.length,
      };
    },
  );
}

/**
 * Permanently wipe all user data across every IndexedDB table in a single transaction.
 */
export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.decks,
      db.questions,
      db.attempts,
      db.attemptAnswers,
      db.reviewStates,
      db.sourceFiles,
      db.settings,
    ],
    async () => {
      await Promise.all([
        db.decks.clear(),
        db.questions.clear(),
        db.attempts.clear(),
        db.attemptAnswers.clear(),
        db.reviewStates.clear(),
        db.sourceFiles.clear(),
        db.settings.clear(),
      ]);
    },
  );
}
