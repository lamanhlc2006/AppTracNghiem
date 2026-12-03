import type { ID } from '../db/types';

/** Group records that have a `deckId` field into a map keyed by `deckId`. */
export function groupByDeckId<T extends { deckId: ID }>(items: readonly T[]): Map<ID, T[]> {
  const map = new Map<ID, T[]>();
  for (const item of items) {
    const existing = map.get(item.deckId);
    if (existing) {
      existing.push(item);
    } else {
      map.set(item.deckId, [item]);
    }
  }
  return map;
}
