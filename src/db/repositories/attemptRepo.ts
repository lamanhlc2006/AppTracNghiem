import { db } from '../db';
import type { Attempt, AttemptAnswer, ExamDraft, ID } from '../types';
import { newId } from '../../lib/id';
import { nextReviewState } from '../../study/srs';

export interface StartAttemptInput {
  deckId: ID;
  mode: Attempt['mode'];
  total: number;
  settings: Attempt['settings'];
  queue?: ID[];
  cursor?: number;
  seed?: number;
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
  if (input.queue !== undefined) {
    attempt.queue = [...input.queue];
    attempt.cursor = input.cursor ?? 0;
  } else if (input.cursor !== undefined) {
    attempt.cursor = input.cursor;
  }
  if (input.seed !== undefined) {
    attempt.seed = input.seed;
  }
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
  nextCursor?: number;
  now?: number;
}

/**
 * Record an answered question: insert `AttemptAnswer`, update Leitner `ReviewState`,
 * update `attempt.correct` (and optional `attempt.cursor`), and `deck.lastStudiedAt`
 * in one transaction.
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

      if (input.isCorrect || input.nextCursor !== undefined) {
        const attempt = await db.attempts.get(input.attemptId);
        if (attempt) {
          const patch: Partial<Attempt> = {};
          if (input.isCorrect) {
            patch.correct = attempt.correct + 1;
          }
          if (input.nextCursor !== undefined) {
            patch.cursor = input.nextCursor;
          }
          await db.attempts.update(input.attemptId, patch);
        }
      }

      await db.decks.update(input.deckId, { lastStudiedAt: now });
    },
  );

  return answer;
}

/** Persist updated question cursor on an attempt. */
export async function updateAttemptCursor(attemptId: ID, cursor: number): Promise<void> {
  await db.attempts.update(attemptId, { cursor });
}

/** Save in-progress exam selections, flags and cursor. No-op once the attempt is finished. */
export async function saveExamDraft(
  attemptId: ID,
  draft: ExamDraft,
  cursor: number,
): Promise<void> {
  await db.transaction('rw', db.attempts, async () => {
    const attempt = await db.attempts.get(attemptId);
    if (!attempt || attempt.finishedAt !== undefined) {
      return;
    }
    await db.attempts.update(attemptId, {
      examDraft: { selections: { ...draft.selections }, flagged: [...draft.flagged] },
      cursor,
    });
  });
}

/** Delete an unfinished exam attempt the user chose to leave (results are not kept). */
export async function discardUnfinishedAttempt(attemptId: ID): Promise<void> {
  await db.transaction('rw', [db.attempts, db.attemptAnswers], async () => {
    const attempt = await db.attempts.get(attemptId);
    if (!attempt || attempt.finishedAt !== undefined) {
      return;
    }
    await db.attemptAnswers.where('attemptId').equals(attemptId).delete();
    await db.attempts.delete(attemptId);
  });
}

/** Find the most recent unfinished practice attempt (with a saved queue) for a deck. */
export async function getUnfinishedPracticeAttempt(deckId: ID): Promise<Attempt | undefined> {
  const rows = await db.attempts.where('[deckId+mode]').equals([deckId, 'practice']).toArray();
  const unfinished = rows.filter(
    (a) => a.finishedAt === undefined && Array.isArray(a.queue) && a.queue.length > 0,
  );
  if (unfinished.length === 0) {
    return undefined;
  }
  unfinished.sort((a, b) => b.startedAt - a.startedAt);
  return unfinished[0];
}

/**
 * Close an unfinished attempt when the user restarts: delete empty attempts with
 * no answers recorded, or finalize non-empty ones so answered history is kept cleanly.
 */
export async function closeAbandonedAttempt(attemptId: ID, now = Date.now()): Promise<void> {
  const answerCount = await db.attemptAnswers.where('attemptId').equals(attemptId).count();
  if (answerCount === 0) {
    await db.attempts.delete(attemptId);
    return;
  }
  await finishAttempt(attemptId, now);
}

export interface ExamAnswerEntry {
  questionId: ID;
  selectedOptionIds: ID[];
  isCorrect: boolean;
  timeMs: number;
}

export interface SubmitExamInput {
  attemptId: ID;
  entries: readonly ExamAnswerEntry[];
  finishedAt?: number;
}

/**
 * Grade and persist an exam attempt in a single transaction: records `AttemptAnswer`
 * and updates Leitner `ReviewState` for every answered question, updates `deck.lastStudiedAt`,
 * and marks `attempt.finishedAt` idempotently.
 */
export async function submitExamAttempt(input: SubmitExamInput): Promise<Attempt | undefined> {
  const finishedAt = input.finishedAt ?? Date.now();
  return db.transaction(
    'rw',
    [db.attempts, db.attemptAnswers, db.reviewStates, db.decks],
    async () => {
      const attempt = await db.attempts.get(input.attemptId);
      if (!attempt) {
        return undefined;
      }
      if (attempt.finishedAt !== undefined) {
        return attempt;
      }

      let correct = 0;
      for (const entry of input.entries) {
        if (entry.selectedOptionIds.length === 0) {
          continue;
        }
        const answer: AttemptAnswer = {
          id: newId(),
          attemptId: attempt.id,
          questionId: entry.questionId,
          deckId: attempt.deckId,
          selectedOptionIds: [...entry.selectedOptionIds],
          isCorrect: entry.isCorrect,
          answeredAt: finishedAt,
          timeMs: Math.max(0, Math.round(entry.timeMs)),
        };
        await db.attemptAnswers.add(answer);

        const prevReview = await db.reviewStates.get(entry.questionId);
        const nextReview = nextReviewState(
          prevReview,
          { questionId: entry.questionId, deckId: attempt.deckId },
          entry.isCorrect,
          finishedAt,
        );
        await db.reviewStates.put(nextReview);

        if (entry.isCorrect) {
          correct += 1;
        }
      }

      const durationSec = Math.max(0, Math.round((finishedAt - attempt.startedAt) / 1000));
      await db.attempts.update(attempt.id, {
        finishedAt,
        durationSec,
        correct,
        examDraft: undefined,
      });
      await db.decks.update(attempt.deckId, { lastStudiedAt: finishedAt });

      return {
        ...attempt,
        finishedAt,
        durationSec,
        correct,
      };
    },
  );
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

/** List all attempts belonging to a given deck. */
export async function listAttemptsByDeck(deckId: ID): Promise<Attempt[]> {
  return db.attempts.where('deckId').equals(deckId).toArray();
}

/** List all attempts across all decks. */
export async function listAllAttempts(): Promise<Attempt[]> {
  return db.attempts.toArray();
}

/** List all recorded answers belonging to a given deck. */
export async function listAnswersByDeck(deckId: ID): Promise<AttemptAnswer[]> {
  return db.attemptAnswers.where('deckId').equals(deckId).toArray();
}

/** List all recorded answers across all decks. */
export async function listAllAttemptAnswers(): Promise<AttemptAnswer[]> {
  return db.attemptAnswers.toArray();
}
