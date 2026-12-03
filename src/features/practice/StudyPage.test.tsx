// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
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

describe('StudyPage back stack (R-11.1)', () => {
  function BackProbe() {
    const navigate = useNavigate();
    return (
      <button type="button" onClick={() => navigate(-1)}>
        HardwareBack
      </button>
    );
  }

  it('does not return to the exited study session when going back from the deck', async () => {
    const deckId = await seedSampleDeck();
    render(
      <MemoryRouter initialEntries={['/', `/deck/${deckId}`]} initialIndex={1}>
        <BackProbe />
        <Routes>
          <Route path="/" element={<div>LibraryHome</div>} />
          <Route path="/deck/:id" element={<DeckDetailPage />} />
          <Route path="/study/:attemptId" element={<StudyPage />} />
          <Route path="/result/:attemptId" element={<ResultPage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Luyện tập/ }));
    await screen.findByRole('heading', { name: 'Câu 1/2' });
    fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.exitButton }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: STRINGS.studyPage.exitConfirmAction,
      }),
    );
    await screen.findByRole('heading', { name: 'Đề mẫu' });

    fireEvent.click(screen.getByRole('button', { name: 'HardwareBack' }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Câu 1/2' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'Đề mẫu' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'HardwareBack' }));
    expect(await screen.findByText('LibraryHome')).toBeInTheDocument();
  });
});

