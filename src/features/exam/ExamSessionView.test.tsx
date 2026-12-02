// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../db/db';
import { getAttempt, getAttemptAnswers, startAttempt } from '../../db/repositories/attemptRepo';
import { createDeckFromParsed } from '../../db/repositories/deckRepo';
import { getQuestionsByDeck } from '../../db/repositories/questionRepo';
import type { ParsedQuestion } from '../../import/types';
import { STRINGS } from '../../lib/strings';
import { StudyPage } from '../practice/StudyPage';
import { useStudySessionStore } from '../practice/studySessionStore';
import { ResultPage } from './ResultPage';

afterEach(async () => {
  vi.restoreAllMocks();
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

function renderExamStudy(attemptId: string, deckId: string) {
  return render(
    <MemoryRouter initialEntries={[`/study/${attemptId}`]}>
      <Routes>
        <Route path="/deck/:id" element={<div>DeckView:{deckId}</div>} />
        <Route path="/study/:attemptId" element={<StudyPage />} />
        <Route path="/result/:attemptId" element={<ResultPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function seedExamDeck() {
  const sample: ParsedQuestion[] = [
    {
      sourceNumber: 1,
      text: 'Thủ đô nước Pháp là?',
      options: [
        { label: 'A', text: 'Paris', lockPosition: false },
        { label: 'B', text: 'Lyon', lockPosition: false },
      ],
      correctLabels: ['A'],
      explanation: 'Paris là thủ đô.',
      type: 'single',
      warnings: [],
      lineRange: [0, 4],
    },
    {
      sourceNumber: 2,
      text: 'Chọn số lẻ:',
      options: [
        { label: 'A', text: '1', lockPosition: false },
        { label: 'B', text: '2', lockPosition: false },
        { label: 'C', text: '3', lockPosition: false },
      ],
      correctLabels: ['A', 'C'],
      type: 'multi',
      warnings: [],
      lineRange: [5, 8],
    },
    {
      sourceNumber: 3,
      text: 'Mặt trời mọc hướng nào?',
      options: [
        { label: 'A', text: 'Đông', lockPosition: false },
        { label: 'B', text: 'Tây', lockPosition: false },
      ],
      correctLabels: ['A'],
      type: 'single',
      warnings: [],
      lineRange: [9, 12],
    },
  ];

  const deckId = await createDeckFromParsed('Đề thi mẫu', 'docx', 'thi.docx', sample);
  const questions = await getQuestionsByDeck(deckId);
  return { deckId, questions };
}

describe('ExamSessionView (T6.2)', () => {
  it('hides right/wrong feedback, allows changing options, tracks navigator status/flags, and confirms submit with unanswered questions', async () => {
    const { deckId, questions } = await seedExamDeck();
    const attempt = await startAttempt({
      deckId,
      mode: 'exam',
      total: 3,
      queue: questions.map((q) => q.id),
      cursor: 0,
      seed: 101,
      settings: {
        shuffleQuestions: false,
        shuffleOptions: false,
        count: 3,
      },
    });

    renderExamStudy(attempt.id, deckId);

    await screen.findByRole('heading', { name: 'Câu 1/3' });
    expect(screen.getByText(STRINGS.examPage.noTimeLimit)).toBeInTheDocument();

    // Select option B first (wrong), then change to option A (right) - NO immediate feedback shown
    fireEvent.click(screen.getByRole('radio', { name: /Lyon/ }));
    expect(screen.queryByText(/Chính xác!|Chưa đúng\.|Paris là thủ đô\./)).not.toBeInTheDocument();
    expect(screen.queryByText(STRINGS.studyPage.explanationLabel)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Paris/ }));
    expect(screen.getByRole('radio', { name: /Paris/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: /Lyon/ })).toHaveAttribute('aria-checked', 'false');

    // No AttemptAnswer written yet until final submit
    expect(await getAttemptAnswers(attempt.id)).toHaveLength(0);

    // Move to Q2 via ArrowRight, select multi options A and C, and flag for review
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    await screen.findByRole('heading', { name: 'Câu 2/3' });
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]!);
    fireEvent.click(checkboxes[2]!);

    fireEvent.click(screen.getByRole('button', { name: new RegExp(STRINGS.examPage.flagButton) }));

    // Navigator shows Q1 answered, Q2 flagged + answered, Q3 unanswered
    const nav = screen.getByRole('complementary', { name: STRINGS.examPage.navigatorTitle });
    expect(within(nav).getByRole('button', { name: 'Câu 1: Đã làm' })).toBeInTheDocument();
    expect(
      within(nav).getByRole('button', { name: 'Câu 2: Đã làm, Đánh dấu xem lại' }),
    ).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: 'Câu 3: Chưa làm' })).toBeInTheDocument();

    // Jump back to Q1 via navigator and verify selection persisted
    fireEvent.click(within(nav).getByRole('button', { name: 'Câu 1: Đã làm' }));
    await screen.findByRole('heading', { name: 'Câu 1/3' });
    expect(screen.getByRole('radio', { name: /Paris/ })).toHaveAttribute('aria-checked', 'true');

    // Request submit with Q3 still unanswered -> ConfirmDialog appears
    fireEvent.click(screen.getByRole('button', { name: STRINGS.examPage.submitButton }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Còn 1 câu chưa trả lời');

    fireEvent.click(
      within(dialog).getByRole('button', { name: STRINGS.examPage.submitConfirmAction }),
    );

    await screen.findByRole('heading', { name: STRINGS.resultPage.title });
    expect(screen.getByText('2/3')).toBeInTheDocument();

    const savedAnswers = await getAttemptAnswers(attempt.id);
    expect(savedAnswers).toHaveLength(2);
    const finished = await getAttempt(attempt.id);
    expect(finished?.correct).toBe(2);
    expect(finished?.finishedAt).toBeTypeOf('number');
  });

  it('computes wall-clock timer after switching tabs and auto-submits when time runs out', async () => {
    const startMs = 1_700_000_000_000;
    let fakeNow = startMs;
    vi.spyOn(Date, 'now').mockImplementation(() => fakeNow);

    const { deckId, questions } = await seedExamDeck();
    const attempt = await startAttempt({
      deckId,
      mode: 'exam',
      total: 3,
      queue: questions.map((q) => q.id),
      cursor: 0,
      seed: 202,
      startedAt: startMs,
      settings: {
        shuffleQuestions: false,
        shuffleOptions: false,
        count: 3,
        timeLimitSec: 120,
      },
    });

    renderExamStudy(attempt.id, deckId);

    await screen.findByRole('heading', { name: 'Câu 1/3' });
    expect(screen.getByLabelText(STRINGS.examPage.timeRemainingLabel)).toHaveTextContent('02:00');

    // Answer Q1 correctly
    fireEvent.click(screen.getByRole('radio', { name: /Paris/ }));

    // Simulate user switching tabs for 60 seconds and returning
    fakeNow = startMs + 60_000;
    window.dispatchEvent(new Event('focus'));

    await waitFor(() => {
      expect(screen.getByLabelText(STRINGS.examPage.timeRemainingLabel)).toHaveTextContent('01:00');
    });

    // Simulate time expiring completely (120 seconds elapsed)
    fakeNow = startMs + 120_000;
    window.dispatchEvent(new Event('focus'));

    await screen.findByRole('heading', { name: STRINGS.resultPage.title });
    expect(screen.getByText('1/3')).toBeInTheDocument();

    const finished = await getAttempt(attempt.id);
    expect(finished?.durationSec).toBe(120);
    expect(finished?.correct).toBe(1);
    expect(await getAttemptAnswers(attempt.id)).toHaveLength(1);
  });

  it('restores selections, flags and position after a reload (R-6.1)', async () => {
    const { deckId, questions } = await seedExamDeck();
    const attempt = await startAttempt({
      deckId,
      mode: 'exam',
      total: 3,
      queue: questions.map((q) => q.id),
      cursor: 0,
      seed: 303,
      settings: { shuffleQuestions: false, shuffleOptions: false, count: 3 },
    });

    const first = renderExamStudy(attempt.id, deckId);
    await screen.findByRole('heading', { name: 'Câu 1/3' });
    fireEvent.click(screen.getByRole('radio', { name: /Paris/ }));
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    await screen.findByRole('heading', { name: 'Câu 2/3' });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(STRINGS.examPage.flagButton) }));

    await waitFor(async () => {
      const saved = await getAttempt(attempt.id);
      expect(saved?.cursor).toBe(1);
      expect(saved?.examDraft?.flagged).toEqual([questions[1]!.id]);
    });

    // Simulate reload: unmount and render the same attempt from scratch
    first.unmount();
    useStudySessionStore.getState().resetAll();
    renderExamStudy(attempt.id, deckId);

    await screen.findByRole('heading', { name: 'Câu 2/3' });
    const nav = screen.getByRole('complementary', { name: STRINGS.examPage.navigatorTitle });
    expect(within(nav).getByRole('button', { name: 'Câu 1: Đã làm' })).toBeInTheDocument();
    expect(
      within(nav).getByRole('button', { name: 'Câu 2: Đánh dấu xem lại' }),
    ).toBeInTheDocument();

    fireEvent.click(within(nav).getByRole('button', { name: 'Câu 1: Đã làm' }));
    await screen.findByRole('heading', { name: 'Câu 1/3' });
    expect(screen.getByRole('radio', { name: /Paris/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('discards the unfinished exam attempt when the user exits', async () => {
    const { deckId, questions } = await seedExamDeck();
    const attempt = await startAttempt({
      deckId,
      mode: 'exam',
      total: 3,
      queue: questions.map((q) => q.id),
      cursor: 0,
      seed: 404,
      settings: { shuffleQuestions: false, shuffleOptions: false, count: 3 },
    });

    renderExamStudy(attempt.id, deckId);
    await screen.findByRole('heading', { name: 'Câu 1/3' });
    fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.exitButton }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: STRINGS.examPage.exitConfirmAction }),
    );

    await screen.findByText(`DeckView:${deckId}`);
    expect(await getAttempt(attempt.id)).toBeUndefined();
  });
});
