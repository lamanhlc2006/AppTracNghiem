import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ParsedQuestion } from '../import/types';
import { newId } from '../lib/id';
import {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  BackupError,
  exportAll,
  exportDeck,
  importBackup,
} from './backup';
import { db } from './db';
import { createDeckFromParsed, getDeck, listDecks } from './repositories/deckRepo';
import { getQuestionsByDeck } from './repositories/questionRepo';
import { setSetting } from './repositories/settingsRepo';
import { startAttempt, submitExamAttempt } from './repositories/attemptRepo';

afterEach(async () => {
  vi.restoreAllMocks();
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
      await db.attemptAnswers.clear();
      await db.attempts.clear();
      await db.reviewStates.clear();
      await db.questions.clear();
      await db.sourceFiles.clear();
      await db.decks.clear();
      await db.settings.clear();
    },
  );
});

function makeParsed(label: string, count: number): ParsedQuestion[] {
  return Array.from({ length: count }, (_, idx) => ({
    sourceNumber: idx + 1,
    text: `${label} câu ${idx + 1}?`,
    options: [
      { label: 'A', text: 'Đúng', lockPosition: false },
      { label: 'B', text: 'Sai', lockPosition: false },
    ],
    correctLabels: ['A'],
    type: 'single',
    warnings: [],
    lineRange: [idx * 3, idx * 3 + 2],
  }));
}