describe('StudyPage (T5.6)', () => {
  async function seedMultiDeck() {
    await setSetting('shuffleQuestions', false);
    await setSetting('shuffleOptions', false);

    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Chọn tất cả số nguyên tố:',
        options: [
          { label: 'A', text: '2', lockPosition: false },
          { label: 'B', text: '4', lockPosition: false },
          { label: 'C', text: '5', lockPosition: false },
        ],
        correctLabels: ['A', 'C'],
        explanation: '2 và 5 là số nguyên tố.',
        type: 'multi',
        warnings: [],
        lineRange: [0, 4],
      },
      {
        sourceNumber: 2,
        text: 'Thủ đô Nhật Bản là?',
        options: [
          { label: 'A', text: 'Kyoto', lockPosition: false },
          { label: 'B', text: 'Tokyo', lockPosition: false },
        ],
        correctLabels: ['B'],
        type: 'single',
        warnings: [],
        lineRange: [5, 8],
      },
    ];

    return createDeckFromParsed('Đề nhiều đáp án', 'docx', 'multi.docx', sample);
  }

  it('renders checkboxes and Xác nhận button for multi-answer questions and scores exact set match', async () => {
    const deckId = await seedMultiDeck();
    renderPracticeFlow(`/deck/${deckId}`);

    fireEvent.click(await screen.findByRole('button', { name: /Luyện tập/ }));
    await screen.findByRole('heading', { name: 'Câu 1/2' });
    expect(screen.getByText(STRINGS.studyPage.multiInstruction)).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', {
      name: STRINGS.studyPage.confirmAnswerButton,
    });
    expect(confirmBtn).toBeDisabled();

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(3);

    // Toggle A on then off -> button stays disabled
    fireEvent.click(checkboxes[0]!);
    expect(checkboxes[0]).toHaveAttribute('aria-checked', 'true');
    expect(confirmBtn).toBeEnabled();
    fireEvent.click(checkboxes[0]!);
    expect(checkboxes[0]).toHaveAttribute('aria-checked', 'false');
    expect(confirmBtn).toBeDisabled();

    // Select A and C -> submit -> exact match is correct
    fireEvent.click(checkboxes[0]!);
    fireEvent.click(checkboxes[2]!);
    fireEvent.click(confirmBtn);

    await screen.findByText(/Chính xác!/);
    expect(screen.getByText(/Đáp án đúng:/)).toHaveTextContent('A, C');
    expect(screen.getByText('2 và 5 là số nguyên tố.')).toBeInTheDocument();

    // Press Enter to advance to Q2
    fireEvent.keyDown(window, { key: 'Enter' });
    await screen.findByRole('heading', { name: 'Câu 2/2' });
    expect(screen.getByText('Thủ đô Nhật Bản là?')).toBeInTheDocument();
  });

  it('scores incomplete multi-answer selection as wrong and reveals full correct set', async () => {
    await setSetting('shuffleQuestions', false);
    await setSetting('shuffleOptions', false);
    const deckId = await createDeckFromParsed('Đề multi 1 câu', 'docx', undefined, [
      {
        sourceNumber: 1,
        text: 'Số chẵn?',
        options: [
          { label: 'A', text: '2', lockPosition: false },
          { label: 'B', text: '3', lockPosition: false },
          { label: 'C', text: '6', lockPosition: false },
        ],
        correctLabels: ['A', 'C'],
        type: 'multi',
        warnings: [],
        lineRange: [0, 3],
      },
    ]);

    renderPracticeFlow(`/deck/${deckId}`);
    fireEvent.click(await screen.findByRole('button', { name: /Luyện tập/ }));
    await screen.findByRole('heading', { name: 'Câu 1/1' });

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]!); // Only A, missing C
    fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.confirmAnswerButton }));

    await screen.findByText(/Chưa đúng\./);
    expect(screen.getByText(/Đáp án đúng:/)).toHaveTextContent('A, C');
  });

  it('toggles bookmark via button and S key, supports 1-8/A-H/Enter/Esc shortcuts, and ignores typing in inputs', async () => {
    const deckId = await seedMultiDeck();
    render(
      <MemoryRouter initialEntries={[`/deck/${deckId}`]}>
        <input aria-label="outside-input" />
        <Routes>
          <Route path="/deck/:id" element={<DeckDetailPage />} />
          <Route path="/study/:attemptId" element={<StudyPage />} />
          <Route path="/result/:attemptId" element={<ResultPage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Luyện tập/ }));
    await screen.findByRole('heading', { name: 'Câu 1/2' });

    // Arrow keys ignored in practice mode
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByRole('heading', { name: 'Câu 1/2' })).toBeInTheDocument();

    // Shortcuts ignored while focused on an <input>
    const outsideInput = screen.getByLabelText('outside-input');
    fireEvent.keyDown(outsideInput, { key: 's' });
    fireEvent.keyDown(outsideInput, { key: '1' });
    fireEvent.keyDown(outsideInput, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: STRINGS.deckDetail.bookmarkAddAria }),
    ).toHaveAttribute('aria-pressed', 'false');

    // Toggle bookmark with button
    fireEvent.click(screen.getByRole('button', { name: STRINGS.deckDetail.bookmarkAddAria }));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: STRINGS.deckDetail.bookmarkRemoveAria }),
      ).toHaveAttribute('aria-pressed', 'true');
    });

    // Toggle bookmark off with keyboard `S`
    fireEvent.keyDown(window, { key: 's' });
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: STRINGS.deckDetail.bookmarkAddAria }),
      ).toHaveAttribute('aria-pressed', 'false');
    });

    // Multi question via keyboard `1` + `c` + `Enter`
    fireEvent.keyDown(window, { key: '1' });
    fireEvent.keyDown(window, { key: 'c' });
    fireEvent.keyDown(window, { key: 'Enter' });

    await screen.findByText(/Chính xác!/);
    fireEvent.keyDown(window, { key: 'Enter' });
    await screen.findByRole('heading', { name: 'Câu 2/2' });

    // Single question via keyboard `2` (Tokyo = correct)
    fireEvent.keyDown(window, { key: '2' });
    await screen.findByText(/Chính xác!/);

    // Esc opens ConfirmDialog, Esc closes ConfirmDialog
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Enter finishes attempt
    fireEvent.keyDown(window, { key: 'Enter' });
    await screen.findByRole('heading', { name: STRINGS.resultPage.title });
    expect(screen.getByText('2/2')).toBeInTheDocument();
  });
});

