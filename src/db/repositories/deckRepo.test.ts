import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { ParsedQuestion } from '../../import/types';
import { newId } from '../../lib/id';
import { db } from '../db';
import { createDeckFromParsed, deleteDeck, getDeck, listDecks, renameDeck } from './deckRepo';
import { addQuestion, deleteQuestion, getQuestionsByDeck } from './questionRepo';
import { setSetting } from './settingsRepo';

afterEach(async () => {
  await db.transaction(
    'rw',
    [
      db.decks,
      db.questions,
      db.attempts,
      db.attemptAnswers,
      db.reviewStates,
      db.sourceFiles,
      db.settings,
    ],
    async () => {
      await db.questions.clear();
      await db.attempts.clear();
      await db.attemptAnswers.clear();
      await db.reviewStates.clear();
      await db.sourceFiles.clear();
      await db.decks.clear();
      await db.settings.clear();
    },
  );
});

describe('deckRepo & questionRepo', () => {
  it('creates a deck with 3 parsed questions in a transaction and reads back correct answers', async () => {
    const parsed: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Thủ đô của Việt Nam là?',
        options: [
          { label: 'A', text: 'Hà Nội', lockPosition: false },
          { label: 'B', text: 'Huế', lockPosition: false },
          { label: 'C', text: 'Cả A và B', lockPosition: true },
        ],
        correctLabels: ['A'],
        correctSource: 'answer-line',
        type: 'single',
        explanation: 'Hà Nội là thủ đô.',
        warnings: [],
        lineRange: [0, 5],
      },
      {
        sourceNumber: 2,
        text: 'Chọn các số nguyên tố?',
        options: [
          { label: 'A', text: '2', lockPosition: false },
          { label: 'B', text: '4', lockPosition: false },
          { label: 'C', text: '5', lockPosition: false },
        ],
        correctLabels: ['A', 'C'],
        correctSource: 'answer-line',
        type: 'multi',
        warnings: [],
        lineRange: [6, 11],
      },
      {
        sourceNumber: 3,
        text: 'Câu thiếu đáp án đúng',
        options: [
          { label: 'A', text: 'Một', lockPosition: false },
          { label: 'B', text: 'Hai', lockPosition: false },
        ],
        correctLabels: [],
        type: 'single',
        warnings: ['NO_CORRECT_ANSWER'],
        lineRange: [12, 15],
      },
    ];

    const deckId = await createDeckFromParsed('Đề Tin học', 'docx', 'tin-hoc.docx', parsed);

    const deck = await getDeck(deckId);
    expect(deck).toBeDefined();
    expect(deck?.name).toBe('Đề Tin học');
    expect(deck?.sourceType).toBe('docx');
    expect(deck?.sourceFileName).toBe('tin-hoc.docx');
    expect(deck?.questionCount).toBe(3);

    const questions = await getQuestionsByDeck(deckId);
    expect(questions).toHaveLength(3);

    // Question 1: single answer mapped to option A's UUID, lockPosition preserved
    const q1 = questions[0]!;
    expect(q1.order).toBe(1);
    expect(q1.type).toBe('single');
    expect(q1.needsReview).toBe(0);
    expect(q1.explanation).toBe('Hà Nội là thủ đô.');
    expect(q1.correctOptionIds).toEqual([q1.options[0]!.id]);
    expect(q1.options[2]?.lockPosition).toBe(true);

    // Question 2: multi-answer mapped to option A & C UUIDs
    const q2 = questions[1]!;
    expect(q2.type).toBe('multi');
    expect(q2.needsReview).toBe(0);
    expect(q2.correctOptionIds).toEqual([q2.options[0]!.id, q2.options[2]!.id]);

    // Question 3: flagged as needsReview = 1
    const q3 = questions[2]!;
    expect(q3.needsReview).toBe(1);
    expect(q3.correctOptionIds).toEqual([]);
    expect(q3.warnings).toEqual(['NO_CORRECT_ANSWER']);

    const allDecks = await listDecks();
    expect(allDecks).toHaveLength(1);
  });

  it('stores original source file in sourceFiles when keepSourceFile is enabled and skips when disabled', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: '1 + 1 = ?',
        options: [
          { label: 'A', text: '1', lockPosition: false },
          { label: 'B', text: '2', lockPosition: false },
        ],
        correctLabels: ['B'],
        correctSource: 'answer-line',
        type: 'single',
        warnings: [],
        lineRange: [0, 3],
      },
    ];

    const file = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], 'de-mau.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const deckId1 = await createDeckFromParsed('Deck 1', 'docx', file.name, sample, file);
    const savedFiles1 = await db.sourceFiles.where('deckId').equals(deckId1).toArray();
    expect(savedFiles1).toHaveLength(1);
    expect(savedFiles1[0]).toMatchObject({
      deckId: deckId1,
      fileName: 'de-mau.docx',
      size: 4,
    });

    await setSetting('keepSourceFile', false);
    const deckId2 = await createDeckFromParsed('Deck 2', 'docx', file.name, sample, file);
    const savedFiles2 = await db.sourceFiles.where('deckId').equals(deckId2).toArray();
    expect(savedFiles2).toHaveLength(0);
  });

  it('renames deck, adds/deletes single questions updating questionCount, and cascade-deletes deck across all tables', async () => {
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
    ];

    const file1 = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], 'd1.docx');
    const file2 = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], 'd2.docx');
    const deck1Id = await createDeckFromParsed('Deck cũ', 'docx', file1.name, sample, file1);
    const deck2Id = await createDeckFromParsed('Deck giữ lại', 'docx', file2.name, sample, file2);

    await renameDeck(deck1Id, 'Deck mới');
    expect((await getDeck(deck1Id))?.name).toBe('Deck mới');

    // Add and delete a single question
    const addedId = await addQuestion(deck1Id, {
      text: 'Câu thêm tay?',
      options: [
        { text: 'Đúng', lockPosition: false },
        { text: 'Sai', lockPosition: false },
      ],
      correctIndexes: [0],
    });
    expect((await getDeck(deck1Id))?.questionCount).toBe(2);

    const deck1Questions = await getQuestionsByDeck(deck1Id);
    const q1 = deck1Questions[0]!;
    const attemptId = newId();
    await db.attempts.add({
      id: attemptId,
      deckId: deck1Id,
      mode: 'practice',
      startedAt: Date.now(),
      total: 1,
      correct: 1,
      settings: { shuffleQuestions: true, shuffleOptions: true },
    });
    await db.attemptAnswers.add({
      id: newId(),
      attemptId,
      questionId: q1.id,
      deckId: deck1Id,
      selectedOptionIds: q1.correctOptionIds,
      isCorrect: true,
      answeredAt: Date.now(),
      timeMs: 1000,
    });
    await db.reviewStates.add({
      questionId: q1.id,
      deckId: deck1Id,
      box: 2,
      dueAt: Date.now(),
      timesSeen: 1,
      timesCorrect: 1,
      timesWrong: 0,
      lastResult: 'correct',
    });

    await deleteQuestion(addedId);
    expect((await getDeck(deck1Id))?.questionCount).toBe(1);

    // Cascade delete deck1
    await deleteDeck(deck1Id);

    expect(await getDeck(deck1Id)).toBeUndefined();
    expect(await db.questions.where('deckId').equals(deck1Id).count()).toBe(0);
    expect(await db.attempts.where('deckId').equals(deck1Id).count()).toBe(0);
    expect(await db.attemptAnswers.where('deckId').equals(deck1Id).count()).toBe(0);
    expect(await db.reviewStates.where('deckId').equals(deck1Id).count()).toBe(0);
    expect(await db.sourceFiles.where('deckId').equals(deck1Id).count()).toBe(0);

    // Ensure deck2 remained untouched
    expect(await getDeck(deck2Id)).toBeDefined();
    expect(await db.questions.where('deckId').equals(deck2Id).count()).toBe(1);
    expect(await db.sourceFiles.where('deckId').equals(deck2Id).count()).toBe(1);
  });
});
