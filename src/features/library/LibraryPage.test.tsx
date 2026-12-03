// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { createDeckFromParsed } from '../../db/repositories/deckRepo';
import { getQuestionsByDeck } from '../../db/repositories/questionRepo';
import type { ParsedQuestion } from '../../import/types';
import { newId } from '../../lib/id';
import { STRINGS } from '../../lib/strings';
import { startOfLocalDay } from '../../study/srs';
import { LibraryPage } from './LibraryPage';

afterEach(async () => {
  cleanup();
  await db.transaction(
    'rw',
    [db.decks, db.questions, db.attempts, db.attemptAnswers, db.reviewStates, db.settings],
    async () => {
      await db.attemptAnswers.clear();
      await db.attempts.clear();
      await db.reviewStates.clear();
      await db.questions.clear();
      await db.decks.clear();
      await db.settings.clear();
    },
  );
});

function makeParsed(count: number, needsReview = false): ParsedQuestion[] {
  return Array.from({ length: count }, (_, idx) => ({
    sourceNumber: idx + 1,
    text: `Câu ${idx + 1}?`,
    options: [
      { label: 'A', text: 'Đúng', lockPosition: false },
      { label: 'B', text: 'Sai', lockPosition: false },
    ],
    correctLabels: needsReview ? [] : ['A'],
    type: 'single',
    warnings: needsReview ? ['NO_CORRECT_ANSWER'] : [],
    lineRange: [idx * 3, idx * 3 + 2],
  }));
}

function renderLibrary() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<LibraryPage />} />
        <Route path="/study/:attemptId" element={<div>StudyScreen</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LibraryPage', () => {
  it('shows empty state with import CTA when there are no decks', async () => {
    renderLibrary();

    await waitFor(() => {
      expect(screen.getByText(STRINGS.libraryPage.emptyTitle)).toBeInTheDocument();
    });

    const importLinks = screen.getAllByRole('link', { name: STRINGS.libraryPage.importButton });
    expect(importLinks.length).toBeGreaterThanOrEqual(1);
    expect(importLinks[0]).toHaveAttribute('href', '/import');
  });

  it('lists decks with question count, mastery, and formatted lastStudiedAt date', async () => {
    const studiedAt = new Date(2026, 11, 2, 10, 0, 0).getTime();
    await db.decks.bulkAdd([
      {
        id: newId(),
        name: 'Giải tích 1',
        sourceType: 'docx',
        questionCount: 45,
        createdAt: studiedAt - 10000,
        updatedAt: studiedAt,
        lastStudiedAt: studiedAt,
      },
      {
        id: newId(),
        name: 'Lịch sử Đảng',
        sourceType: 'docx',
        questionCount: 12,
        createdAt: studiedAt - 20000,
        updatedAt: studiedAt - 5000,
      },
    ]);

    renderLibrary();

    await waitFor(() => {
      expect(screen.getByText('Giải tích 1')).toBeInTheDocument();
    });

    expect(screen.getByText('45 câu')).toBeInTheDocument();
    expect(screen.getByText(/02\/12\/2026/)).toBeInTheDocument();
    expect(screen.getByText('Lịch sử Đảng')).toBeInTheDocument();
    expect(screen.getByText(/Chưa học/)).toBeInTheDocument();
    expect(screen.getAllByText(/0%/).length).toBe(2);
    expect(screen.getByRole('button', { name: /Cần ôn hôm nay: 0 câu/ })).toBeDisabled();
  });

  it('aggregates due questions across all decks, opens deck picker, and starts SRS session (T7.2)', async () => {
    const now = Date.now();
    const deckA = await createDeckFromParsed('Toán cao cấp', 'docx', undefined, makeParsed(2));
    const deckB = await createDeckFromParsed('Vật lý', 'docx', undefined, makeParsed(3));
    const deckC = await createDeckFromParsed('Đề lỗi', 'docx', undefined, makeParsed(2, true));

    // In deckA: mark 1 question as already reviewed and scheduled for tomorrow; 1 stays unseen -> 1 due
    // In deckB: all 3 unseen -> 3 due
    // In deckC: only needsReview -> 0 due
    const qA = await getQuestionsByDeck(deckA);
    await db.reviewStates.put({
      questionId: qA[0]!.id,
      deckId: deckA,
      box: 2,
      dueAt: startOfLocalDay(now, 1),
      firstReviewedAt: startOfLocalDay(now, -1),
      lastReviewedAt: startOfLocalDay(now, -1),
      timesSeen: 1,
      timesCorrect: 1,
      timesWrong: 0,
      lastResult: 'correct',
      correctStreak: 1,
    });

    renderLibrary();

    const dueCard = await screen.findByRole('button', { name: /Cần ôn hôm nay: 4 câu/ });
    expect(dueCard).toBeEnabled();
    fireEvent.click(dueCard);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Toán cao cấp')).toBeInTheDocument();
    expect(within(dialog).getByText('1 câu')).toBeInTheDocument();
    expect(within(dialog).getByText('Vật lý')).toBeInTheDocument();
    expect(within(dialog).getByText('3 câu')).toBeInTheDocument();
    expect(within(dialog).queryByText('Đề lỗi')).not.toBeInTheDocument();
    expect(deckC).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: /Vật lý/ }));

    await waitFor(() => {
      expect(screen.getByText('StudyScreen')).toBeInTheDocument();
    });

    const attempts = await db.attempts.where('deckId').equals(deckB).toArray();
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({
      deckId: deckB,
      mode: 'srs',
      total: 3,
      cursor: 0,
    });
  });
});
