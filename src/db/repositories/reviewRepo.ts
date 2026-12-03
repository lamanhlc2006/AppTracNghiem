import { db } from '../db';
import type { ID, ReviewState } from '../types';

/** Read all Leitner review states belonging to a given deck. */
export async function getReviewStatesByDeck(deckId: ID): Promise<ReviewState[]> {
  return db.reviewStates.where('deckId').equals(deckId).toArray();
}

/** Read all Leitner review states across all decks. */
export async function listAllReviewStates(): Promise<ReviewState[]> {
  return db.reviewStates.toArray();
}
