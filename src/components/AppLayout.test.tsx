// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { Capacitor } from '@capacitor/core';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from '../db/db';
import { startAttempt } from '../db/repositories/attemptRepo';
import { createDeckFromParsed } from '../db/repositories/deckRepo';
import { getQuestionsByDeck } from '../db/repositories/questionRepo';
import { setLastBackupAt } from '../db/repositories/settingsRepo';
import type { ParsedQuestion } from '../import/types';
import { STRINGS } from '../lib/strings';
import { AppRoutes } from '../router';

const exitAppMock = vi.fn().mockResolvedValue(undefined);
let backListener: ((event: { canGoBack: boolean }) => void) | null = null;

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(async (_eventName: string, cb: (event: { canGoBack: boolean }) => void) => {
      backListener = cb;
      return { remove: vi.fn().mockResolvedValue(undefined) };
    }),
    exitApp: () => exitAppMock(),
  },
}));

const SAMPLE_QUESTIONS: ParsedQuestion[] = [
  {
    sourceNumber: 1,
    text: 'Thủ đô của Việt Nam là gì?',
    options: [
      { label: 'A', text: 'Hà Nội', lockPosition: false },
      { label: 'B', text: 'Huế', lockPosition: false },
    ],
    correctLabels: ['A'],
    type: 'single',
    warnings: [],
    lineRange: [0, 2],
  },
];

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  exitAppMock.mockClear();
  backListener = null;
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

function setupAndroidPlatform() {
  vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
  vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');
}

function triggerBack(canGoBack = true) {
  act(() => {
    backListener?.({ canGoBack });
  });
}

describe('Android back button priority, safe area & backup reminder (T11.3)', () => {
  it('closes open modal before navigating or exiting, navigates back from sub-routes, and confirms exit on home', async () => {
    setupAndroidPlatform();
    await createDeckFromParsed('Đề ôn tập', 'docx', undefined, SAMPLE_QUESTIONS);

    render(
      <MemoryRouter initialEntries={['/', '/settings']} initialIndex={1}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await waitFor(() => expect(backListener).not.toBeNull());
    await screen.findByText(STRINGS.settingsPage.backupTitle);

    // 1. Sub-route (/settings) -> Back navigates to Home (/)
    triggerBack(true);
    await screen.findByRole('heading', { name: STRINGS.pages.library });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 2. Open DueTodayModal on Home -> Back closes modal first, does NOT show exit dialog
    const dueBtn = await screen.findByRole('button', {
      name: new RegExp(STRINGS.libraryPage.dueTodayLabel),
    });
    await waitFor(() => expect(dueBtn).not.toBeDisabled());
    fireEvent.click(dueBtn);
    await screen.findByRole('dialog');

    triggerBack(true);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(exitAppMock).not.toHaveBeenCalled();

    // 3. Home with no modal -> Back opens Exit App confirm dialog
    triggerBack(false);
    await screen.findByText(STRINGS.exitAppConfirm.title);
    expect(exitAppMock).not.toHaveBeenCalled();

    // Back while Exit App dialog is open closes the dialog without exiting
    triggerBack(false);
    await waitFor(() =>
      expect(screen.queryByText(STRINGS.exitAppConfirm.title)).not.toBeInTheDocument(),
    );
    expect(exitAppMock).not.toHaveBeenCalled();

    // Re-open Exit App dialog and confirm exit -> calls App.exitApp()
    triggerBack(false);
    await screen.findByText(STRINGS.exitAppConfirm.title);
    fireEvent.click(screen.getByRole('button', { name: STRINGS.exitAppConfirm.confirmAction }));
    await waitFor(() => expect(exitAppMock).toHaveBeenCalledTimes(1));
  });

  it('asks confirmation before leaving an active exam when pressing Android back button', async () => {
    setupAndroidPlatform();
    const deckId = await createDeckFromParsed('Đề thi mẫu', 'docx', undefined, SAMPLE_QUESTIONS);
    const questions = await getQuestionsByDeck(deckId);
    const attempt = await startAttempt({
      deckId,
      mode: 'exam',
      total: questions.length,
      queue: questions.map((q) => q.id),
      settings: {
        shuffleQuestions: false,
        shuffleOptions: false,
        timeLimitSec: 300,
      },
    });

    render(
      <MemoryRouter initialEntries={[`/study/${attempt.id}`]}>
        <AppRoutes />
      </MemoryRouter>,
    );

    await waitFor(() => expect(backListener).not.toBeNull());
    await screen.findByText('Thủ đô của Việt Nam là gì?');

    // Pressing Back during exam opens the exam exit confirmation dialog
    triggerBack(true);
    await screen.findByText(STRINGS.examPage.exitConfirmTitle);

    // Pressing Back again closes the confirmation dialog and keeps user in the exam
    triggerBack(true);
    await waitFor(() =>
      expect(screen.queryByText(STRINGS.examPage.exitConfirmTitle)).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Thủ đô của Việt Nam là gì?')).toBeInTheDocument();
  });

  it('shows >7-day backup reminder banner only on Android and hides it when dismissed', async () => {
    await createDeckFromParsed('Lịch sử', 'docx', undefined, SAMPLE_QUESTIONS);
    const eightDaysAgo = Date.now() - 8 * 24 * 60 * 60 * 1000;
    await setLastBackupAt(eightDaysAgo);

    // Web: reminder must NOT appear
    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    await screen.findByText('Lịch sử');
    expect(screen.queryByText(STRINGS.backupReminder.title)).not.toBeInTheDocument();
    unmount();

    // Android: reminder appears when > 7 days since lastBackupAt
    setupAndroidPlatform();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    await screen.findByText(STRINGS.backupReminder.title);
    expect(screen.getByRole('link', { name: STRINGS.backupReminder.action })).toHaveAttribute(
      'href',
      '/settings',
    );

    fireEvent.click(screen.getByRole('button', { name: STRINGS.backupReminder.dismiss }));
    expect(screen.queryByText(STRINGS.backupReminder.title)).not.toBeInTheDocument();
  });
});
