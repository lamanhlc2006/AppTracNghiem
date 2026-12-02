import { db } from '../db';
import type { Deck, ID, SourceFile } from '../types';
import type { ParsedQuestion } from '../../import/types';
import { newId } from '../../lib/id';
import { buildQuestionFromParsed } from './questionRepo';
import { DEFAULT_SETTINGS } from './settingsRepo';

function inferMime(file: File, fileName?: string): string {
  if (file.type) {
    return file.type;
  }
  const target = (file.name || fileName || '').toLowerCase();
  if (target.endsWith('.pdf')) {
    return 'application/pdf';
  }
  return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
}

/**
 * Create a new deck and its questions inside a single IndexedDB transaction,
 * optionally persisting the original source file when `keepSourceFile` is enabled.
 */
export async function createDeckFromParsed(
  name: string,
  sourceType: Deck['sourceType'],
  sourceFileName: string | undefined,
  parsed: ParsedQuestion[],
  sourceFile?: File,
): Promise<ID> {
  const deckId = newId();
  const now = Date.now();
  const cleanName = name.trim() || sourceFileName || 'Bộ đề mới';

  const questions = parsed.map((pq, index) => buildQuestionFromParsed(deckId, pq, index + 1, now));

  const deck: Deck = {
    id: deckId,
    name: cleanName,
    sourceType,
    questionCount: questions.length,
    createdAt: now,
    updatedAt: now,
  };
  if (sourceFileName) {
    deck.sourceFileName = sourceFileName;
  }

  await db.transaction('rw', db.decks, db.questions, db.sourceFiles, db.settings, async () => {
    await db.decks.add(deck);
    if (questions.length > 0) {
      await db.questions.bulkAdd(questions);
    }

    if (sourceFile) {
      const keepSetting = await db.settings.get('keepSourceFile');
      const keepSourceFile =
        keepSetting && typeof keepSetting.value === 'boolean'
          ? keepSetting.value
          : DEFAULT_SETTINGS.keepSourceFile;

      if (keepSourceFile) {
        const record: SourceFile = {
          id: newId(),
          deckId,
          fileName: sourceFile.name || sourceFileName || 'source',
          mime: inferMime(sourceFile, sourceFileName),
          size: sourceFile.size,
          blob: sourceFile,
          createdAt: now,
        };
        await db.sourceFiles.add(record);
      }
    }
  });

  return deckId;
}

/** Fetch a single deck by ID. */
export async function getDeck(id: ID): Promise<Deck | undefined> {
  return db.decks.get(id);
}

/** List all decks ordered by most recently updated first. */
export async function listDecks(): Promise<Deck[]> {
  return db.decks.orderBy('updatedAt').reverse().toArray();
}

/** Rename a deck and bump `updatedAt`. */
export async function renameDeck(id: ID, name: string): Promise<void> {
  const cleanName = name.trim();
  if (!cleanName) {
    return;
  }
  await db.decks.update(id, { name: cleanName, updatedAt: Date.now() });
}

/**
 * Delete a deck and cascade-delete all associated records in a single transaction:
 * questions, attempts, attemptAnswers, reviewStates, and sourceFiles.
 */
export async function deleteDeck(id: ID): Promise<void> {
  await db.transaction(
    'rw',
    [db.decks, db.questions, db.attempts, db.attemptAnswers, db.reviewStates, db.sourceFiles],
    async () => {
      await db.questions.where('deckId').equals(id).delete();
      await db.attempts.where('deckId').equals(id).delete();
      await db.attemptAnswers.where('deckId').equals(id).delete();
      await db.reviewStates.where('deckId').equals(id).delete();
      await db.sourceFiles.where('deckId').equals(id).delete();
      await db.decks.delete(id);
    },
  );
}
