import { useEffect, useState } from 'react';
import { useBackHandler } from '../../lib/platform';
import { STRINGS } from '../../lib/strings';

export interface ExamConfig {
  count: number;
  timeLimitMin: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
}

export interface ExamSetupDialogProps {
  open: boolean;
  maxQuestions: number;
  defaultCount: number;
  defaultTimeMin: number;
  defaultShuffleQuestions: boolean;
  defaultShuffleOptions: boolean;
  submitting?: boolean;
  error?: string | null;
  onConfirm: (config: ExamConfig) => void;
  onCancel: () => void;
}

interface InnerFormProps {
  maxQuestions: number;
  defaultCount: number;
  defaultTimeMin: number;
  defaultShuffleQuestions: boolean;
  defaultShuffleOptions: boolean;
  submitting: boolean;
  error: string | null;
  onConfirm: (config: ExamConfig) => void;
  onCancel: () => void;
}

function ExamSetupDialogForm({
  maxQuestions,
  defaultCount,
  defaultTimeMin,
  defaultShuffleQuestions,
  defaultShuffleOptions,
  submitting,
  error,
  onConfirm,
  onCancel,
}: InnerFormProps) {
  const initialCount =
    maxQuestions > 0 ? Math.min(Math.max(1, Math.floor(defaultCount)), maxQuestions) : 0;

  const [countInput, setCountInput] = useState(String(initialCount));
  const [timeInput, setTimeInput] = useState(String(Math.max(0, Math.floor(defaultTimeMin))));
  const [shuffleQuestions, setShuffleQuestions] = useState(defaultShuffleQuestions);
  const [shuffleOptions, setShuffleOptions] = useState(defaultShuffleOptions);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel, submitting]);

  useBackHandler(true, () => {
    if (!submitting) {
      onCancel();
    }
    return true;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || maxQuestions <= 0) {
      return;
    }

    const parsedCount = Number(countInput.trim());
    if (
      countInput.trim() === '' ||
      !Number.isInteger(parsedCount) ||
      parsedCount < 1 ||
      parsedCount > maxQuestions
    ) {
      setValidationError(`${STRINGS.examSetup.invalidCountPrefix} ${maxQuestions}.`);
      return;
    }

    const parsedTime = Number(timeInput.trim());
    if (timeInput.trim() === '' || !Number.isInteger(parsedTime) || parsedTime < 0) {
      setValidationError(STRINGS.examSetup.invalidTimeError);
      return;
    }

    setValidationError(null);
    onConfirm({
      count: parsedCount,
      timeLimitMin: parsedTime,
      shuffleQuestions,
      shuffleOptions,
    });
  };

  const shownError = validationError ?? error;

  return (
    <div
      className="safe-area-modal fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={() => {
        if (!submitting) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exam-setup-dialog-title"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="exam-setup-dialog-title" className="text-lg font-semibold">
          {STRINGS.examSetup.title}
        </h3>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="exam-count-input" className="text-sm font-medium">
              {STRINGS.examSetup.countLabel}
            </label>
            <input
              id="exam-count-input"
              type="number"
              min={1}
              max={maxQuestions}
              step={1}
              value={countInput}
              onChange={(e) => setCountInput(e.target.value)}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {STRINGS.examSetup.countHintPrefix} {maxQuestions} {STRINGS.examSetup.countHintSuffix}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="exam-time-input" className="text-sm font-medium">
              {STRINGS.examSetup.timeLabel}
            </label>
            <input
              id="exam-time-input"
              type="number"
              min={0}
              step={1}
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {STRINGS.examSetup.timeHint}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>{STRINGS.examSetup.shuffleQuestionsLabel}</span>
            </label>

            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={shuffleOptions}
                onChange={(e) => setShuffleOptions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>{STRINGS.examSetup.shuffleOptionsLabel}</span>
            </label>
          </div>

          {shownError && (
            <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
              {shownError}
            </p>
          )}

          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onCancel}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {STRINGS.examSetup.cancelButton}
            </button>
            <button
              type="submit"
              disabled={submitting || maxQuestions <= 0}
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? STRINGS.examSetup.startingButton : STRINGS.examSetup.startButton}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ExamSetupDialog({
  open,
  maxQuestions,
  defaultCount,
  defaultTimeMin,
  defaultShuffleQuestions,
  defaultShuffleOptions,
  submitting = false,
  error = null,
  onConfirm,
  onCancel,
}: ExamSetupDialogProps) {
  if (!open) {
    return null;
  }

  return (
    <ExamSetupDialogForm
      maxQuestions={maxQuestions}
      defaultCount={defaultCount}
      defaultTimeMin={defaultTimeMin}
      defaultShuffleQuestions={defaultShuffleQuestions}
      defaultShuffleOptions={defaultShuffleOptions}
      submitting={submitting}
      error={error}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
