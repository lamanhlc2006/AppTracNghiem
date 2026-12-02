import type { ID } from '../db/types';

/** Generate a UUID v4 identifier. */
export function newId(): ID {
  return crypto.randomUUID();
}
