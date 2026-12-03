import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  discardUnfinishedAttempt,
  saveExamDraft,
  submitExamAttempt,
} from '../../db/repositories/attemptRepo';
import { toggleQuestionBookmark } from '../../db/repositories/questionRepo';
import type { Attempt, Deck, ID, Question } from '../../db/types';
import { useBackHandler } from '../../lib/platform';
import { STRINGS } from '../../lib/strings';
import { isAnswerCorrect } from '../../study/scoring';
import { arrangeOptions, createRng, deriveQuestionSeed } from '../../study/shuffle';
import { useStudySessionStore } from '../practice/studySessionStore';
import { isTypingTarget, parseOptionShortcutIndex } from '../practice/studyShortcuts';
import { computeRemainingMs, formatCountdown } from './examTimer';

export interface ExamSessionViewProps {
  attempt: Attempt;
  deck: Deck | undefined;
  initialQuestionById: Map<ID, Question>;
  queue: ID[];
  seed: number;
}

function nowMs(): number {
  return Date.now();
}

export function ExamSessionView({
  attempt,
  deck,
  initialQuestionById,
  queue,
  seed,
}: ExamSessionViewProps) {
  const navigate = useNavigate();

  const timeLimitSec = attempt.settings.timeLimitSec ?? 0;
  const hasTimer = timeLimitSec > 0;

  const [questionById, setQuestionById] = useState<Map<ID, Question>>(
    () => new Map(initialQuestionById),
  );
  const [cursor, setCursor] = useState(() =>
    Math.min(Math.max(0, attempt.cursor ?? 0), Math.max(0, queue.length - 1)),
  );
  const [selections, setSelections] = useState<Record<ID, ID[]>>(() => {
    const queued = new Set(queue);
    const restored: Record<ID, ID[]> = {};
    for (const [qId, optionIds] of Object.entries(attempt.examDraft?.selections ?? {})) {
      if (queued.has(qId) && optionIds.length > 0) {
        restored[qId] = [...optionIds];
      }
    }
    return restored;
  });
  const [flaggedIds, setFlaggedIds] = useState<Set<ID>>(
    () => new Set((attempt.examDraft?.flagged ?? []).filter((qId) => queue.includes(qId))),
  );
  const [remainingMs, setRemainingMs] = useState(() => (hasTimer ? timeLimitSec * 1000 : 0));
  const [submitting, setSubmitting] = useState(false);
  const [bookmarking, setBookmarking] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);

  useBackHandler(!exitOpen && !submitConfirmOpen, () => {
    if (!submitting) {
      setExitOpen(true);
    }
    return true;
  });
  const [actionError, setActionError] = useState<string | null>(null);

  const submitLockRef = useRef(false);
  const questionStartRef = useRef<number>(0);
  const spentMsRef = useRef<Record<ID, number>>({});
  const activeQuestionIdRef = useRef<ID | undefined>(queue[cursor]);
  const draftLoadedRef = useRef(false);

  useEffect(() => {
    questionStartRef.current = nowMs();
  }, [attempt.id]);

  // Persist selections/flags/cursor so a reload or the OS killing the app does not lose work.
  useEffect(() => {
    if (!draftLoadedRef.current) {
      draftLoadedRef.current = true;
      return;
    }
    if (submitLockRef.current) {
      return;
    }
    saveExamDraft(attempt.id, { selections, flagged: [...flaggedIds] }, cursor).catch(() => {
      setActionError(STRINGS.examPage.draftSaveError);
    });
  }, [attempt.id, cursor, flaggedIds, selections]);

  const flushActiveQuestionTime = useCallback(() => {
    const activeId = activeQuestionIdRef.current;
    if (!activeId || questionStartRef.current <= 0) {
      return;
    }
    const elapsed = Math.max(0, nowMs() - questionStartRef.current);
    spentMsRef.current[activeId] = (spentMsRef.current[activeId] ?? 0) + elapsed;
    questionStartRef.current = nowMs();
  }, []);

  const currentQuestionId = queue[cursor];
  const currentQuestion = currentQuestionId ? questionById.get(currentQuestionId) : undefined;
  const currentSelected = useMemo(
    () => (currentQuestionId ? (selections[currentQuestionId] ?? []) : []),
    [currentQuestionId, selections],
  );

  const arrangedOptions = useMemo(() => {
    if (!currentQuestion) {
      return [];
    }
    const qSeed = deriveQuestionSeed(seed, cursor);
    return arrangeOptions(
      currentQuestion.options,
      createRng(qSeed),
      attempt.settings.shuffleOptions,
    );
  }, [attempt.settings.shuffleOptions, currentQuestion, cursor, seed]);

  const answeredCount = useMemo(
    () => queue.filter((qId) => (selections[qId]?.length ?? 0) > 0).length,
    [queue, selections],
  );
  const unansweredCount = queue.length - answeredCount;

  const submitExam = useCallback(
    async (finishedAtOverride?: number) => {
      if (submitLockRef.current) {
        return;
      }
      submitLockRef.current = true;
      setSubmitting(true);
      setSubmitConfirmOpen(false);
      setActionError(null);
      flushActiveQuestionTime();

      const entries = queue.map((qId) => {
        const selectedOptionIds = selections[qId] ?? [];
        const q = questionById.get(qId);
        const isCorrect =
          q && selectedOptionIds.length > 0 ? isAnswerCorrect(q, selectedOptionIds) : false;
        return {
          questionId: qId,
          selectedOptionIds,
          isCorrect,
          timeMs: spentMsRef.current[qId] ?? 0,
        };
      });

      try {
        await submitExamAttempt({
          attemptId: attempt.id,
          entries,
          finishedAt: finishedAtOverride,
        });
        useStudySessionStore.getState().clearSession(attempt.id);
        navigate(`/result/${attempt.id}`, { replace: true });
      } catch {
        setActionError(STRINGS.studyPage.saveError);
        submitLockRef.current = false;
        setSubmitting(false);
      }
    },
    [attempt.id, flushActiveQuestionTime, navigate, questionById, queue, selections],
  );

  const submitExamRef = useRef(submitExam);
  useEffect(() => {
    submitExamRef.current = submitExam;
  }, [submitExam]);

  useEffect(() => {
    if (!hasTimer) {
      return;
    }

    const syncClock = () => {
      const rem = computeRemainingMs(attempt.startedAt, timeLimitSec, nowMs());
      setRemainingMs(rem);
      if (rem <= 0 && !submitLockRef.current) {
        void submitExamRef.current(attempt.startedAt + timeLimitSec * 1000);
      }
    };

    syncClock();
    const intervalId = window.setInterval(syncClock, 500);
    const onVisibility = () => {
      if (!document.hidden) {
        syncClock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncClock);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncClock);
    };
  }, [attempt.startedAt, hasTimer, timeLimitSec]);

  const goToQuestion = useCallback(
    (targetIndex: number) => {
      if (targetIndex < 0 || targetIndex >= queue.length || targetIndex === cursor || submitting) {
        return;
      }
      flushActiveQuestionTime();
      activeQuestionIdRef.current = queue[targetIndex];
      questionStartRef.current = nowMs();
      setCursor(targetIndex);
    },
    [cursor, flushActiveQuestionTime, queue, submitting],
  );

  const handleSelectOption = useCallback(
    (optionId: ID) => {
      if (!currentQuestion || submitting) {
        return;
      }
      setSelections((prev) => {
        const current = prev[currentQuestion.id] ?? [];
        if (currentQuestion.type === 'multi') {
          const next = current.includes(optionId)
            ? current.filter((id) => id !== optionId)
            : [...current, optionId];
          return { ...prev, [currentQuestion.id]: next };
        }
        return { ...prev, [currentQuestion.id]: [optionId] };
      });
    },
    [currentQuestion, submitting],
  );

  const handleToggleFlag = useCallback(() => {
    if (!currentQuestionId || submitting) {
      return;
    }
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(currentQuestionId)) {
        next.delete(currentQuestionId);
      } else {
        next.add(currentQuestionId);
      }
      return next;
    });
  }, [currentQuestionId, submitting]);

  const handleToggleBookmark = useCallback(async () => {
    if (!currentQuestion || bookmarking) {
      return;
    }
    setBookmarking(true);
    try {
      const nextBookmarked = await toggleQuestionBookmark(currentQuestion.id);
      if (nextBookmarked !== undefined) {
        setQuestionById((prev) => {
          const existing = prev.get(currentQuestion.id);
          if (!existing) {
            return prev;
          }
          const next = new Map(prev);
          next.set(currentQuestion.id, { ...existing, bookmarked: nextBookmarked });
          return next;
        });
      }
    } finally {
      setBookmarking(false);
    }
  }, [bookmarking, currentQuestion]);

  const handleRequestSubmit = useCallback(() => {
    if (submitLockRef.current || submitting) {
      return;
    }
    if (unansweredCount > 0) {
      setSubmitConfirmOpen(true);
      return;
    }
    void submitExam();
  }, [submitExam, submitting, unansweredCount]);

  useEffect(() => {
    if (exitOpen || submitConfirmOpen || submitting) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) {
        return;
      }
      if (isTypingTarget(e.target)) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setExitOpen(true);
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToQuestion(cursor - 1);
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToQuestion(cursor + 1);
        return;
      }

      if (e.key === 's' || e.key === 'S') {
        if (currentQuestion) {
          e.preventDefault();
          void handleToggleBookmark();
        }
        return;
      }

      if (e.key === 'Enter') {
        if (e.target instanceof HTMLElement && e.target.dataset.shortcutBypass === 'true') {
          return;
        }
        if (cursor + 1 < queue.length) {
          e.preventDefault();
          goToQuestion(cursor + 1);
        }
        return;
      }

      const optionIndex = parseOptionShortcutIndex(e.key);
      if (optionIndex !== null && currentQuestion && optionIndex < arrangedOptions.length) {
        e.preventDefault();
        handleSelectOption(arrangedOptions[optionIndex]!.option.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    arrangedOptions,
    currentQuestion,
    cursor,
    exitOpen,
    goToQuestion,
    handleSelectOption,
    handleToggleBookmark,
    queue.length,
    submitConfirmOpen,
    submitting,
  ]);

  const isMulti = currentQuestion?.type === 'multi';
  const isBookmarked = currentQuestion?.bookmarked === 1;
  const isFlagged = currentQuestionId ? flaggedIds.has(currentQuestionId) : false;
  const isLowTime = hasTimer && remainingMs > 0 && remainingMs < 60_000;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0">
          {deck && (
            <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
              {deck.name} · {STRINGS.deckDetail.modes.exam}
            </p>
          )}
          <h2 className="text-lg font-semibold">
            {STRINGS.studyPage.questionCounterPrefix} {cursor + 1}/{queue.length}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            aria-label={STRINGS.examPage.timeRemainingLabel}
            className={`inline-flex min-h-11 items-center rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold ${
              isLowTime
                ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {hasTimer ? formatCountdown(remainingMs) : STRINGS.examPage.noTimeLimit}
          </div>

          <button
            type="button"
            data-shortcut-bypass="true"
            disabled={submitting}
            onClick={handleRequestSubmit}
            className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting ? STRINGS.examPage.submittingButton : STRINGS.examPage.submitButton}
          </button>

          <button
            type="button"
            data-shortcut-bypass="true"
            disabled={submitting}
            onClick={() => setExitOpen(true)}
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {STRINGS.studyPage.exitButton}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_240px]">
        <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {!currentQuestion ? (
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {STRINGS.studyPage.questionRemoved}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {isMulti && (
                    <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                      {STRINGS.importPreview.multiBadge}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-shortcut-bypass="true"
                    aria-pressed={isFlagged}
                    onClick={handleToggleFlag}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isFlagged
                        ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500 dark:bg-amber-950/40 dark:text-amber-200'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span aria-hidden="true">⚑</span>
                    <span>
                      {isFlagged ? STRINGS.examPage.unflagButton : STRINGS.examPage.flagButton}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-shortcut-bypass="true"
                    aria-pressed={isBookmarked}
                    aria-label={
                      isBookmarked
                        ? STRINGS.deckDetail.bookmarkRemoveAria
                        : STRINGS.deckDetail.bookmarkAddAria
                    }
                    disabled={bookmarking}
                    onClick={() => void handleToggleBookmark()}
                    className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border text-base transition-colors ${
                      isBookmarked
                        ? 'border-amber-400 bg-amber-50 text-amber-600 dark:border-amber-500 dark:bg-amber-950/40 dark:text-amber-300'
                        : 'border-slate-300 bg-white text-slate-400 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {isBookmarked ? '★' : '☆'}
                  </button>
                </div>
              </div>

              <p className="whitespace-pre-wrap text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                {currentQuestion.text}
              </p>

              <div className="flex flex-col gap-2.5">
                {arrangedOptions.map(({ option, displayLabel }) => {
                  const isSelected = currentSelected.includes(option.id);
                  const cardStyle = isSelected
                    ? 'border-blue-500 bg-blue-50 text-blue-950 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-100'
                    : 'border-slate-200 bg-white text-slate-900 hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-blue-500 dark:hover:bg-slate-800/80';
                  const badgeStyle = isSelected
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200';

                  return (
                    <button
                      key={option.id}
                      type="button"
                      role={isMulti ? 'checkbox' : 'radio'}
                      aria-checked={isSelected}
                      disabled={submitting}
                      onClick={() => handleSelectOption(option.id)}
                      className={`flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${cardStyle}`}
                    >
                      {isMulti && (
                        <span
                          aria-hidden="true"
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold ${
                            isSelected
                              ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500'
                              : 'border-slate-400 bg-white dark:border-slate-600 dark:bg-slate-900'
                          }`}
                        >
                          {isSelected ? '✓' : ''}
                        </span>
                      )}
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold ${badgeStyle}`}
                      >
                        {displayLabel}
                      </span>
                      <span className="leading-relaxed">{option.text}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {actionError && (
            <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
              {actionError}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              data-shortcut-bypass="true"
              disabled={cursor === 0 || submitting}
              onClick={() => goToQuestion(cursor - 1)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {STRINGS.examPage.prevButton}
            </button>

            <button
              type="button"
              data-shortcut-bypass="true"
              disabled={cursor >= queue.length - 1 || submitting}
              onClick={() => goToQuestion(cursor + 1)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {STRINGS.examPage.nextButton}
            </button>
          </div>
        </section>

        <aside
          aria-label={STRINGS.examPage.navigatorTitle}
          className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {STRINGS.examPage.navigatorTitle}
            </h3>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {answeredCount}/{queue.length}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {queue.map((qId, idx) => {
              const isCurrent = idx === cursor;
              const isAnswered = (selections[qId]?.length ?? 0) > 0;
              const isCellFlagged = flaggedIds.has(qId);

              let cellStyle =
                'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300';
              let statusLabel: string = STRINGS.examPage.statusUnanswered;

              if (isCellFlagged) {
                cellStyle =
                  'border-amber-500 bg-amber-100 text-amber-900 dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-200';
                statusLabel = isAnswered
                  ? `${STRINGS.examPage.statusAnswered}, ${STRINGS.examPage.statusFlagged}`
                  : STRINGS.examPage.statusFlagged;
              } else if (isAnswered) {
                cellStyle =
                  'border-emerald-500 bg-emerald-100 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200';
                statusLabel = STRINGS.examPage.statusAnswered;
              }

              return (
                <button
                  key={qId}
                  type="button"
                  data-shortcut-bypass="true"
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-label={`${STRINGS.studyPage.questionCounterPrefix} ${idx + 1}: ${statusLabel}`}
                  onClick={() => goToQuestion(idx)}
                  className={`relative flex min-h-11 items-center justify-center rounded-lg border text-xs font-semibold transition ${cellStyle} ${
                    isCurrent ? 'ring-2 ring-blue-600 ring-offset-1 dark:ring-offset-slate-900' : ''
                  }`}
                >
                  <span>{idx + 1}</span>
                  {isCellFlagged && (
                    <span aria-hidden="true" className="absolute top-0.5 right-1 text-[10px]">
                      ⚑
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-emerald-500 bg-emerald-100 dark:border-emerald-600 dark:bg-emerald-950/60" />
              {STRINGS.examPage.legendAnswered}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950" />
              {STRINGS.examPage.legendUnanswered}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-amber-500 bg-amber-100 dark:border-amber-500 dark:bg-amber-950/60" />
              {STRINGS.examPage.legendFlagged}
            </span>
          </div>
        </aside>
      </div>

      <p className="hidden text-center text-xs text-slate-500 sm:block dark:text-slate-400">
        {STRINGS.examPage.shortcutHint}
      </p>

      <ConfirmDialog
        open={submitConfirmOpen}
        title={STRINGS.examPage.submitConfirmTitle}
        message={`${STRINGS.examPage.submitConfirmPrefix} ${unansweredCount} ${STRINGS.examPage.submitConfirmSuffix}`}
        confirmLabel={STRINGS.examPage.submitConfirmAction}
        onCancel={() => setSubmitConfirmOpen(false)}
        onConfirm={() => void submitExam()}
      />

      <ConfirmDialog
        open={exitOpen}
        title={STRINGS.examPage.exitConfirmTitle}
        message={STRINGS.examPage.exitConfirmMessage}
        confirmLabel={STRINGS.examPage.exitConfirmAction}
        danger
        onCancel={() => setExitOpen(false)}
        onConfirm={() => {
          setExitOpen(false);
          submitLockRef.current = true;
          useStudySessionStore.getState().clearSession(attempt.id);
          void discardUnfinishedAttempt(attempt.id)
            .catch(() => undefined)
            .finally(() => navigate(`/deck/${attempt.deckId}`, { replace: true }));
        }}
      />
    </div>
  );
}
