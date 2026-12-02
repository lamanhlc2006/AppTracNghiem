import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { ParsedQuestion } from '../../import/types';
import { db } from '../db';
import { createDeckFromParsed, getDeck, listDecks } from './deckRepo';
import { getQuestionsByDeck } from './questionRepo';
import { setSetting } from './settingsRepo';

afterEach(async () => {
  await db.transaction('rw', db.decks, db.questions, db.sourceFiles, db.settings, async () => {
    await db.questions.clear();
    await db.sourceFiles.clear();
    await db.decks.clear();
    await db.settings.clear();
  });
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
});
