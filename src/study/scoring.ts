import type { ID, Question } from '../db/types';

/**
 * Score a user's selected option IDs against a question's correctOptionIds.
 * Exact set match is required for both single- and multi-answer questions.
 */
export function isAnswerCorrect(q: Pick<Question, 'correctOptionIds'>, selected: ID[]): boolean {
  const correctSet = new Set(q.correctOptionIds);
  if (correctSet.size === 0) {
    return false;
  }

  const selectedSet = new Set(selected);
  if (selectedSet.size !== correctSet.size) {
    return false;
  }

  for (const id of correctSet) {
    if (!selectedSet.has(id)) {
      return false;
    }
  }
  return true;
}
