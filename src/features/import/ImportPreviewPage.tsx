import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { createDeckFromParsed } from '../../db/repositories/deckRepo';
import { computeNeedsReview } from '../../db/repositories/questionRepo';
import { parseQuestions } from '../../import/parser/parseQuestions';
import type { ParsedQuestion, ParseOptions, ParseWarningCode } from '../../import/types';
import { STRINGS } from '../../lib/strings';
import { QuestionForm, type QuestionFormSubmitData } from '../deck/QuestionForm';
import { useImportStore } from './importStore';

const REVIEW_BLOCKING_CODES = new Set<ParseWarningCode>([
  'NO_CORRECT_ANSWER',
  'TOO_FEW_OPTIONS',
  'CONFLICTING_ANSWERS',
  'ANSWER_LABEL_NOT_FOUND',
  'AMBIGUOUS_FORMATTING',
]);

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

function applyFormEditToParsed(
  question: ParsedQuestion,
  form: QuestionFormSubmitData,
): ParsedQuestion {
  const preservedWarnings = question.warnings.filter((w) => !REVIEW_BLOCKING_CODES.has(w));
  if (form.options.length < 2) {
    preservedWarnings.push('TOO_FEW_OPTIONS');
  }
  if (form.correctLabels.length === 0) {
    preservedWarnings.push('NO_CORRECT_ANSWER');
  }

  const updated: ParsedQuestion = {
    ...question,
    text: form.text,
    options: form.options.map(({ label, text, lockPosition }) => ({
      label,
      text,
      lockPosition,
    })),
    correctLabels: form.correctLabels,
    type: form.type,
    warnings: preservedWarnings,
  };
  if (form.explanation) {
    updated.explanation = form.explanation;
  } else {
    delete updated.explanation;
  }
  return updated;
}

