import { startAttempt } from '../../db/repositories/attemptRepo';
import { getAllSettings } from '../../db/repositories/settingsRepo';
import type { Attempt, ID, Question, ReviewState } from '../../db/types';
import { selectBookmarked, selectDueQuestions, selectWrongQuestions } from '../../study/session';
import { useStudySessionStore } from './studySessionStore';

export type ReviewMode = 'wrong' | 'srs' | 'bookmark';

export function createSessionSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

export interface LaunchReviewAttemptInput {
  deckId: ID;
  mode: ReviewMode;
  questions: readonly Question[];
  reviewStates: readonly ReviewState[];
  now?: number;
}

/**
 * Build the queue for a review mode (`wrong`, `srs`, `bookmark`), persist an `Attempt`,
 * seed the in-memory session store, and return the created attempt (or `null` if empty).
 */
export async function launchReviewAttempt(
  input: LaunchReviewAttemptInput,
): Promise<Attempt | null> {
  const appSettings = await getAllSettings();
  const seed = createSessionSeed();
  const now = input.now ?? Date.now();

  let queue: ID[];
  if (input.mode === 'wrong') {
    queue = selectWrongQuestions(input.questions, input.reviewStates, {
      shuffle: appSettings.shuffleQuestions,
      seed,
    });
  } else if (input.mode === 'srs') {
    queue = selectDueQuestions(input.questions, input.reviewStates, {
      now,
      newPerDay: appSettings['srs.newPerDay'],
      shuffle: appSettings.shuffleQuestions,
      seed,
    });
  } else {
    queue = selectBookmarked(input.questions, {
      shuffle: appSettings.shuffleQuestions,
      seed,
    });
  }

  if (queue.length === 0) {
    return null;
  }

  const attempt = await startAttempt({
    deckId: input.deckId,
    mode: input.mode,
    total: queue.length,
    queue,
    cursor: 0,
    seed,
    settings: {
      shuffleQuestions: appSettings.shuffleQuestions,
      shuffleOptions: appSettings.shuffleOptions,
    },
  });

  useStudySessionStore.getState().setSession({
    attemptId: attempt.id,
    queue,
    seed,
    cursor: 0,
  });

  return attempt;
}
