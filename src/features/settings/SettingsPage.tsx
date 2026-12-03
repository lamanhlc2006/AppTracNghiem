import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import {
  DEFAULT_SETTINGS,
  getAllSettings,
  setSetting,
  type AppSettings,
} from '../../db/repositories/settingsRepo';
import { STRINGS } from '../../lib/strings';
import {
  APP_VERSION,
  applyFontScale,
  applyTheme,
  clampFontScale,
  MAX_FONT_SCALE,
  MIN_FONT_SCALE,
} from '../../lib/theme';
import { BackupSection } from './BackupSection';
import { FormatHelpSection } from './FormatHelpSection';

const THEME_OPTIONS: { value: AppSettings['theme']; label: string }[] = [
  { value: 'light', label: STRINGS.settingsPage.themeLight },
  { value: 'dark', label: STRINGS.settingsPage.themeDark },
  { value: 'system', label: STRINGS.settingsPage.themeSystem },
];

const FONT_PRESETS = [0.9, 1, 1.2, 1.4] as const;

interface SettingsFieldsProps {
  settings: AppSettings;
  /** Values used to seed the numeric text inputs (fresh from DB after a restore/clear). */
  initialSettings: AppSettings;
}

function SettingsFields({ settings, initialSettings }: SettingsFieldsProps) {
  const [examCountInput, setExamCountInput] = useState(
    String(initialSettings['exam.defaultCount']),
  );
  const [examTimeInput, setExamTimeInput] = useState(
    String(initialSettings['exam.defaultTimeMin']),
  );
  const [srsNewInput, setSrsNewInput] = useState(String(initialSettings['srs.newPerDay']));
  const [examCountError, setExamCountError] = useState<string | null>(null);
  const [examTimeError, setExamTimeError] = useState<string | null>(null);
  const [srsNewError, setSrsNewError] = useState<string | null>(null);

  const handleThemeChange = (theme: AppSettings['theme']) => {
    applyTheme(theme);
    void setSetting('theme', theme);
  };

  const handleFontScaleChange = (rawValue: number) => {
    const scaled = clampFontScale(rawValue);
    applyFontScale(scaled);
    void setSetting('fontScale', scaled);
  };

  const handleNumericUpdate = (
    raw: string,
    key: 'exam.defaultCount' | 'exam.defaultTimeMin' | 'srs.newPerDay',
    min: number,
    setRaw: (v: string) => void,
    setErr: (e: string | null) => void,
  ) => {
    setRaw(raw);
    const trimmed = raw.trim();
    const parsed = Number(trimmed);
    if (trimmed === '' || !Number.isInteger(parsed) || parsed < min) {
      setErr(
        min >= 1
          ? STRINGS.settingsPage.invalidPositiveIntError
          : STRINGS.settingsPage.invalidNonNegativeIntError,
      );
      return;
    }
    setErr(null);
    void setSetting(key, parsed);
  };

  const fontPercent = Math.round(clampFontScale(settings.fontScale) * 100);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {STRINGS.settingsPage.appearanceTitle}
        </h3>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {STRINGS.settingsPage.themeLabel}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map((opt) => {
              const active = settings.theme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleThemeChange(opt.value)}
                  className={`flex min-h-11 items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="settings-font-scale"
              className="text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              {STRINGS.settingsPage.fontScaleLabel}: <strong>{fontPercent}%</strong>
            </label>
            <button
              type="button"
              onClick={() => handleFontScaleChange(DEFAULT_SETTINGS.fontScale)}
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
            >
              {STRINGS.settingsPage.fontScaleReset}
            </button>
          </div>
          <input
            id="settings-font-scale"
            type="range"
            min={MIN_FONT_SCALE}
            max={MAX_FONT_SCALE}
            step={0.05}
            value={clampFontScale(settings.fontScale)}
            onChange={(e) => handleFontScaleChange(Number(e.target.value))}
            className="h-2 w-full cursor-pointer accent-blue-600"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            {FONT_PRESETS.map((preset) => {
              const active = Math.abs(clampFontScale(settings.fontScale) - preset) < 0.01;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleFontScaleChange(preset)}
                  className={`inline-flex min-h-11 items-center rounded-lg border px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {Math.round(preset * 100)}%
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {STRINGS.settingsPage.studyDefaultsTitle}
        </h3>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={settings.shuffleQuestions}
            onChange={(e) => void setSetting('shuffleQuestions', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>{STRINGS.settingsPage.shuffleQuestionsLabel}</span>
        </label>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={settings.shuffleOptions}
            onChange={(e) => void setSetting('shuffleOptions', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>{STRINGS.settingsPage.shuffleOptionsLabel}</span>
        </label>

        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={settings.keepSourceFile}
            onChange={(e) => void setSetting('keepSourceFile', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>{STRINGS.settingsPage.keepSourceFileLabel}</span>
        </label>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-3 sm:grid-cols-2 dark:border-slate-800">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="settings-exam-count" className="text-sm font-medium">
              {STRINGS.settingsPage.examDefaultCountLabel}
            </label>
            <input
              id="settings-exam-count"
              type="number"
              min={1}
              step={1}
              value={examCountInput}
              onChange={(e) =>
                handleNumericUpdate(
                  e.target.value,
                  'exam.defaultCount',
                  1,
                  setExamCountInput,
                  setExamCountError,
                )
              }
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            {examCountError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {examCountError}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="settings-exam-time" className="text-sm font-medium">
              {STRINGS.settingsPage.examDefaultTimeLabel}
            </label>
            <input
              id="settings-exam-time"
              type="number"
              min={0}
              step={1}
              value={examTimeInput}
              onChange={(e) =>
                handleNumericUpdate(
                  e.target.value,
                  'exam.defaultTimeMin',
                  0,
                  setExamTimeInput,
                  setExamTimeError,
                )
              }
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {STRINGS.settingsPage.examDefaultTimeHint}
            </span>
            {examTimeError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {examTimeError}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <label htmlFor="settings-srs-new-per-day" className="text-sm font-medium">
            {STRINGS.settingsPage.srsNewPerDayLabel}
          </label>
          <input
            id="settings-srs-new-per-day"
            type="number"
            min={0}
            step={1}
            value={srsNewInput}
            onChange={(e) =>
              handleNumericUpdate(
                e.target.value,
                'srs.newPerDay',
                0,
                setSrsNewInput,
                setSrsNewError,
              )
            }
            className="min-h-11 max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {STRINGS.settingsPage.srsNewPerDayHint}
          </span>
          {srsNewError && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {srsNewError}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

export function SettingsPage() {
  const settings = useLiveQuery(() => getAllSettings().catch(() => DEFAULT_SETTINGS), []);
  // After restore/clear, re-read settings straight from the DB before remounting the form:
  // the live query may not have re-run yet, which would seed the inputs with stale values.
  const [formReset, setFormReset] = useState<{ key: number; initial: AppSettings } | null>(null);

  const handleDataReplaced = async () => {
    const fresh = await getAllSettings().catch(() => DEFAULT_SETTINGS);
    setFormReset((prev) => ({ key: (prev?.key ?? 0) + 1, initial: fresh }));
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <h2 className="text-xl font-semibold">{STRINGS.pages.settings}</h2>
      {settings && (
        <>
          <SettingsFields
            key={formReset?.key ?? 0}
            settings={settings}
            initialSettings={formReset?.initial ?? settings}
          />
          <BackupSection onDataReplaced={() => void handleDataReplaced()} />
          <FormatHelpSection />
          <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {STRINGS.settingsPage.appInfoTitle}
            </span>
            <span className="text-slate-600 dark:text-slate-400">
              {STRINGS.settingsPage.versionLabel}: <strong>v{APP_VERSION}</strong>
            </span>
          </section>
        </>
      )}
    </div>
  );
}
