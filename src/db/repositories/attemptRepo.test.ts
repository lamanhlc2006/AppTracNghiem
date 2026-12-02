import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { ParsedQuestion } from '../../import/types';
import { db } from '../db';
import {
  closeAbandonedAttempt,
  finishAttempt,
  getAttempt,
  getAttemptAnswers,
  getUnfinishedPracticeAttempt,
  recordAnswer,
  startAttempt,
  submitExamAttempt,
  updateAttemptCursor,
} from './attemptRepo';
import { createDeckFromParsed, getDeck } from './deckRepo';
import { getQuestionsByDeck } from './questionRepo';

afterEach(async () => {
  await db.transaction(
    'rw',
    [db.decks, db.questions, db.attempts, db.attemptAnswers, db.reviewStates],
    async () => {
      await db.questions.clear();
      await db.attempts.clear();
      await db.attemptAnswers.clear();
      await db.reviewStates.clear();
      await db.decks.clear();
    },
  );
});

describe('attemptRepo', () => {
  it('starts attempt, records answers updating ReviewState and deck.lastStudiedAt, and finishes attempt', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: '1 + 1 = ?',
        options: [
          { label: 'A', text: '1', lockPosition: false },
          { label: 'B', text: '2', lockPosition: false },
        ],
        correctLabels: ['B'],
        type: 'single',
        warnings: [],
        lineRange: [0, 3],
      },
      {
        sourceNumber: 2,
        text: '2 + 2 = ?',
        options: [
          { label: 'A', text: '3', lockPosition: false },
          { label: 'B', text: '4', lockPosition: false },
        ],
        correctLabels: ['B'],
        type: 'single',
        warnings: [],
        lineRange: [4, 7],
      },
    ];

    const deckId = await createDeckFromParsed('Toán', 'docx', undefined, sample);
    const questions = await getQuestionsByDeck(deckId);
    const q1 = questions[0]!;
    const q2 = questions[1]!;

    const startedAt = 1_700_000_000_000;
    const attempt = await startAttempt({
      deckId,
      mode: 'practice',
      total: 2,
      settings: { shuffleQuestions: false, shuffleOptions: false },
      startedAt,
    });

    await recordAnswer({
      attemptId: attempt.id,
      questionId: q1.id,
      deckId,
      selectedOptionIds: q1.correctOptionIds,
      isCorrect: true,
      timeMs: 2500,
      now: startedAt + 3000,
    });

    await recordAnswer({
      attemptId: attempt.id,
      questionId: q2.id,
      deckId,
      selectedOptionIds: [q2.options[0]!.id],
      isCorrect: false,
      timeMs: 4000,
      now: startedAt + 8000,
    });

    const finished = await finishAttempt(attempt.id, startedAt + 10_000);
    expect(finished).toMatchObject({
      id: attempt.id,
      total: 2,
      correct: 1,
      durationSec: 10,
      finishedAt: startedAt + 10_000,
    });

    const storedAttempt = await getAttempt(attempt.id);
    expect(storedAttempt?.correct).toBe(1);

    const answers = await getAttemptAnswers(attempt.id);
    expect(answers).toHaveLength(2);
    expect(answers[0]?.isCorrect).toBe(true);
    expect(answers[1]?.isCorrect).toBe(false);

    const rev1 = await db.reviewStates.get(q1.id);
    const rev2 = await db.reviewStates.get(q2.id);
    expect(rev1?.box).toBe(2);
    expect(rev1?.timesCorrect).toBe(1);
    expect(rev2?.box).toBe(1);
    expect(rev2?.timesWrong).toBe(1);

    const deck = await getDeck(deckId);
    expect(deck?.lastStudiedAt).toBe(startedAt + 8000);
  });

  it('persists queue, cursor, seed and resolves unfinished practice attempts', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Q1',
        options: [
          { label: 'A', text: '1', lockPosition: false },
          { label: 'B', text: '2', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [0, 3],
      },
      {
        sourceNumber: 2,
        text: 'Q2',
        options: [
          { label: 'A', text: '1', lockPosition: false },
          { label: 'B', text: '2', lockPosition: false },
        ],
        correctLabels: ['B'],
        type: 'single',
        warnings: [],
        lineRange: [4, 7],
      },
    ];

    const deckId = await createDeckFromParsed('Lý', 'docx', undefined, sample);
    const questions = await getQuestionsByDeck(deckId);
    const queue = [questions[1]!.id, questions[0]!.id];

    const attempt = await startAttempt({
      deckId,
      mode: 'practice',
      total: 2,
      queue,
      cursor: 0,
      seed: 123456,
      settings: { shuffleQuestions: true, shuffleOptions: true },
    });

    const unfinished = await getUnfinishedPracticeAttempt(deckId);
    expect(unfinished?.id).toBe(attempt.id);
    expect(unfinished?.queue).toEqual(queue);
    expect(unfinished?.seed).toBe(123456);
    expect(unfinished?.cursor).toBe(0);

    await updateAttemptCursor(attempt.id, 1);
    const updated = await getAttempt(attempt.id);
    expect(updated?.cursor).toBe(1);

    await closeAbandonedAttempt(attempt.id);
    expect(await getAttempt(attempt.id)).toBeUndefined();
    expect(await getUnfinishedPracticeAttempt(deckId)).toBeUndefined();
  });

  it('submitExamAttempt records answered questions once, skips unanswered, updates ReviewState, and is idempotent', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'E1',
        options: [
          { label: 'A', text: '1', lockPosition: false },
          { label: 'B', text: '2', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [0, 3],
      },
      {
        sourceNumber: 2,
        text: 'E2',
        options: [
          { label: 'A', text: '1', lockPosition: false },
          { label: 'B', text: '2', lockPosition: false },
        ],
        correctLabels: ['B'],
        type: 'single',
        warnings: [],
        lineRange: [4, 7],
      },
      {
        sourceNumber: 3,
        text: 'E3',
        options: [
          { label: 'A', text: '1', lockPosition: false },
          { label: 'B', text: '2', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [8, 11],
      },
    ];

    const deckId = await createDeckFromParsed('Thi', 'docx', undefined, sample);
    const questions = await getQuestionsByDeck(deckId);
    const q1 = questions[0]!;
    const q2 = questions[1]!;
    const q3 = questions[2]!;

    const startedAt = 1_700_000_000_000;
    const attempt = await startAttempt({
      deckId,
      mode: 'exam',
      total: 3,
      queue: [q1.id, q2.id, q3.id],
      cursor: 0,
      seed: 99,
      startedAt,
      settings: { shuffleQuestions: false, shuffleOptions: false, count: 3, timeLimitSec: 600 },
    });

    const first = await submitExamAttempt({
      attemptId: attempt.id,
      finishedAt: startedAt + 45_000,
      entries: [
        {
          questionId: q1.id,
          selectedOptionIds: q1.correctOptionIds,
          isCorrect: true,
          timeMs: 12000,
        },
        {
          questionId: q2.id,
          selectedOptionIds: [q2.options[0]!.id],
          isCorrect: false,
          timeMs: 15000,
        },
        { questionId: q3.id, selectedOptionIds: [], isCorrect: false, timeMs: 0 },
      ],
    });

    expect(first).toMatchObject({
      correct: 1,
      total: 3,
      durationSec: 45,
      finishedAt: startedAt + 45_000,
    });

    // Idempotent second call must not add duplicate AttemptAnswers or advance Leitner box again
    const second = await submitExamAttempt({
      attemptId: attempt.id,
      finishedAt: startedAt + 60_000,
      entries: [
        {
          questionId: q1.id,
          selectedOptionIds: q1.correctOptionIds,
          isCorrect: true,
          timeMs: 12000,
        },
      ],
    });
    expect(second?.finishedAt).toBe(startedAt + 45_000);

    const answers = await getAttemptAnswers(attempt.id);
    expect(answers).toHaveLength(2);
    expect((await db.reviewStates.get(q1.id))?.box).toBe(2);
    expect((await db.reviewStates.get(q1.id))?.timesSeen).toBe(1);
    expect((await db.reviewStates.get(q2.id))?.box).toBe(1);
    expect(await db.reviewStates.get(q3.id)).toBeUndefined();
  });
});