describe('StudyPage (T5.7)', () => {
  async function seedFifteenQuestionDeck() {
    await setSetting('shuffleQuestions', false);
    await setSetting('shuffleOptions', true);

    const sample: ParsedQuestion[] = Array.from({ length: 15 }, (_, idx) => {
      const n = idx + 1;
      return {
        sourceNumber: n,
        text: `Câu hỏi số ${n}?`,
        options: [
          { label: 'A', text: `Đúng ${n}`, lockPosition: false },
          { label: 'B', text: `Sai ${n}`, lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [idx * 3, idx * 3 + 2],
      };
    });

    return createDeckFromParsed('Đề 15 câu', 'docx', 'de15.docx', sample);
  }

  it('answers 10 questions, closes/remounts app, offers Tiếp tục (câu 11/15) + Bắt đầu lại, and resumes at Q11', async () => {
    const deckId = await seedFifteenQuestionDeck();
    const firstRender = renderPracticeFlow(`/deck/${deckId}`);

    fireEvent.click(await screen.findByRole('button', { name: /Luyện tập/ }));
    await screen.findByRole('heading', { name: 'Câu 1/15' });

    // Answer questions 1..10 (advancing after each; also closes right on Q11)
    for (let q = 1; q <= 10; q++) {
      await screen.findByText(`Câu hỏi số ${q}?`);
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Đúng ${q}$`) }));
      await screen.findByText(/Chính xác!/);
      fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.nextButton }));
    }

    await screen.findByRole('heading', { name: 'Câu 11/15' });
    expect(screen.getByText('Câu hỏi số 11?')).toBeInTheDocument();

    // Simulate closing tab and clearing in-memory Zustand state completely
    firstRender.unmount();
    useStudySessionStore.getState().resetAll();

    // Reopen DeckDetailPage
    renderPracticeFlow(`/deck/${deckId}`);

    const resumeBtn = await screen.findByRole('button', { name: 'Tiếp tục (câu 11/15)' });
    const restartBtn = screen.getByRole('button', {
      name: STRINGS.deckDetail.practiceRestartButton,
    });
    expect(resumeBtn).toBeEnabled();
    expect(restartBtn).toBeEnabled();

    // Click Resume -> opens directly at Q11
    fireEvent.click(resumeBtn);
    await screen.findByRole('heading', { name: 'Câu 11/15' });
    expect(screen.getByText('Câu hỏi số 11?')).toBeInTheDocument();

    // Return to deck and click Bắt đầu lại -> starts fresh at Q1
    fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.exitButton }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: STRINGS.studyPage.exitConfirmAction }),
    );

    const restartAgainBtn = await screen.findByRole('button', {
      name: STRINGS.deckDetail.practiceRestartButton,
    });
    fireEvent.click(restartAgainBtn);

    await screen.findByRole('heading', { name: 'Câu 1/15' });
    expect(screen.getByText('Câu hỏi số 1?')).toBeInTheDocument();

    const attempts = await db.attempts.where('deckId').equals(deckId).toArray();
    expect(attempts).toHaveLength(2);
    const closedOld = attempts.find((a) => a.finishedAt !== undefined);
    const activeNew = attempts.find((a) => a.finishedAt === undefined);
    expect(closedOld?.correct).toBe(10);
    expect(activeNew?.cursor).toBe(0);
  });

  it('R-5.1: a double click on an option records the answer only once', async () => {
    const deckId = await seedSampleDeck();
    renderPracticeFlow(`/deck/${deckId}`);
    fireEvent.click(await screen.findByRole('button', { name: /Luyện tập/ }));
    await screen.findByRole('heading', { name: 'Câu 1/2' });

    const option = screen.getByRole('button', { name: /Hà Nội/ });
    fireEvent.click(option);
    fireEvent.click(option);
    await screen.findByText(/Chính xác!/);

    const answers = await db.attemptAnswers.toArray();
    expect(answers).toHaveLength(1);
    const reviews = await db.reviewStates.toArray();
    expect(reviews[0]?.timesSeen).toBe(1);
    expect(reviews[0]?.box).toBe(2);
  });

  it('closes review mode attempts cleanly when exiting after answering some questions (T7.2)', async () => {
    const deckId = await seedSampleDeck();
    renderPracticeFlow(`/deck/${deckId}`);

    const srsBtn = await screen.findByRole('button', { name: /Ôn tập ngắt quãng\s*2 câu/ });
    fireEvent.click(srsBtn);

    await screen.findByRole('heading', { name: 'Câu 1/2' });
    fireEvent.click(screen.getByRole('button', { name: /Hà Nội/ }));
    await screen.findByText(/Chính xác!/);

    fireEvent.click(screen.getByRole('button', { name: STRINGS.studyPage.exitButton }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: STRINGS.studyPage.exitConfirmAction }),
    );

    await screen.findByRole('heading', { name: 'Đề mẫu' });

    const attempts = await db.attempts.where('deckId').equals(deckId).toArray();
    expect(attempts).toHaveLength(1);
    expect(attempts[0]?.mode).toBe('srs');
    expect(attempts[0]?.finishedAt).toBeTypeOf('number');
    expect(attempts[0]?.correct).toBe(1);

    // Remaining due count updated from 2 to 1
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Ôn tập ngắt quãng\s*1 câu/ })).toBeEnabled();
    });
  });
});
