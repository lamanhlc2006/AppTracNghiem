import { db } from '../db';
import type { Deck, ID } from '../types';
import type { ParsedQuestion } from '../../import/types';
import { newId } from '../../lib/id';
import { buildQuestionFromParsed } from './questionRepo';

/**
 * Create a new deck and its questions inside a single IndexedDB transaction,
 * converting `ParsedQuestion[]` into `Question[]` with UUIDs and setting `questionCount`.
 */
export async function createDeckFromParsed(
  name: string,
  sourceType: Deck['sourceType'],
  sourceFileName: string | undefined,
  parsed: ParsedQuestion[],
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

  await db.transaction('rw', db.decks, db.questions, async () => {
    await db.decks.add(deck);
    if (questions.length > 0) {
      await db.questions.bulkAdd(questions);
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
