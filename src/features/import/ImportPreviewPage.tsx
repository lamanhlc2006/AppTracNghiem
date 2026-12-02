import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { computeNeedsReview } from '../../db/repositories/questionRepo';
import { parseQuestions } from '../../import/parser/parseQuestions';
import type { ParsedQuestion, ParseOptions, ParseWarningCode } from '../../import/types';
import { STRINGS } from '../../lib/strings';
import { useImportStore } from './importStore';

function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '');
}

function getWarningText(code: string): string {
  const map = STRINGS.parseWarnings as Record<string, string>;
  return map[code] ?? code;
}

function isQuestionNeedsReview(q: ParsedQuestion): boolean {
  const optionLabels = new Set(q.options.map((o) => o.label.toUpperCase()));
  const validCorrectCount = q.correctLabels.filter((l) => optionLabels.has(l.toUpperCase())).length;
  return computeNeedsReview(q.options.length, validCorrectCount, q.warnings) === 1;
}

type NumberedMode = 'auto' | 'true' | 'false';

function toNumberedMode(val: ParseOptions['allowNumberedQuestions']): NumberedMode {
  if (val === true) return 'true';
  if (val === false) return 'false';
  return 'auto';
}

function fromNumberedMode(mode: NumberedMode): ParseOptions['allowNumberedQuestions'] {
  if (mode === 'true') return true;
  if (mode === 'false') return false;
  return 'auto';
}

export function ImportPreviewPage() {
  const file = useImportStore((s) => s.file);
  const lines = useImportStore((s) => s.lines);
  const result = useImportStore((s) => s.result);
  const storedOptions = useImportStore((s) => s.options);
  const setOptions = useImportStore((s) => s.setOptions);
  const setResult = useImportStore((s) => s.setResult);

  const [deckName, setDeckName] = useState(() => (file ? stripFileExtension(file.name) : ''));
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [useFormatting, setUseFormatting] = useState(() => storedOptions.useFormatting !== false);
  const [numberedMode, setNumberedMode] = useState<NumberedMode>(() =>
    toNumberedMode(storedOptions.allowNumberedQuestions),
  );

  const displayedQuestions = useMemo(() => {
    if (!result) {
      return [];
    }
    return result.questions
      .map((question, index) => ({
        question,
        index,
        needsReview: isQuestionNeedsReview(question),
      }))
      .filter((item) => (!onlyNeedsReview ? true : item.needsReview));
  }, [result, onlyNeedsReview]);

  if (!file || !result) {
    return <Navigate to="/import" replace />;
  }

  const handleReparse = () => {
    const nextOptions: ParseOptions = {
      ...storedOptions,
      useFormatting,
      allowNumberedQuestions: fromNumberedMode(numberedMode),
    };
    const nextResult = parseQuestions(lines, nextOptions);
    setOptions(nextOptions);
    setResult(nextResult);
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{STRINGS.pages.importPreview}</h2>
        <Link
          to="/import"
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {STRINGS.importPreview.backToImport}
        </Link>
      </div>

      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {STRINGS.importPreview.deckNameLabel}
          </span>
          <input
            type="text"
            value={deckName}
            onChange={(e) => setDeckName(e.target.value)}
            placeholder={STRINGS.importPreview.deckNamePlaceholder}
            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {STRINGS.importPreview.totalQuestions}
            </div>
            <div className="text-lg font-bold">{result.stats.questions}</div>
          </div>
          <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-950/40">
            <div className="text-xs text-emerald-700 dark:text-emerald-300">
              {STRINGS.importPreview.withAnswer}
            </div>
            <div className="text-lg font-bold text-emerald-800 dark:text-emerald-200">
              {result.stats.withAnswer}
            </div>
          </div>
          <div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-950/40">
            <div className="text-xs text-amber-700 dark:text-amber-300">
              {STRINGS.importPreview.needsReview}
            </div>
            <div className="text-lg font-bold text-amber-800 dark:text-amber-200">
              {result.stats.needsReview}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={useFormatting}
              onChange={(e) => setUseFormatting(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>{STRINGS.importPreview.useFormattingLabel}</span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <span>{STRINGS.importPreview.numberedQuestionsLabel}</span>
              <select
                value={numberedMode}
                onChange={(e) => setNumberedMode(e.target.value as NumberedMode)}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="auto">{STRINGS.importPreview.numberedAuto}</option>
                <option value="true">{STRINGS.importPreview.numberedOn}</option>
                <option value="false">{STRINGS.importPreview.numberedOff}</option>
              </select>
            </label>

            <button
              type="button"
              onClick={handleReparse}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {STRINGS.importPreview.reparseButton}
            </button>
          </div>
        </div>
      </section>

      {result.warnings.length > 0 && (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <ul className="list-disc space-y-1 pl-5">
            {result.warnings.map((w, idx) => (
              <li key={`${w.code}-${idx}`}>{w.message || getWarningText(w.code)}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={onlyNeedsReview}
            onChange={(e) => setOnlyNeedsReview(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          <span>{STRINGS.importPreview.filterNeedsReview}</span>
        </label>
      </div>

      {displayedQuestions.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          {STRINGS.importPreview.noMatchingQuestions}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {displayedQuestions.map(({ question, index, needsReview }) => {
            const correctSet = new Set(question.correctLabels.map((l) => l.toUpperCase()));
            return (
              <li
                key={index}
                className={`flex flex-col gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 ${
                  needsReview
                    ? 'border-amber-400 dark:border-amber-600'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    {STRINGS.importPreview.questionPrefix} {index + 1}
                    {question.sourceNumber !== undefined && question.sourceNumber !== index + 1
                      ? ` (${STRINGS.importPreview.sourceNumberPrefix}${question.sourceNumber})`
                      : ''}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {question.type === 'multi' && (
                      <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                        {STRINGS.importPreview.multiBadge}
                      </span>
                    )}
                    {needsReview && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                        {STRINGS.importPreview.needsReviewBadge}
                      </span>
                    )}
                  </div>
                </div>

                <p className="whitespace-pre-line text-sm font-medium">{question.text}</p>

                <ul className="flex flex-col gap-1.5">
                  {question.options.map((opt) => {
                    const isCorrect = correctSet.has(opt.label.toUpperCase());
                    return (
                      <li
                        key={opt.label}
                        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                          isCorrect
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-100'
                            : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                        }`}
                      >
                        <span className="font-semibold">{opt.label}.</span>
                        <span className="flex-1 whitespace-pre-line">{opt.text}</span>
                        {isCorrect && (
                          <span
                            aria-label={STRINGS.importPreview.correctBadgeAria}
                            className="font-bold text-emerald-600"
                          >
                            ✓
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {question.explanation && (
                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                    <span className="font-semibold">
                      {STRINGS.importPreview.explanationLabel}:{' '}
                    </span>
                    {question.explanation}
                  </p>
                )}

                {question.warnings.length > 0 && (
                  <ul className="flex flex-col gap-1 text-xs text-amber-700 dark:text-amber-300">
                    {question.warnings.map((code: ParseWarningCode) => (
                      <li key={code}>• {getWarningText(code)}</li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
