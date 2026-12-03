// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../db/db';
import { createDeckFromParsed } from '../../db/repositories/deckRepo';
import { getQuestionsByDeck, toggleQuestionBookmark } from '../../db/repositories/questionRepo';
import type { ParsedQuestion } from '../../import/types';
import { newId } from '../../lib/id';
import * as saveFileModule from '../../lib/platform';
import { STRINGS } from '../../lib/strings';
import { startOfLocalDay } from '../../study/srs';
import { DeckDetailPage } from './DeckDetailPage';

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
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

function renderDeckDetail(deckId: string) {
  return render(
    <MemoryRouter initialEntries={[`/deck/${deckId}`]}>
      <Routes>
        <Route path="/" element={<div>Home</div>} />
        <Route path="/deck/:id" element={<DeckDetailPage />} />
        <Route path="/study/:attemptId" element={<div>StudyScreen</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DeckDetailPage', () => {
  it('displays deck info, disabled study modes, accent-insensitive search, filters and bookmark toggle', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Thủ đô của Việt Nam là?',
        options: [
          { label: 'A', text: 'Hà Nội', lockPosition: false },
          { label: 'B', text: 'Huế', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [0, 3],
      },
      {
        sourceNumber: 2,
        text: 'Câu chưa có đáp án đúng',
        options: [
          { label: 'A', text: 'Một', lockPosition: false },
          { label: 'B', text: 'Hai', lockPosition: false },
        ],
        correctLabels: [],
        type: 'single',
        warnings: ['NO_CORRECT_ANSWER'],
        lineRange: [4, 7],
      },
    ];

    const deckId = await createDeckFromParsed('Địa lý', 'docx', 'dia-ly.docx', sample);
    renderDeckDetail(deckId);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Địa lý' })).toBeInTheDocument();
    });

    // Practice, Exam & SRS (1 unseen valid question) are active while empty review modes stay disabled
    const practiceBtn = screen.getByRole('button', { name: /Luyện tập/ });
    expect(practiceBtn).toBeEnabled();
    expect(screen.getByText(/Bỏ qua 1 câu cần kiểm tra/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thi thử/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Ôn câu sai/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Câu đánh dấu/ })).toBeDisabled();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Ôn tập ngắt quãng/ })).toBeEnabled();
    });

    // Accent-insensitive search ("thu do" matches "Thủ đô")
    const searchInput = screen.getByLabelText(STRINGS.deckDetail.searchAriaLabel);
    fireEvent.change(searchInput, { target: { value: 'thu do' } });
    expect(screen.getByText('Thủ đô của Việt Nam là?')).toBeInTheDocument();
    expect(screen.queryByText('Câu chưa có đáp án đúng')).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: '' } });

    // Bookmark question 1
    const bookmarkButtons = screen.getAllByRole('button', {
      name: STRINGS.deckDetail.bookmarkAddAria,
    });
    fireEvent.click(bookmarkButtons[0]!);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Đánh dấu (1)' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Câu đánh dấu/ })).toBeEnabled();
    });

    // Filter bookmarked
    fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu (1)' }));
    expect(screen.getByText('Thủ đô của Việt Nam là?')).toBeInTheDocument();
    expect(screen.queryByText('Câu chưa có đáp án đúng')).not.toBeInTheDocument();

    // Filter needsReview
    fireEvent.click(screen.getByRole('button', { name: 'Cần kiểm tra (1)' }));
    expect(screen.getByText('Câu chưa có đáp án đúng')).toBeInTheDocument();
    expect(screen.queryByText('Thủ đô của Việt Nam là?')).not.toBeInTheDocument();
  });

  it('paginates lists with > 200 questions into 50 items per page', async () => {
    const many: ParsedQuestion[] = [];
    for (let i = 1; i <= 210; i++) {
      many.push({
        sourceNumber: i,
        text: `Nội dung câu ${i}`,
        options: [
          { label: 'A', text: 'Đúng', lockPosition: false },
          { label: 'B', text: 'Sai', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [0, 2],
      });
    }

    const deckId = await createDeckFromParsed('Đề lớn', 'docx', undefined, many);
    renderDeckDetail(deckId);

    await waitFor(() => {
      expect(screen.getByText('Nội dung câu 1')).toBeInTheDocument();
    });
    expect(screen.queryByText('Nội dung câu 51')).not.toBeInTheDocument();
    expect(screen.getByText('Trang 1 / 5')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: STRINGS.deckDetail.nextPage }));
    expect(screen.getByText('Nội dung câu 51')).toBeInTheDocument();
    expect(screen.getByText('Trang 2 / 5')).toBeInTheDocument();
  });

  it('renames deck, adds a manual question, deletes a question, and deletes the deck', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Câu gốc?',
        options: [
          { label: 'A', text: 'Một', lockPosition: false },
          { label: 'B', text: 'Hai', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [0, 3],
      },
    ];

    const deckId = await createDeckFromParsed('Tên ban đầu', 'docx', undefined, sample);
    renderDeckDetail(deckId);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Tên ban đầu' })).toBeInTheDocument();
    });

    // Rename deck
    fireEvent.click(screen.getByRole('button', { name: STRINGS.deckDetail.renameButton }));
    fireEvent.change(screen.getByLabelText(STRINGS.deckDetail.renameLabel), {
      target: { value: 'Tên sau đổi' },
    });
    fireEvent.click(screen.getByRole('button', { name: STRINGS.deckDetail.renameSaveButton }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Tên sau đổi' })).toBeInTheDocument();
    });

    // Add manual question
    fireEvent.click(screen.getByRole('button', { name: STRINGS.deckDetail.addQuestionButton }));
    fireEvent.change(screen.getByLabelText(STRINGS.importPreview.questionTextLabel), {
      target: { value: 'Câu thêm mới?' },
    });
    const optionInputs = screen.getAllByPlaceholderText(STRINGS.importPreview.optionPlaceholder);
    fireEvent.change(optionInputs[0]!, { target: { value: 'Đáp án 1' } });
    fireEvent.change(optionInputs[1]!, { target: { value: 'Đáp án 2' } });
    fireEvent.click(screen.getByLabelText(`${STRINGS.importPreview.optionCorrectAria} A`));
    fireEvent.click(screen.getByRole('button', { name: STRINGS.questionEdit.saveButton }));

    await waitFor(() => {
      expect(screen.getByText('Câu thêm mới?')).toBeInTheDocument();
    });

    // Delete first question
    const delButtons = screen.getAllByRole('button', {
      name: STRINGS.deckDetail.deleteQuestionButton,
    });
    fireEvent.click(delButtons[0]!);
    const qDialog = screen.getByRole('dialog');
    fireEvent.click(
      within(qDialog).getByRole('button', { name: STRINGS.deckDetail.deleteQuestionConfirmAction }),
    );

    await waitFor(() => {
      expect(screen.queryByText('Câu gốc?')).not.toBeInTheDocument();
    });

    // Delete entire deck
    fireEvent.click(screen.getByRole('button', { name: STRINGS.deckDetail.deleteDeckButton }));
    const deckDialog = screen.getByRole('dialog');
    fireEvent.click(
      within(deckDialog).getByRole('button', { name: STRINGS.deckDetail.deleteDeckConfirmAction }),
    );

    await waitFor(() => {
      expect(screen.getByText('Home')).toBeInTheDocument();
    });
  });

  it('R-4.1: numbers questions 1..n with no gap after a deletion', async () => {
    const make = (n: number): ParsedQuestion => ({
      sourceNumber: n,
      text: `Câu số ${n}?`,
      options: [
        { label: 'A', text: 'Đúng', lockPosition: false },
        { label: 'B', text: 'Sai', lockPosition: false },
      ],
      correctLabels: ['A'],
      type: 'single',
      warnings: [],
      lineRange: [n, n],
    });
    const deckId = await createDeckFromParsed('Đề', 'docx', 'de.docx', [make(1), make(2), make(3)]);
    renderDeckDetail(deckId);
    await screen.findByText('Câu số 2?');

    fireEvent.click(
      screen.getAllByRole('button', { name: STRINGS.deckDetail.deleteQuestionButton })[1]!,
    );
    const dialog = screen.getByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: STRINGS.deckDetail.deleteQuestionConfirmAction }),
    );
    await waitFor(() => expect(screen.queryByText('Câu số 2?')).not.toBeInTheDocument());

    const prefix = STRINGS.importPreview.questionPrefix;
    expect(screen.getByText(`${prefix} 1`)).toBeInTheDocument();
    expect(screen.getByText(`${prefix} 2`)).toBeInTheDocument();
    expect(screen.queryByText(`${prefix} 3`)).not.toBeInTheDocument();
  });

  it('R-4.2: refuses to add a question with empty text', async () => {
    const deckId = await createDeckFromParsed('Đề', 'docx', 'de.docx', []);
    renderDeckDetail(deckId);
    fireEvent.click(
      await screen.findByRole('button', { name: STRINGS.deckDetail.addQuestionButton }),
    );
    const optionInputs = screen.getAllByPlaceholderText(STRINGS.importPreview.optionPlaceholder);
    fireEvent.change(optionInputs[0]!, { target: { value: 'x' } });
    fireEvent.change(optionInputs[1]!, { target: { value: 'y' } });
    fireEvent.click(screen.getByRole('button', { name: STRINGS.questionEdit.saveButton }));
    expect(await screen.findByText(STRINGS.questionForm.emptyTextError)).toBeInTheDocument();
    expect(await db.questions.where('deckId').equals(deckId).count()).toBe(0);
  });

  it('starts a practice attempt and navigates to study page when clicking Luyện tập', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Câu hợp lệ?',
        options: [
          { label: 'A', text: 'Đúng', lockPosition: false },
          { label: 'B', text: 'Sai', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [0, 3],
      },
    ];
    const deckId = await createDeckFromParsed('Đề luyện', 'docx', 'luyen.docx', sample);
    renderDeckDetail(deckId);

    const practiceBtn = await screen.findByRole('button', { name: /Luyện tập/ });
    expect(practiceBtn).toBeEnabled();
    fireEvent.click(practiceBtn);

    await waitFor(() => {
      expect(screen.getByText('StudyScreen')).toBeInTheDocument();
    });
    expect(await db.attempts.where('deckId').equals(deckId).count()).toBe(1);
  });

  it('disables practice button when deck has only needsReview questions', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Câu lỗi?',
        options: [
          { label: 'A', text: 'Đúng', lockPosition: false },
          { label: 'B', text: 'Sai', lockPosition: false },
        ],
        correctLabels: [],
        type: 'single',
        warnings: ['NO_CORRECT_ANSWER'],
        lineRange: [0, 3],
      },
    ];
    const deckId = await createDeckFromParsed('Đề lỗi', 'docx', 'loi.docx', sample);
    renderDeckDetail(deckId);

    const practiceBtn = await screen.findByRole('button', { name: /Luyện tập/ });
    expect(practiceBtn).toBeDisabled();
    expect(screen.getByRole('button', { name: /Thi thử/ })).toBeDisabled();
    expect(screen.getByText(STRINGS.deckDetail.practiceNoValidQuestions)).toBeInTheDocument();
  });

  it('opens exam setup dialog from deck page and creates exam attempt with random N-question queue', async () => {
    const sample: ParsedQuestion[] = Array.from({ length: 5 }, (_, idx) => {
      const n = idx + 1;
      return {
        sourceNumber: n,
        text: `Câu thi ${n}?`,
        options: [
          { label: 'A', text: 'Đúng', lockPosition: false },
          { label: 'B', text: 'Sai', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [idx * 3, idx * 3 + 2],
      };
    });
    const deckId = await createDeckFromParsed('Đề thi thử', 'docx', 'thi.docx', sample);
    renderDeckDetail(deckId);

    const examBtn = await screen.findByRole('button', { name: /Thi thử/ });
    expect(examBtn).toBeEnabled();
    fireEvent.click(examBtn);

    const dialog = await screen.findByRole('dialog');
    const countInput = within(dialog).getByLabelText(STRINGS.examSetup.countLabel);
    const timeInput = within(dialog).getByLabelText(STRINGS.examSetup.timeLabel);
    fireEvent.change(countInput, { target: { value: '3' } });
    fireEvent.change(timeInput, { target: { value: '20' } });

    fireEvent.click(within(dialog).getByRole('button', { name: STRINGS.examSetup.startButton }));

    await waitFor(() => {
      expect(screen.getByText('StudyScreen')).toBeInTheDocument();
    });

    const attempts = await db.attempts.where('deckId').equals(deckId).toArray();
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({
      mode: 'exam',
      total: 3,
      cursor: 0,
      settings: {
        shuffleQuestions: true,
        shuffleOptions: true,
        count: 3,
        timeLimitSec: 1200,
      },
    });
    expect(attempts[0]?.queue).toHaveLength(3);
    expect(typeof attempts[0]?.seed).toBe('number');
  });

  it('shows counts on wrong/srs/bookmark buttons, disables when 0, and launches each mode (T7.2)', async () => {
    const sample: ParsedQuestion[] = [1, 2, 3].map((n) => ({
      sourceNumber: n,
      text: `Câu ${n}?`,
      options: [
        { label: 'A', text: 'Đúng', lockPosition: false },
        { label: 'B', text: 'Sai', lockPosition: false },
      ],
      correctLabels: ['A'],
      type: 'single',
      warnings: [],
      lineRange: [n * 3, n * 3 + 2],
    }));
    const deckId = await createDeckFromParsed('Đề ôn tập', 'docx', undefined, sample);
    const questions = await getQuestionsByDeck(deckId);
    const q1 = questions[0]!;
    const q2 = questions[1]!;
    const q3 = questions[2]!;

    const now = Date.now();
    // q1: answered wrong yesterday (due + in wrong pool)
    // q2: answered right yesterday, due tomorrow (not due, not wrong)
    // q3: unseen (due as new card) + bookmarked
    await db.reviewStates.bulkPut([
      {
        questionId: q1.id,
        deckId,
        box: 1,
        dueAt: startOfLocalDay(now, -1),
        firstReviewedAt: startOfLocalDay(now, -1),
        lastReviewedAt: startOfLocalDay(now, -1),
        timesSeen: 1,
        timesCorrect: 0,
        timesWrong: 1,
        lastResult: 'wrong',
        correctStreak: 0,
      },
      {
        questionId: q2.id,
        deckId,
        box: 2,
        dueAt: startOfLocalDay(now, 1),
        firstReviewedAt: startOfLocalDay(now, -1),
        lastReviewedAt: now - 3_600_000,
        timesSeen: 1,
        timesCorrect: 1,
        timesWrong: 0,
        lastResult: 'correct',
        correctStreak: 1,
      },
    ]);
    await toggleQuestionBookmark(q3.id);

    // Launch Ôn câu sai (1 câu)
    renderDeckDetail(deckId);
    const wrongBtn = await screen.findByRole('button', { name: /Ôn câu sai\s*1 câu/ });
    const srsBtn = screen.getByRole('button', { name: /Ôn tập ngắt quãng\s*2 câu/ });
    const bookmarkBtn = screen.getByRole('button', { name: /Câu đánh dấu\s*1 câu/ });
    expect(wrongBtn).toBeEnabled();
    expect(srsBtn).toBeEnabled();
    expect(bookmarkBtn).toBeEnabled();

    fireEvent.click(wrongBtn);
    await waitFor(() => expect(screen.getByText('StudyScreen')).toBeInTheDocument());

    // Launch Ôn tập ngắt quãng (2 câu: q1 due + q3 unseen)
    cleanup();
    renderDeckDetail(deckId);
    fireEvent.click(await screen.findByRole('button', { name: /Ôn tập ngắt quãng\s*2 câu/ }));
    await waitFor(() => expect(screen.getByText('StudyScreen')).toBeInTheDocument());

    // Launch Câu đánh dấu (1 câu: q3)
    cleanup();
    renderDeckDetail(deckId);
    fireEvent.click(await screen.findByRole('button', { name: /Câu đánh dấu\s*1 câu/ }));
    await waitFor(() => expect(screen.getByText('StudyScreen')).toBeInTheDocument());

    const attempts = await db.attempts.where('deckId').equals(deckId).toArray();
    expect(attempts.map((a) => a.mode).sort()).toEqual(['bookmark', 'srs', 'wrong']);
    const wrongAttempt = attempts.find((a) => a.mode === 'wrong');
    const srsAttempt = attempts.find((a) => a.mode === 'srs');
    const bookmarkAttempt = attempts.find((a) => a.mode === 'bookmark');
    expect(wrongAttempt?.queue).toEqual([q1.id]);
    expect(new Set(srsAttempt?.queue)).toEqual(new Set([q1.id, q3.id]));
    expect(bookmarkAttempt?.queue).toEqual([q3.id]);
  });

  it('displays deck stats: mastery, accuracy, box distribution, finished exam history, and top wrong (T8.2)', async () => {
    const sample: ParsedQuestion[] = [1, 2, 3, 4].map((n) => ({
      sourceNumber: n,
      text: `Nội dung thống kê ${n}?`,
      options: [
        { label: 'A', text: 'Đúng', lockPosition: false },
        { label: 'B', text: 'Sai', lockPosition: false },
      ],
      correctLabels: ['A'],
      type: 'single',
      warnings: [],
      lineRange: [n * 3, n * 3 + 2],
    }));

    const deckId = await createDeckFromParsed('Đề thống kê', 'docx', undefined, sample);
    const questions = await getQuestionsByDeck(deckId);
    const q1 = questions[0]!;
    const q2 = questions[1]!;
    const q3 = questions[2]!;
    const now = Date.now();

    // q1: box 4 (mastered), q2: box 5 (mastered), q3: box 1 with 3 wrongs, q4: unseen
    await db.reviewStates.bulkPut([
      {
        questionId: q1.id,
        deckId,
        box: 4,
        dueAt: startOfLocalDay(now, 7),
        timesSeen: 4,
        timesCorrect: 4,
        timesWrong: 0,
      },
      {
        questionId: q2.id,
        deckId,
        box: 5,
        dueAt: startOfLocalDay(now, 16),
        timesSeen: 5,
        timesCorrect: 5,
        timesWrong: 0,
      },
      {
        questionId: q3.id,
        deckId,
        box: 1,
        dueAt: startOfLocalDay(now, 0),
        timesSeen: 4,
        timesCorrect: 1,
        timesWrong: 3,
      },
    ]);

    const finishedExamId = newId();
    await db.attempts.bulkAdd([
      {
        id: finishedExamId,
        deckId,
        mode: 'exam',
        startedAt: now - 60_000,
        finishedAt: now - 30_000,
        durationSec: 30,
        total: 4,
        correct: 3,
        settings: { shuffleQuestions: true, shuffleOptions: true },
      },
      {
        id: newId(),
        deckId,
        mode: 'exam',
        startedAt: now - 10_000,
        total: 4,
        correct: 0, // unfinished -> must be excluded from exam history
        settings: { shuffleQuestions: true, shuffleOptions: true },
      },
    ]);

    await db.attemptAnswers.bulkAdd([
      {
        id: newId(),
        attemptId: finishedExamId,
        questionId: q1.id,
        deckId,
        selectedOptionIds: q1.correctOptionIds,
        isCorrect: true,
        answeredAt: now - 40_000,
        timeMs: 1000,
      },
      {
        id: newId(),
        attemptId: finishedExamId,
        questionId: q3.id,
        deckId,
        selectedOptionIds: [q3.options[1]!.id],
        isCorrect: false,
        answeredAt: now - 35_000,
        timeMs: 1000,
      },
      {
        // Deleted question answer still contributes safely to historical accuracy
        id: newId(),
        attemptId: finishedExamId,
        questionId: 'deleted-question-id',
        deckId,
        selectedOptionIds: ['x'],
        isCorrect: true,
        answeredAt: now - 32_000,
        timeMs: 1000,
      },
    ]);

    renderDeckDetail(deckId);

    await screen.findByText(STRINGS.statsPage.deckStatsTitle);
    // 2/4 mastered = 50%; 2/3 correct = 67%
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('67%')).toBeInTheDocument();
    expect(screen.getByText(/Chưa học: 1 câu/)).toBeInTheDocument();
    expect(screen.getByText(/7\.5\/10 điểm/)).toBeInTheDocument();
    expect(screen.getAllByText(/7\.5\/10/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: STRINGS.statsPage.viewResultLink })).toHaveAttribute(
      'href',
      `/result/${finishedExamId}`,
    );
    expect(screen.getByText(/Sai 3\/4 lần/)).toBeInTheDocument();
  });

  it('exports a single deck to JSON when clicking Xuất bộ đề (T9.3)', async () => {
    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Câu xuất đề?',
        options: [
          { label: 'A', text: 'Đúng', lockPosition: false },
          { label: 'B', text: 'Sai', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [0, 3],
      },
    ];
    const deckId = await createDeckFromParsed('Đề chia sẻ', 'docx', undefined, sample);
    let exportedName = '';
    let exportedContent = '';
    vi.spyOn(saveFileModule, 'saveFile').mockImplementation(async (name, content) => {
      exportedName = name;
      exportedContent = typeof content === 'string' ? content : '';
      return 'saved' as const;
    });

    renderDeckDetail(deckId);
    const exportBtn = await screen.findByRole('button', {
      name: STRINGS.deckDetail.exportDeckButton,
    });
    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(exportedName).toMatch(/^tracnghiem-deck-de-chia-se-\d{8}\.json$/);
    });
    const parsed = JSON.parse(exportedContent) as {
      decks: { id: string; name: string }[];
      questions: { text: string }[];
    };
    expect(parsed.decks[0]?.id).toBe(deckId);
    expect(parsed.decks[0]?.name).toBe('Đề chia sẻ');
    expect(parsed.questions[0]?.text).toBe('Câu xuất đề?');
  });
});
