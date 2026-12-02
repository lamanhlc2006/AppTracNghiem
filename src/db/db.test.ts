import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from './db';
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
});
