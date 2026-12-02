import { db } from '../db';
import type { Attempt, AttemptAnswer, ID } from '../types';
import { newId } from '../../lib/id';
import { nextReviewState } from '../../study/srs';

export interface StartAttemptInput {
  deckId: ID;
  mode: Attempt['mode'];
  total: number;
  settings: Attempt['settings'];
  startedAt?: number;
}

/** Create and persist a new study/exam attempt. */
export async function startAttempt(input: StartAttemptInput): Promise<Attempt> {
  const attempt: Attempt = {
    id: newId(),
    deckId: input.deckId,
    mode: input.mode,
    startedAt: input.startedAt ?? Date.now(),
    total: input.total,
    correct: 0,
    settings: input.settings,
  };
  await db.attempts.add(attempt);
  return attempt;
}

export interface RecordAnswerInput {
  attemptId: ID;
  questionId: ID;
  deckId: ID;
  selectedOptionIds: ID[];
  isCorrect: boolean;
  timeMs: number;
  now?: number;
}

/**
 * Record an answered question: insert `AttemptAnswer`, update Leitner `ReviewState`,
 * update `attempt.correct` and `deck.lastStudiedAt` in one transaction.
 */
export async function recordAnswer(input: RecordAnswerInput): Promise<AttemptAnswer> {
  const now = input.now ?? Date.now();
  const answer: AttemptAnswer = {
    id: newId(),
    attemptId: input.attemptId,
    questionId: input.questionId,
    deckId: input.deckId,
    selectedOptionIds: [...input.selectedOptionIds],
    isCorrect: input.isCorrect,
    answeredAt: now,
    timeMs: Math.max(0, Math.round(input.timeMs)),
  };

  await db.transaction(
    'rw',
    [db.attempts, db.attemptAnswers, db.reviewStates, db.decks],
    async () => {
      await db.attemptAnswers.add(answer);

      const prevReview = await db.reviewStates.get(input.questionId);
      const nextReview = nextReviewState(
        prevReview,
        { questionId: input.questionId, deckId: input.deckId },
        input.isCorrect,
        now,
      );
      await db.reviewStates.put(nextReview);

      if (input.isCorrect) {
        const attempt = await db.attempts.get(input.attemptId);
        if (attempt) {
          await db.attempts.update(input.attemptId, { correct: attempt.correct + 1 });
        }
      }

      await db.decks.update(input.deckId, { lastStudiedAt: now });
    },
  );

  return answer;
}

/** Finalize an attempt by setting `finishedAt`, `durationSec`, and verified `correct` count. */
export async function finishAttempt(
  attemptId: ID,
  finishedAt = Date.now(),
): Promise<Attempt | undefined> {
  return db.transaction('rw', db.attempts, db.attemptAnswers, async () => {
    const attempt = await db.attempts.get(attemptId);
    if (!attempt) {
      return undefined;
    }
    const answers = await db.attemptAnswers.where('attemptId').equals(attemptId).toArray();
    const correct = answers.filter((a) => a.isCorrect).length;
    const durationSec = Math.max(0, Math.round((finishedAt - attempt.startedAt) / 1000));

    await db.attempts.update(attemptId, {
      finishedAt,
      durationSec,
      correct,
    });

    return {
      ...attempt,
      finishedAt,
      durationSec,
      correct,
    };
  });
}

/** Fetch an attempt by ID. */
export async function getAttempt(id: ID): Promise<Attempt | undefined> {
  return db.attempts.get(id);
}

/** Fetch all answers for a given attempt ordered by `answeredAt`. */
export async function getAttemptAnswers(attemptId: ID): Promise<AttemptAnswer[]> {
  return db.attemptAnswers.where('attemptId').equals(attemptId).sortBy('answeredAt');
}
