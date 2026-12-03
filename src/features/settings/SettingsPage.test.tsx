// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../db/db';
import { createDeckFromParsed } from '../../db/repositories/deckRepo';
import { getQuestionsByDeck } from '../../db/repositories/questionRepo';
import { getAllSettings, getLastBackupAt, setSetting } from '../../db/repositories/settingsRepo';
import type { ParsedQuestion } from '../../import/types';
import * as saveFileModule from '../../lib/platform';
import { STRINGS } from '../../lib/strings';
import { APP_VERSION } from '../../lib/theme';
import { SettingsPage } from './SettingsPage';

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.classList.remove('dark');
  document.documentElement.style.removeProperty('--font-scale');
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

describe('SettingsPage (T9.1)', () => {
  it('applies theme immediately, updates --font-scale CSS variable, and persists defaults', async () => {
    render(<SettingsPage />);

    const darkBtn = await screen.findByRole('button', { name: STRINGS.settingsPage.themeDark });
    fireEvent.click(darkBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const lightBtn = screen.getByRole('button', { name: STRINGS.settingsPage.themeLight });
    fireEvent.click(lightBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.click(darkBtn);
    await waitFor(async () => {
      expect((await getAllSettings()).theme).toBe('dark');
    });

    const slider = screen.getByLabelText(/Cỡ chữ/);
    fireEvent.change(slider, { target: { value: '1.25' } });
    expect(document.documentElement.style.getPropertyValue('--font-scale')).toBe('1.25');

    const shuffleQuestions = screen.getByLabelText(STRINGS.settingsPage.shuffleQuestionsLabel);
    fireEvent.click(shuffleQuestions);

    const examCountInput = screen.getByLabelText(STRINGS.settingsPage.examDefaultCountLabel);
    fireEvent.change(examCountInput, { target: { value: '0' } });
    expect(screen.getByText(STRINGS.settingsPage.invalidPositiveIntError)).toBeInTheDocument();
    fireEvent.change(examCountInput, { target: { value: '30' } });

    const examTimeInput = screen.getByLabelText(STRINGS.settingsPage.examDefaultTimeLabel);
    fireEvent.change(examTimeInput, { target: { value: '15' } });

    const srsNewInput = screen.getByLabelText(STRINGS.settingsPage.srsNewPerDayLabel);
    fireEvent.change(srsNewInput, { target: { value: '12' } });

    await waitFor(async () => {
      const saved = await getAllSettings();
      expect(saved).toMatchObject({
        theme: 'dark',
        fontScale: 1.25,
        shuffleQuestions: false,
        'exam.defaultCount': 30,
        'exam.defaultTimeMin': 15,
        'srs.newPerDay': 12,
      });
    });
  });

  it('displays all 6 supported document format examples and app version from package.json', async () => {
    render(<SettingsPage />);

    await screen.findByRole('heading', { name: STRINGS.settingsPage.formatHelpTitle });
    for (const item of STRINGS.settingsPage.formatExamples) {
      expect(screen.getByText(item.title)).toBeInTheDocument();
    }
    expect(screen.getByText(`v${APP_VERSION}`)).toBeInTheDocument();
  });
});

describe('SettingsPage backup & clear all (T9.3)', () => {
  it('supports export -> clear all (typing XOA) -> import replace round-trip and displays persistence status', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      storage: {
        persisted: vi.fn().mockResolvedValue(true),
        persist: vi.fn().mockResolvedValue(true),
      },
    });

    const sample: ParsedQuestion[] = [
      {
        sourceNumber: 1,
        text: 'Thủ đô Việt Nam?',
        options: [
          { label: 'A', text: 'Hà Nội', lockPosition: false },
          { label: 'B', text: 'Huế', lockPosition: false },
        ],
        correctLabels: ['A'],
        type: 'single',
        warnings: [],
        lineRange: [0, 3],
      },
    ];
    const deckId = await createDeckFromParsed('Địa lý', 'docx', undefined, sample);
    await setSetting('exam.defaultCount', 25);

    let savedFileName = '';
    let savedJson = '';
    vi.spyOn(saveFileModule, 'saveFile').mockImplementation(async (name, content) => {
      savedFileName = name;
      savedJson = typeof content === 'string' ? content : '';
      return 'saved' as const;
    });

    render(<SettingsPage />);

    await screen.findByText(STRINGS.settingsPage.persistenceGranted);

    // 1. Export all
    fireEvent.click(screen.getByRole('button', { name: STRINGS.settingsPage.exportAllButton }));
    await screen.findByText(STRINGS.settingsPage.exportSuccess);
    expect(savedFileName).toMatch(/^tracnghiem-backup-\d{8}-\d{4}\.json$/);
    expect(savedJson).toContain('Địa lý');
    await waitFor(() => {
      expect(screen.queryByText(STRINGS.settingsPage.neverBackedUp)).not.toBeInTheDocument();
    });

    // 2. Clear all data (requires typing XOA)
    fireEvent.click(screen.getByRole('button', { name: STRINGS.settingsPage.clearAllButton }));
    const clearDialog = screen.getByRole('dialog');
    const confirmDeleteBtn = within(clearDialog).getByRole('button', {
      name: STRINGS.settingsPage.clearAllConfirmAction,
    });
    expect(confirmDeleteBtn).toBeDisabled();

    const typeInput = within(clearDialog).getByLabelText(STRINGS.settingsPage.clearAllTypeLabel);
    fireEvent.change(typeInput, { target: { value: 'sai' } });
    expect(confirmDeleteBtn).toBeDisabled();

    fireEvent.change(typeInput, { target: { value: 'XOA' } });
    expect(confirmDeleteBtn).toBeEnabled();
    fireEvent.click(confirmDeleteBtn);

    await screen.findByText(STRINGS.settingsPage.clearAllSuccess);
    expect(await db.decks.count()).toBe(0);
    expect(await db.questions.count()).toBe(0);
    // R-9.1: the numeric input must show the reset default, not the stale 25
    await waitFor(() => {
      expect(screen.getByLabelText(STRINGS.settingsPage.examDefaultCountLabel)).toHaveValue(40);
    });

    // User edits a setting before restoring (R-9.1 reproduction)
    fireEvent.change(screen.getByLabelText(STRINGS.settingsPage.examDefaultCountLabel), {
      target: { value: '30' },
    });
    await waitFor(async () => {
      expect((await getAllSettings())['exam.defaultCount']).toBe(30);
    });

    // 3. Import backup file using 2-step Replace confirmation
    const fileInput = screen.getByLabelText(STRINGS.settingsPage.importInputLabel);
    const backupFile = new File([savedJson], savedFileName, { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [backupFile] } });

    const importDialog = await screen.findByRole('dialog');
    expect(within(importDialog).getByText(/1 bộ đề, 1 câu hỏi/)).toBeInTheDocument();
    fireEvent.click(
      within(importDialog).getByLabelText(new RegExp(STRINGS.settingsPage.importModeReplaceTitle)),
    );
    fireEvent.click(
      within(importDialog).getByRole('button', { name: STRINGS.settingsPage.importConfirmButton }),
    );

    // Step 2 confirmation
    expect(
      within(importDialog).getByText(STRINGS.settingsPage.importReplaceStep2Warning),
    ).toBeInTheDocument();
    fireEvent.click(
      within(importDialog).getByRole('button', {
        name: STRINGS.settingsPage.importReplaceStep2Action,
      }),
    );

    await screen.findByText(/Đã nhập thành công 1 bộ đề, 1 câu hỏi/);
    expect((await db.decks.get(deckId))?.name).toBe('Địa lý');
    expect(await getQuestionsByDeck(deckId)).toHaveLength(1);
    expect((await getAllSettings())['exam.defaultCount']).toBe(25);
    // R-9.1: after restore the form shows the restored value
    await waitFor(() => {
      expect(screen.getByLabelText(STRINGS.settingsPage.examDefaultCountLabel)).toHaveValue(25);
    });
  });

  it('R-11.3: closing the Android share sheet is neither an error nor a backup', async () => {
    vi.spyOn(saveFileModule, 'saveFile').mockResolvedValue('cancelled');
    render(<SettingsPage />);
    await screen.findByText(STRINGS.settingsPage.persistenceGranted);

    const exportBtn = screen.getByRole('button', { name: STRINGS.settingsPage.exportAllButton });
    fireEvent.click(exportBtn);
    await waitFor(() => expect(exportBtn).toBeEnabled());
    expect(saveFileModule.saveFile).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(STRINGS.settingsPage.exportFailed)).not.toBeInTheDocument();
    expect(screen.queryByText(STRINGS.settingsPage.exportSuccess)).not.toBeInTheDocument();
    expect(await getLastBackupAt()).toBeUndefined();
  });

  it('shows Vietnamese error for invalid or newer-version backup file without modifying data', async () => {
    render(<SettingsPage />);
    const fileInput = await screen.findByLabelText(STRINGS.settingsPage.importInputLabel);

    const newerBackup = new File(
      [
        JSON.stringify({
          app: 'AppTracNghiem',
          schemaVersion: 99,
          exportedAt: 1000,
          decks: [],
          questions: [],
        }),
      ],
      'future.json',
      { type: 'application/json' },
    );
    fireEvent.change(fileInput, { target: { files: [newerBackup] } });

    await screen.findByText(STRINGS.settingsPage.importErrors.UNSUPPORTED_VERSION);
  });
});
