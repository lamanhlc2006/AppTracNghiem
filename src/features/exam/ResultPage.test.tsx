// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { startAttempt, submitExamAttempt } from '../../db/repositories/attemptRepo';
import { createDeckFromParsed } from '../../db/repositories/deckRepo';
import { deleteQuestion, getQuestionsByDeck } from '../../db/repositories/questionRepo';
import type { ParsedQuestion } from '../../import/types';
import { STRINGS } from '../../lib/strings';
import { buildExamQueue } from '../../study/session';
import { arrangeOptions, createRng, deriveQuestionSeed } from '../../study/shuffle';
import { ResultPage } from './ResultPage';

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

function renderResult(attemptId: string) {
  return render(
    <MemoryRouter initialEntries={[`/result/${attemptId}`]}>
      <Routes>
        <Route path="/result/:attemptId" element={<ResultPage />} />
        <Route path="/deck/:id" element={<div>DeckHome</div>} />
        <Route path="/" element={<div>LibraryHome</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ResultPage (T6.3)', () => {
  it('shows /10 score, %, duration, filters (all/wrong/unanswered), and exact seeded option labels + explanations', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Câu đúng là?',
        options: [
          { label: 'A', text: 'Đáp án đúng 1', lockPosition: false },
          { label: 'B', text: 'Đáp án nhiễu 1', lockPosition: false },
          { label: 'C', text: 'Đáp án nhiễu 2', lockPosition: false },
        ],
        correctLabels: ['A'],
        explanation: 'Giải thích câu 1.',
        type: 'single',
        warnings: [],
        lineRange: [0, 4],
      },
      {
        sourceNumber: 2,
        text: 'Câu làm sai là?',
        options: [
          { label: 'A', text: 'Lựa chọn X', lockPosition: false },
          { label: 'B', text: 'Lựa chọn Y', lockPosition: false },
        ],
        correctLabels: ['A'],
        explanation: 'Giải thích câu 2.',
        type: 'single',
        warnings: [],
        lineRange: [5, 9],
      },
      {
        sourceNumber: 3,
        text: 'Câu bỏ trống là?',
        options: [
          { label: 'A', text: 'Option P', lockPosition: false },
          { label: 'B', text: 'Option Q', lockPosition: false },
        ],
        correctLabels: ['B'],
        type: 'single',
        warnings: [],
        lineRange: [10, 13],
      },
    ];

    const deckId = await createDeckFromParsed('Đề kiểm tra', 'docx', 'kt.docx', sample);
    const questions = await getQuestionsByDeck(deckId);
    const seed = 424242;
    const queue = buildExamQueue(questions, { count: 3, shuffle: true, seed });
    const qById = new Map(questions.map((q) => [q.id, q]));

    const qAt0 = qById.get(queue[0]!)!;
    const qAt1 = qById.get(queue[1]!)!;
    const qAt2 = qById.get(queue[2]!)!;

    // Answer Q1 (the correct question text) right, Q2 wrong, Q3 unanswered
    const q1 = questions[0]!;
    const q2 = questions[1]!;
    const q3 = questions[2]!;
    const q2WrongOpt = q2.options.find((o) => !q2.correctOptionIds.includes(o.id))!;

    // Precompute exact shuffled label shown at queue position of q2 for wrong selection + correct option
    const q2Idx = queue.indexOf(q2.id);
    const q2Arranged = arrangeOptions(q2.options, createRng(deriveQuestionSeed(seed, q2Idx)), true);
    const expectedWrongLabel = q2Arranged.find((o) => o.option.id === q2WrongOpt.id)!.displayLabel;
    const expectedCorrectLabel = q2Arranged.find((o) =>
      q2.correctOptionIds.includes(o.option.id),
    )!.displayLabel;

    const startedAt = 1_700_000_000_000;
    const attempt = await startAttempt({
      deckId,
      mode: 'exam',
      total: 3,
      queue,
      cursor: 0,
      seed,
      startedAt,
      settings: { shuffleQuestions: true, shuffleOptions: true, count: 3, timeLimitSec: 900 },
    });

    await submitExamAttempt({
      attemptId: attempt.id,
      finishedAt: startedAt + 65_000,
      entries: [
        {
          questionId: qAt0.id,
          selectedOptionIds:
            qAt0.id === q3.id ? [] : qAt0.id === q1.id ? q1.correctOptionIds : [q2WrongOpt.id],
          isCorrect: qAt0.id === q1.id,
          timeMs: 10000,
        },
        {
          questionId: qAt1.id,
          selectedOptionIds:
            qAt1.id === q3.id ? [] : qAt1.id === q1.id ? q1.correctOptionIds : [q2WrongOpt.id],
          isCorrect: qAt1.id === q1.id,
          timeMs: 10000,
        },
        {
          questionId: qAt2.id,
          selectedOptionIds:
            qAt2.id === q3.id ? [] : qAt2.id === q1.id ? q1.correctOptionIds : [q2WrongOpt.id],
          isCorrect: qAt2.id === q1.id,
          timeMs: 10000,
        },
      ],
    });

    renderResult(attempt.id);

    await screen.findByRole('heading', { name: STRINGS.resultPage.title });
    // Score /10 (1 decimal place), raw count, %, duration
    expect(screen.getByText('3.3/10')).toBeInTheDocument();
    expect(screen.getByText('1/3')).toBeInTheDocument();
    expect(screen.getByText('33%')).toBeInTheDocument();
    expect(screen.getByText('1:05')).toBeInTheDocument();

    // All 3 questions appear in review list initially
    expect(screen.getByText('Câu đúng là?')).toBeInTheDocument();
    expect(screen.getByText('Câu làm sai là?')).toBeInTheDocument();
    expect(screen.getByText('Câu bỏ trống là?')).toBeInTheDocument();
    expect(screen.getByText('Giải thích câu 1.')).toBeInTheDocument();
    expect(screen.getByText('Giải thích câu 2.')).toBeInTheDocument();

    // Filter "Sai (1)"
    fireEvent.click(screen.getByRole('button', { name: 'Sai (1)' }));
    expect(screen.getByText('Câu làm sai là?')).toBeInTheDocument();
    expect(screen.queryByText('Câu đúng là?')).not.toBeInTheDocument();
    expect(screen.queryByText('Câu bỏ trống là?')).not.toBeInTheDocument();
    expect(screen.getByText(/Bạn chọn:/)).toHaveTextContent(expectedWrongLabel);
    expect(screen.getByText(/Đáp án đúng:/)).toHaveTextContent(expectedCorrectLabel);

    // Filter "Chưa làm (1)"
    fireEvent.click(screen.getByRole('button', { name: 'Chưa làm (1)' }));
    expect(screen.getByText('Câu bỏ trống là?')).toBeInTheDocument();
    expect(screen.queryByText('Câu làm sai là?')).not.toBeInTheDocument();
    expect(screen.getByText(/Bạn chọn:/)).toHaveTextContent(STRINGS.resultPage.noneSelectedLabel);
  });

  it('tolerates deleted questions referenced by an attempt without crashing and preserves score', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Câu sẽ bị xoá?',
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
        text: 'Câu còn lại?',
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

    const deckId = await createDeckFromParsed('Đề xoá câu', 'docx', undefined, sample);
    const questions = await getQuestionsByDeck(deckId);
    const q1 = questions[0]!;
    const q2 = questions[1]!;

    const attempt = await startAttempt({
      deckId,
      mode: 'practice',
      total: 2,
      queue: [q1.id, q2.id],
      cursor: 0,
      seed: 12,
      settings: { shuffleQuestions: false, shuffleOptions: false },
    });
    await submitExamAttempt({
      attemptId: attempt.id,
      entries: [
        {
          questionId: q1.id,
          selectedOptionIds: q1.correctOptionIds,
          isCorrect: true,
          timeMs: 1000,
        },
        {
          questionId: q2.id,
          selectedOptionIds: [q2.options[0]!.id],
          isCorrect: false,
          timeMs: 1000,
        },
      ],
    });

    // Delete Q1 after finishing attempt
    await deleteQuestion(q1.id);

    renderResult(attempt.id);

    await screen.findByRole('heading', { name: STRINGS.resultPage.title });
    expect(screen.getByText('5.0/10')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText(STRINGS.resultPage.questionDeleted)).toBeInTheDocument();
    expect(screen.getByText('Câu còn lại?')).toBeInTheDocument();
  });
});