export function ImportPreviewPage() {
  const navigate = useNavigate();
  const file = useImportStore((s) => s.file);
  const sourceType = useImportStore((s) => s.sourceType);
  const lines = useImportStore((s) => s.lines);
  const flags = useImportStore((s) => s.flags);
  const result = useImportStore((s) => s.result);
  const storedOptions = useImportStore((s) => s.options);
  const setOptions = useImportStore((s) => s.setOptions);
  const setResult = useImportStore((s) => s.setResult);
  const reset = useImportStore((s) => s.reset);

  const [deckName, setDeckName] = useState(() => (file ? stripFileExtension(file.name) : ''));
  const [questions, setQuestions] = useState<ParsedQuestion[]>(() => result?.questions ?? []);
  const [excludedIndexes, setExcludedIndexes] = useState<Set<number>>(() => new Set());
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [hasEdits, setHasEdits] = useState(false);
  const [showReparseConfirm, setShowReparseConfirm] = useState(false);
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [useFormatting, setUseFormatting] = useState(() => storedOptions.useFormatting !== false);
  const [numberedMode, setNumberedMode] = useState<NumberedMode>(() =>
    toNumberedMode(storedOptions.allowNumberedQuestions),
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [savedRedirecting, setSavedRedirecting] = useState(false);

  const liveStats = useMemo(() => {
    let active = 0;
    let withAnswer = 0;
    let needsReview = 0;
    questions.forEach((q, idx) => {
      if (excludedIndexes.has(idx)) return;
      active += 1;
      const optionLabels = new Set(q.options.map((o) => o.label.toUpperCase()));
      if (q.correctLabels.some((l) => optionLabels.has(l.toUpperCase()))) {
        withAnswer += 1;
      }
      if (isQuestionNeedsReview(q)) {
        needsReview += 1;
      }
    });
    return { active, withAnswer, needsReview };
  }, [questions, excludedIndexes]);

  const displayedQuestions = useMemo(() => {
    return questions
      .map((question, index) => ({
        question,
        index,
        excluded: excludedIndexes.has(index),
        needsReview: isQuestionNeedsReview(question),
      }))
      .filter((item) => (!onlyNeedsReview ? true : !item.excluded && item.needsReview));
  }, [questions, excludedIndexes, onlyNeedsReview]);

  if (savedRedirecting) {
    return null;
  }

  if (!file || !result) {
    return <Navigate to="/import" replace />;
  }

  const executeReparse = () => {
    const nextOptions: ParseOptions = {
      ...storedOptions,
      useFormatting,
      allowNumberedQuestions: fromNumberedMode(numberedMode),
    };
    const nextResult = parseQuestions(lines, { ...nextOptions, flags });
    setOptions(nextOptions);
    setResult(nextResult);
    setQuestions(nextResult.questions);
    setExcludedIndexes(new Set());
    setEditingIndex(null);
    setHasEdits(false);
    setShowReparseConfirm(false);
  };

  const handleReparseClick = () => {
    if (hasEdits) {
      setShowReparseConfirm(true);
      return;
    }
    executeReparse();
  };

  const handleQuestionSave = (index: number, updated: ParsedQuestion) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? updated : q)));
    setEditingIndex(null);
    setHasEdits(true);
  };

  const handleToggleExclude = (index: number) => {
    setExcludedIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
    if (editingIndex === index) {
      setEditingIndex(null);
    }
    setHasEdits(true);
  };

  const handleSaveDeck = async () => {
    const activeQuestions = questions.filter((_, idx) => !excludedIndexes.has(idx));
    if (activeQuestions.length === 0 || saving || editingIndex !== null) {
      return;
    }
    setSaving(true);
    setSaveError(false);
    try {
      const deckId = await createDeckFromParsed(
        deckName,
        sourceType,
        file.name,
        activeQuestions,
        file,
      );
      setSavedRedirecting(true);
      reset();
      navigate(`/deck/${deckId}`, { replace: true });
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{STRINGS.pages.importPreview}</h2>
        <div className="flex items-center gap-2">
          <Link
            to="/import"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {STRINGS.importPreview.backToImport}
          </Link>
          <button
            type="button"
            disabled={liveStats.active === 0 || saving || editingIndex !== null}
            title={editingIndex !== null ? STRINGS.importPreview.finishEditingFirst : undefined}
            onClick={() => void handleSaveDeck()}
            className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-400"
          >
            {saving ? STRINGS.importPreview.savingDeckButton : STRINGS.importPreview.saveDeckButton}
          </button>
        </div>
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
            <div className="text-lg font-bold">{liveStats.active}</div>
          </div>
          <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-950/40">
            <div className="text-xs text-emerald-700 dark:text-emerald-300">
              {STRINGS.importPreview.withAnswer}
            </div>
            <div className="text-lg font-bold text-emerald-800 dark:text-emerald-200">
              {liveStats.withAnswer}
            </div>
          </div>
          <div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-950/40">
            <div className="text-xs text-amber-700 dark:text-amber-300">
              {STRINGS.importPreview.needsReview}
            </div>
            <div className="text-lg font-bold text-amber-800 dark:text-amber-200">
              {liveStats.needsReview}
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
              onClick={handleReparseClick}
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

      {editingIndex !== null && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
          {STRINGS.importPreview.finishEditingFirst}
        </p>
      )}

      {saveError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {STRINGS.importPreview.saveFailed}
        </p>
      )}

      {liveStats.active === 0 && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {STRINGS.importPreview.noQuestionsToSave}
        </p>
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
          {displayedQuestions.map(({ question, index, excluded, needsReview }) => {
            const correctSet = new Set(question.correctLabels.map((l) => l.toUpperCase()));
            const isEditing = editingIndex === index;

            return (
              <li
                key={index}
                className={`flex flex-col gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 ${
                  excluded
                    ? 'border-slate-200 opacity-55 dark:border-slate-800'
                    : needsReview
                      ? 'border-amber-400 dark:border-amber-600'
                      : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                      {STRINGS.importPreview.questionPrefix} {index + 1}
                      {question.sourceNumber !== undefined && question.sourceNumber !== index + 1
                        ? ` (${STRINGS.importPreview.sourceNumberPrefix}${question.sourceNumber})`
                        : ''}
                    </span>
                    {excluded && (
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {STRINGS.importPreview.excludedBadge}
                      </span>
                    )}
                    {!excluded && question.type === 'multi' && (
                      <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                        {STRINGS.importPreview.multiBadge}
                      </span>
                    )}
                    {!excluded && needsReview && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                        {STRINGS.importPreview.needsReviewBadge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!excluded && !isEditing && (
                      <button
                        type="button"
                        onClick={() => setEditingIndex(index)}
                        className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {STRINGS.importPreview.editButton}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleExclude(index)}
                      className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {excluded
                        ? STRINGS.importPreview.restoreButton
                        : STRINGS.importPreview.excludeButton}
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <QuestionForm
                    initialValue={{
                      text: question.text,
                      options: question.options.map((opt) => ({
                        text: opt.text,
                        correct: correctSet.has(opt.label.toUpperCase()),
                      })),
                      explanation: question.explanation,
                    }}
                    onSubmit={(form) =>
                      handleQuestionSave(index, applyFormEditToParsed(question, form))
                    }
                    onCancel={() => setEditingIndex(null)}
                  />
                ) : (
                  <>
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
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={showReparseConfirm}
        title={STRINGS.importPreview.reparseConfirmTitle}
        message={STRINGS.importPreview.reparseConfirmMessage}
        confirmLabel={STRINGS.importPreview.reparseConfirmAction}
        danger
        onConfirm={executeReparse}
        onCancel={() => setShowReparseConfirm(false)}
      />
    </div>
  );
}
