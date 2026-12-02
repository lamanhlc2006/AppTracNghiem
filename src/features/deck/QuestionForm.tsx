import { useState } from 'react';
import { LOCK_POSITION } from '../../import/parser/patterns';
import { STRINGS } from '../../lib/strings';

export const QUESTION_OPTION_LABELS = 'ABCDEFGH';

export interface QuestionFormOptionInput {
  id?: string;
  text: string;
  correct: boolean;
}

export interface QuestionFormInitialValue {
  text: string;
  options: QuestionFormOptionInput[];
  explanation?: string;
}

export interface QuestionFormSubmitData {
  text: string;
  options: { id?: string; label: string; text: string; lockPosition: boolean }[];
  correctLabels: string[];
  correctIndexes: number[];
  type: 'single' | 'multi';
  explanation?: string;
}

interface EditableOptionRow {
  key: number;
  id?: string;
  text: string;
  correct: boolean;
}

export interface QuestionFormProps {
  initialValue: QuestionFormInitialValue;
  submitLabel?: string;
  submitting?: boolean;
  onSubmit: (data: QuestionFormSubmitData) => void | Promise<void>;
  onCancel: () => void;
}

export function QuestionForm({
  initialValue,
  submitLabel = STRINGS.importPreview.saveQuestionButton,
  submitting = false,
  onSubmit,
  onCancel,
}: QuestionFormProps) {
  const [text, setText] = useState(initialValue.text);
  const [explanation, setExplanation] = useState(initialValue.explanation ?? '');
  const [textError, setTextError] = useState(false);
  const [nextKey, setNextKey] = useState(initialValue.options.length + 1);
  const [rows, setRows] = useState<EditableOptionRow[]>(() =>
    initialValue.options.map((opt, idx) => ({
      key: idx + 1,
      id: opt.id,
      text: opt.text,
      correct: opt.correct,
    })),
  );

  const handleAddOption = () => {
    if (rows.length >= QUESTION_OPTION_LABELS.length) return;
    setRows((prev) => [...prev, { key: nextKey, text: '', correct: false }]);
    setNextKey((k) => k + 1);
  };

  const handleRemoveOption = (key: number) => {
    setRows((prev) => prev.filter((r) => r.key !== key));
  };

  const handleSave = () => {
    if (!text.trim()) {
      // A question without text cannot be studied; stop here instead of saving it.
      setTextError(true);
      return;
    }
    setTextError(false);

    const cleanRows = rows
      .map((r) => ({ ...r, text: r.text.trim() }))
      .filter((r) => r.text.length > 0)
      .slice(0, QUESTION_OPTION_LABELS.length);

    const options = cleanRows.map((r, idx) => ({
      id: r.id,
      label: QUESTION_OPTION_LABELS[idx]!,
      text: r.text,
      lockPosition: LOCK_POSITION.test(r.text),
    }));

    const correctIndexes: number[] = [];
    const correctLabels: string[] = [];
    cleanRows.forEach((r, idx) => {
      if (r.correct) {
        correctIndexes.push(idx);
        correctLabels.push(QUESTION_OPTION_LABELS[idx]!);
      }
    });

    const trimmedExp = explanation.trim();
    const payload: QuestionFormSubmitData = {
      text: text.trim(),
      options,
      correctLabels,
      correctIndexes,
      type: correctLabels.length > 1 ? 'multi' : 'single',
    };
    if (trimmedExp) {
      payload.explanation = trimmedExp;
    }

    void onSubmit(payload);
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {STRINGS.importPreview.questionTextLabel}
        </span>
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
      </label>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {STRINGS.importPreview.optionsLabel}
          </span>
          {rows.length < QUESTION_OPTION_LABELS.length && (
            <button
              type="button"
              onClick={handleAddOption}
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
            >
              + {STRINGS.importPreview.addOptionButton}
            </button>
          )}
        </div>

        {rows.map((row, idx) => (
          <div key={row.key} className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={`${STRINGS.importPreview.optionCorrectAria} ${QUESTION_OPTION_LABELS[idx] ?? idx + 1}`}
              checked={row.correct}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((item) =>
                    item.key === row.key ? { ...item, correct: e.target.checked } : item,
                  ),
                )
              }
              className="h-5 w-5 shrink-0 rounded border-slate-300"
            />
            <span className="w-6 shrink-0 text-center text-sm font-semibold">
              {QUESTION_OPTION_LABELS[idx] ?? idx + 1}.
            </span>
            <input
              type="text"
              value={row.text}
              placeholder={STRINGS.importPreview.optionPlaceholder}
              onChange={(e) =>
                setRows((prev) =>
                  prev.map((item) =>
                    item.key === row.key ? { ...item, text: e.target.value } : item,
                  ),
                )
              }
              className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              aria-label={`${STRINGS.importPreview.removeOptionAria} ${QUESTION_OPTION_LABELS[idx] ?? idx + 1}`}
              onClick={() => handleRemoveOption(row.key)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-300 px-2 text-xs text-slate-600 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-red-950/40 dark:hover:text-red-300"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {STRINGS.importPreview.explanationLabel}
        </span>
        <textarea
          rows={2}
          value={explanation}
          placeholder={STRINGS.importPreview.explanationPlaceholder}
          onChange={(e) => setExplanation(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
      </label>

      {textError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {STRINGS.questionForm.emptyTextError}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          disabled={submitting}
          onClick={onCancel}
          className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {STRINGS.importPreview.cancelButton}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={handleSave}
          className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-400"
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