describe('backup (T9.2)', () => {
  it('performs full round-trip exportAll -> wipe -> importBackup replace restoring all tables (excluding sourceFiles)', async () => {
    const fakeFile = new File(['dummy'], 'source.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const deckId = await createDeckFromParsed(
      'Toán',
      'docx',
      'source.docx',
      makeParsed('Toán', 2),
      fakeFile,
    );
    const questions = await getQuestionsByDeck(deckId);
    await setSetting('theme', 'dark');
    await setSetting('srs.newPerDay', 15);

    const attempt = await startAttempt({
      deckId,
      mode: 'exam',
      total: 2,
      queue: questions.map((q) => q.id),
      cursor: 0,
      seed: 42,
      startedAt: 1_700_000_000_000,
      settings: { shuffleQuestions: true, shuffleOptions: true, count: 2 },
    });
    await submitExamAttempt({
      attemptId: attempt.id,
      finishedAt: 1_700_000_030_000,
      entries: [
        {
          questionId: questions[0]!.id,
          selectedOptionIds: questions[0]!.correctOptionIds,
          isCorrect: true,
          timeMs: 3000,
        },
        {
          questionId: questions[1]!.id,
          selectedOptionIds: [questions[1]!.options[1]!.id],
          isCorrect: false,
          timeMs: 4000,
        },
      ],
    });

    const exported = await exportAll(1_700_000_100_000);
    expect(exported.app).toBe(BACKUP_APP_ID);
    expect(exported.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(exported.decks).toHaveLength(1);
    expect(exported.questions).toHaveLength(2);
    expect(exported.attempts).toHaveLength(1);
    expect(exported.attemptAnswers).toHaveLength(2);
    expect(exported.reviewStates).toHaveLength(2);
    expect(exported.settings).toHaveLength(2);
    expect('sourceFiles' in exported).toBe(false);

    // Clear entire database and restore from serialized JSON string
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
        await db.attemptAnswers.clear();
        await db.attempts.clear();
        await db.reviewStates.clear();
        await db.questions.clear();
        await db.sourceFiles.clear();
        await db.decks.clear();
        await db.settings.clear();
      },
    );
    expect(await listDecks()).toHaveLength(0);

    const jsonText = JSON.stringify(exported);
    const result = await importBackup(jsonText, 'replace');
    expect(result).toEqual({ mode: 'replace', decksImported: 1, questionsImported: 2 });

    expect((await getDeck(deckId))?.name).toBe('Toán');
    expect(await getQuestionsByDeck(deckId)).toHaveLength(2);
    expect(await db.attempts.count()).toBe(1);
    expect(await db.attemptAnswers.count()).toBe(2);
    expect(await db.reviewStates.count()).toBe(2);
    expect((await db.settings.get('theme'))?.value).toBe('dark');
    expect((await db.settings.get('srs.newPerDay'))?.value).toBe(15);
    expect(await db.sourceFiles.count()).toBe(0);
  });

  it('exports a single deck without history via exportDeck and rejects missing deck', async () => {
    const deckId = await createDeckFromParsed('Sử', 'docx', undefined, makeParsed('Sử', 3));
    const single = await exportDeck(deckId);
    expect(single.decks).toHaveLength(1);
    expect(single.decks[0]?.id).toBe(deckId);
    expect(single.questions).toHaveLength(3);
    expect(single.attempts).toEqual([]);
    expect(single.attemptAnswers).toEqual([]);
    expect(single.reviewStates).toEqual([]);
    expect(single.settings).toEqual([]);

    await expect(exportDeck('missing-deck')).rejects.toMatchObject({ code: 'DECK_NOT_FOUND' });
  });

  it('rejects invalid JSON, invalid zod schema, and higher schemaVersion', async () => {
    await expect(importBackup('{bad json', 'merge')).rejects.toMatchObject({
      code: 'INVALID_JSON',
    });

    await expect(
      importBackup({ app: 'WrongApp', schemaVersion: 1 }, 'merge'),
    ).rejects.toMatchObject({
      code: 'INVALID_SCHEMA',
    });

    await expect(
      importBackup(
        {
          app: BACKUP_APP_ID,
          schemaVersion: BACKUP_SCHEMA_VERSION + 1,
          exportedAt: 1000,
          decks: [],
          questions: [],
        },
        'merge',
      ),
    ).rejects.toMatchObject({ code: 'UNSUPPORTED_VERSION' });

    // Valid header + version, invalid nested deck shape
    await expect(
      importBackup(
        {
          app: BACKUP_APP_ID,
          schemaVersion: 1,
          exportedAt: 1000,
          decks: [{ id: '', name: 123 }],
          questions: [],
        },
        'merge',
      ),
    ).rejects.toBeInstanceOf(BackupError);
  });

  it('merges backups keeping records with newer updatedAt and adding non-duplicate items', async () => {
    const deckId = await createDeckFromParsed('Tên cũ', 'docx', undefined, makeParsed('Gốc', 2));
    const localDeck = (await getDeck(deckId))!;
    const localQuestions = await getQuestionsByDeck(deckId);
    const q1 = localQuestions[0]!;
    const q2 = localQuestions[1]!;

    // Make local q1 newer than incoming, while incoming deck & q2 are newer than local
    await db.questions.update(q1.id, {
      text: 'Bản local mới hơn',
      updatedAt: localDeck.updatedAt + 5000,
    });
    await setSetting('theme', 'light');

    const extraDeckId = newId();
    const extraQId = newId();
    const incoming = {
      app: BACKUP_APP_ID,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: Date.now(),
      decks: [
        { ...localDeck, name: 'Tên mới hơn', updatedAt: localDeck.updatedAt + 10_000 },
        {
          id: extraDeckId,
          name: 'Bộ đề thêm',
          sourceType: 'manual' as const,
          questionCount: 1,
          createdAt: 1000,
          updatedAt: 2000,
        },
      ],
      questions: [
        { ...q1, text: 'Bản backup cũ hơn', updatedAt: localDeck.updatedAt + 1000 },
        { ...q2, text: 'Câu 2 đã cập nhật từ backup', updatedAt: localDeck.updatedAt + 8000 },
        {
          id: newId(),
          deckId,
          order: 3,
          text: 'Câu 3 mới thêm từ backup',
          options: q1.options,
          correctOptionIds: q1.correctOptionIds,
          type: 'single' as const,
          bookmarked: 0 as const,
          needsReview: 0 as const,
          createdAt: 1000,
          updatedAt: 2000,
        },
        {
          id: extraQId,
          deckId: extraDeckId,
          order: 1,
          text: 'Câu bộ đề mới',
          options: q1.options,
          correctOptionIds: q1.correctOptionIds,
          type: 'single' as const,
          bookmarked: 0 as const,
          needsReview: 0 as const,
          createdAt: 1000,
          updatedAt: 2000,
        },
      ],
      attempts: [],
      attemptAnswers: [],
      reviewStates: [],
      settings: [
        { key: 'theme', value: 'dark' }, // existing key should stay 'light'
        { key: 'exam.defaultCount', value: 25 }, // missing key should be added
      ],
    };

    await importBackup(incoming, 'merge');

    const mergedDeck = await getDeck(deckId);
    expect(mergedDeck?.name).toBe('Tên mới hơn');
    expect(mergedDeck?.questionCount).toBe(3);

    const mergedQ1 = await db.questions.get(q1.id);
    const mergedQ2 = await db.questions.get(q2.id);
    expect(mergedQ1?.text).toBe('Bản local mới hơn');
    expect(mergedQ2?.text).toBe('Câu 2 đã cập nhật từ backup');

    expect((await getDeck(extraDeckId))?.name).toBe('Bộ đề thêm');
    expect((await db.settings.get('theme'))?.value).toBe('light');
    expect((await db.settings.get('exam.defaultCount'))?.value).toBe(25);
  });

  it('rolls back cleanly without losing existing data if an error happens mid-transaction', async () => {
    const deckId = await createDeckFromParsed(
      'Dữ liệu hiện tại',
      'docx',
      undefined,
      makeParsed('Cũ', 2),
    );
    await setSetting('theme', 'dark');

    const validIncoming = await exportAll();
    // Modify incoming payload so we can observe whether replace wiped old data
    validIncoming.decks[0]!.name = 'Dữ liệu mới';

    // Simulate an unexpected DB failure halfway through the replace transaction
    vi.spyOn(db.questions, 'bulkPut').mockRejectedValueOnce(new Error('Simulated disk error'));

    await expect(importBackup(validIncoming, 'replace')).rejects.toThrow('Simulated disk error');

    // Existing deck, questions, and settings must remain completely intact!
    const keptDeck = await getDeck(deckId);
    expect(keptDeck?.name).toBe('Dữ liệu hiện tại');
    expect(await getQuestionsByDeck(deckId)).toHaveLength(2);
    expect((await db.settings.get('theme'))?.value).toBe('dark');
  });
});
