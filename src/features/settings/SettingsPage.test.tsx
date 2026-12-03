// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../../db/db';
import { getAllSettings } from '../../db/repositories/settingsRepo';
import { STRINGS } from '../../lib/strings';
import { APP_VERSION } from '../../lib/theme';
import { SettingsPage } from './SettingsPage';

afterEach(async () => {
  cleanup();
  document.documentElement.classList.remove('dark');
  document.documentElement.style.removeProperty('--font-scale');
  await db.settings.clear();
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
