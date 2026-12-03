// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { createDeckFromParsed } from '../../db/repositories/deckRepo';
import { getQuestionsByDeck } from '../../db/repositories/questionRepo';
import type { ParsedQuestion } from '../../import/types';
import { newId } from '../../lib/id';
import { STRINGS } from '../../lib/strings';
import { startOfLocalDay } from '../../study/srs';
import { StatsPage } from './StatsPage';

afterEach(async () => {
  cleanup();
  await db.transaction(
    'rw',
    [db.decks, db.questions, db.attempts, db.attemptAnswers, db.reviewStates],
    async () => {
      await db.attemptAnswers.clear();
      await db.attempts.clear();
      await db.reviewStates.clear();
      await db.questions.clear();
      await db.decks.clear();
    },
  );
});

function makeParsed(prefix: string, count: number): ParsedQuestion[] {
  return Array.from({ length: count }, (_, idx) => ({
    sourceNumber: idx + 1,
    text: `${prefix} câu ${idx + 1}?`,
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

describe('StatsPage (T8.2)', () => {
  it('shows empty state when there are no decks or recorded answers', async () => {
    render(
      <MemoryRouter>
        <StatsPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(STRINGS.statsPage.emptyTitle)).toBeInTheDocument();
    });
  });

  it('aggregates streak, today count, accuracy, mastery, box chart, recent exams, and top wrong', async () => {
    const now = Date.now();
    const yesterday = startOfLocalDay(now, -1) + 12 * 3_600_000;

    const deckA = await createDeckFromParsed('Hoá học', 'docx', undefined, makeParsed('Hoá', 2));
    const deckB = await createDeckFromParsed('Lịch sử', 'docx', undefined, makeParsed('Sử', 2));
    const qA = await getQuestionsByDeck(deckA);
    const qB = await getQuestionsByDeck(deckB);

    await db.reviewStates.bulkPut([
      {
        questionId: qA[0]!.id,
        deckId: deckA,
        box: 5,
        dueAt: startOfLocalDay(now, 16),
        timesSeen: 5,
        timesCorrect: 5,
        timesWrong: 0,
      },
      {
        questionId: qB[0]!.id,
        deckId: deckB,
        box: 1,
        dueAt: startOfLocalDay(now, 0),
        timesSeen: 4,
        timesCorrect: 0,
        timesWrong: 4,
      },
      {
        // Orphan reviewState should not crash topWrong or inflate deckMastery
        questionId: 'deleted-q',
        deckId: deckA,
        box: 5,
        dueAt: now,
        timesSeen: 10,
        timesCorrect: 0,
        timesWrong: 10,
      },
    ]);

    const finishedExam = newId();
    await db.attempts.bulkAdd([
      {
        id: finishedExam,
        deckId: deckA,
        mode: 'exam',
        startedAt: now - 100_000,
        finishedAt: now - 50_000,
        durationSec: 50,
        total: 10,
        correct: 8,
        settings: { shuffleQuestions: true, shuffleOptions: true },
      },
      {
        id: newId(),
        deckId: deckB,
        mode: 'exam',
        startedAt: now - 20_000,
        total: 10,
        correct: 0, // unfinished -> excluded
        settings: { shuffleQuestions: true, shuffleOptions: true },
      },
    ]);

    await db.attemptAnswers.bulkAdd([
      {
        id: newId(),
        attemptId: finishedExam,
        questionId: qA[0]!.id,
        deckId: deckA,
        selectedOptionIds: qA[0]!.correctOptionIds,
        isCorrect: true,
        answeredAt: yesterday,
        timeMs: 1000,
      },
      {
        id: newId(),
        attemptId: finishedExam,
        questionId: qA[0]!.id,
        deckId: deckA,
        selectedOptionIds: qA[0]!.correctOptionIds,
        isCorrect: true,
        answeredAt: now - 5000,
        timeMs: 1000,
      },
      {
        id: newId(),
        attemptId: finishedExam,
        questionId: qB[0]!.id,
        deckId: deckB,
        selectedOptionIds: [qB[0]!.options[1]!.id],
        isCorrect: false,
        answeredAt: now - 3000,
        timeMs: 1000,
      },
      {
        id: newId(),
        attemptId: finishedExam,
        questionId: qA[1]!.id,
        deckId: deckA,
        selectedOptionIds: qA[1]!.correctOptionIds,
        isCorrect: true,
        answeredAt: now - 1000,
        timeMs: 1000,
      },
    ]);

    render(
      <MemoryRouter>
        <StatsPage />
      </MemoryRouter>,
    );

    await screen.findByText(STRINGS.statsPage.byDeckTitle);

    // Streak: 2, today: 3, accuracy: 3/4 = 75%, overall mastery: 1/4 = 25%
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getByText(/3\/4 câu đã làm/)).toBeInTheDocument();
    expect(screen.getByText(/Chưa học: 2 câu/)).toBeInTheDocument();
    expect(screen.getByText(/8\.0\/10/)).toBeInTheDocument();
    expect(screen.getByText('Sử câu 1?')).toBeInTheDocument();
    expect(screen.getByText(/Sai 4\/4 lần/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Hoá học/ })).toHaveAttribute('href', `/deck/${deckA}`);
    expect(screen.getByRole('link', { name: /Lịch sử/ })).toHaveAttribute('href', `/deck/${deckB}`);
  });
});
