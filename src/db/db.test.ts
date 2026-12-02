import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDatabase, db } from './db';
import type { Deck } from './types';
import { newId } from '../lib/id';

afterEach(async () => {
  await db.decks.clear();
});

describe('AppDatabase', () => {
  it('opens database, inserts a deck, and reads it back', async () => {
    const now = Date.now();
    const deck: Deck = {
      id: newId(),
      name: 'Giải tích 1',
      sourceType: 'docx',
      sourceFileName: 'giaitich1.docx',
      questionCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    await db.decks.add(deck);
    const loaded = await db.decks.get(deck.id);

    expect(loaded).toEqual(deck);
  });

  it('upgrades version 1 attempts cleanly to version 2 with cursor and [deckId+mode] index', async () => {
    const dbName = `UpgradeTestDB_${newId()}`;
    const v1 = new Dexie(dbName);
    v1.version(1).stores({
      decks: 'id, name, updatedAt, lastStudiedAt',
      questions: 'id, deckId, [deckId+order], [deckId+bookmarked], [deckId+needsReview]',
      attempts: 'id, deckId, startedAt, [deckId+startedAt]',
      attemptAnswers: 'id, attemptId, questionId, deckId, answeredAt',
      reviewStates: 'questionId, deckId, dueAt, [deckId+dueAt]',
      sourceFiles: 'id, deckId',
      settings: 'key',
    });
    const attemptId = newId();
    const deckId = newId();
    await v1.table('attempts').add({
      id: attemptId,
      deckId,
      mode: 'practice',
      startedAt: 1000,
      total: 5,
      correct: 2,
      settings: { shuffleQuestions: true, shuffleOptions: true },
    });
    v1.close();

    const upgraded = new AppDatabase(dbName);
    try {
      const migrated = await upgraded.attempts.get(attemptId);
      expect(migrated?.cursor).toBe(0);

      const byMode = await upgraded.attempts
        .where('[deckId+mode]')
        .equals([deckId, 'practice'])
        .toArray();
      expect(byMode).toHaveLength(1);
      expect(byMode[0]?.id).toBe(attemptId);
    } finally {
      upgraded.close();
      await Dexie.delete(dbName);
    }
  });
});
