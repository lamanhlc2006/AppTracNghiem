// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { createDeckFromParsed } from '../../db/repositories/deckRepo';
import { setSetting } from '../../db/repositories/settingsRepo';
import type { ParsedQuestion } from '../../import/types';
import { STRINGS } from '../../lib/strings';
import { DeckDetailPage } from '../deck/DeckDetailPage';
import { ResultPage } from '../exam/ResultPage';
import { StudyPage } from './StudyPage';
import { useStudySessionStore } from './studySessionStore';

afterEach(async () => {
  cleanup();
  useStudySessionStore.getState().resetAll();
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

function renderPracticeFlow(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/" element={<div>LibraryHome</div>} />
        <Route path="/deck/:id" element={<DeckDetailPage />} />
        <Route path="/study/:attemptId" element={<StudyPage />} />
        <Route path="/result/:attemptId" element={<ResultPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function seedSampleDeck() {
  await setSetting('shuffleQuestions', false);
  await setSetting('shuffleOptions', false);

  const sample: ParsedQuestion[] = [
    {
      sourceNumber: 1,
      text: 'Thủ đô của Việt Nam là?',
      options: [
        { label: 'A', text: 'Hà Nội', lockPosition: false },
        { label: 'B', text: 'Huế', lockPosition: false },
      ],
      correctLabels: ['A'],
      explanation: 'Hà Nội là thủ đô từ năm 1945.',
      type: 'single',
      warnings: [],
      lineRange: [0, 4],
    },
    {
      sourceNumber: 2,
      text: 'Kết quả của 2 + 2 là?',
      options: [
        { label: 'A', text: '3', lockPosition: false },
        { label: 'B', text: '4', lockPosition: false },
      ],
      correctLabels: ['B'],
      type: 'single',
      warnings: [],
      lineRange: [5, 8],
    },
    {
      sourceNumber: 3,
      text: 'Câu chưa có đáp án bị loại',
      options: [
        { label: 'A', text: 'Một', lockPosition: false },
        { label: 'B', text: 'Hai', lockPosition: false },
      ],
      correctLabels: [],
      type: 'single',
      warnings: ['NO_CORRECT_ANSWER'],
      lineRange: [9, 12],
    },
  ];

  return createDeckFromParsed('Đề mẫu', 'docx', 'mau.docx', sample);
}

describe('StudyPage (T5.5)', () => {
  it('walks through single-choice questions, reveals feedback + explanation, and finishes to ResultPage', async () => {
    const deckId = await seedSampleDeck();
    renderPracticeFlow(`/deck/${deckId}`);

    const practiceBtn = await screen.findByRole('button', { name: /Luyện tập/ });
    fireEvent.click(practiceBtn);

    // Question 1 of 2 (question 3 was skipped because needsReview = 1)
    await screen.findByRole('heading', { name: 'Câu 1/2' });
    expect(screen.getByText('Thủ đô của Việt Nam là?')).toBeInTheDocument();

    // Answer Q1 correctly
    fireEvent.click(screen.getByRole('button', { name: /Hà Nội/ }));

    await screen.findByText(/Chính xác!/);
    expect(screen.getByText(/Đáp án đúng:/)).toBeInTheDocument();
    expect(screen.getByText('Hà Nội là thủ đô từ năm 1945.')).toBeInTheDocument();

    // Advance to Q2
    fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.nextButton }));
    await screen.findByText('Kết quả của 2 + 2 là?');
    expect(screen.getByRole('heading', { name: 'Câu 2/2' })).toBeInTheDocument();

    // Answer Q2 wrongly
    fireEvent.click(screen.getByRole('button', { name: /^A\s*3$/i }));

    await screen.findByText(/Chưa đúng\./);
    expect(screen.getByText(/Đáp án đúng:/)).toHaveTextContent('B');

    // Finish attempt -> navigates to temporary ResultPage
    fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.finishButton }));

    await screen.findByRole('heading', { name: STRINGS.resultPage.title });
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();

    const attempts = await db.attempts.where('deckId').equals(deckId).toArray();
    expect(attempts).toHaveLength(1);
    expect(attempts[0]!.finishedAt).toBeTypeOf('number');
    expect(attempts[0]!.correct).toBe(1);
    expect(attempts[0]!.total).toBe(2);
  });

  it('asks for confirmation before exiting study session back to deck', async () => {
    const deckId = await seedSampleDeck();
    renderPracticeFlow(`/deck/${deckId}`);

    fireEvent.click(await screen.findByRole('button', { name: /Luyện tập/ }));
    await screen.findByRole('heading', { name: 'Câu 1/2' });
    expect(screen.getByText('Thủ đô của Việt Nam là?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.exitButton }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(STRINGS.studyPage.exitConfirmTitle)).toBeInTheDocument();

    // Cancel exit stays in study view
    fireEvent.click(
      within(dialog).getByRole('button', { name: STRINGS.importPreview.cancelButton }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Thủ đô của Việt Nam là?')).toBeInTheDocument();

    // Confirm exit returns to DeckDetailPage and keeps attempt unfinished
    fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.exitButton }));
    const confirmDialog = screen.getByRole('dialog');
    fireEvent.click(
      within(confirmDialog).getByRole('button', { name: STRINGS.studyPage.exitConfirmAction }),
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Đề mẫu' })).toBeInTheDocument();
    });
    const attempts = await db.attempts.where('deckId').equals(deckId).toArray();
    expect(attempts[0]!.finishedAt).toBeUndefined();
  });
});
