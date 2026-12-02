import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  finishAttempt,
  getAttempt,
  getAttemptAnswers,
  recordAnswer,
} from '../../db/repositories/attemptRepo';
import { getDeck } from '../../db/repositories/deckRepo';
import { getQuestionsByDeck } from '../../db/repositories/questionRepo';
import type { Attempt, Deck, ID, Question } from '../../db/types';
import { STRINGS } from '../../lib/strings';
import { isAnswerCorrect } from '../../study/scoring';
import { buildPracticeQueue } from '../../study/session';
import { arrangeOptions, createRng, deriveQuestionSeed } from '../../study/shuffle';
import { useStudySessionStore } from './studySessionStore';

interface LoadedStudyContext {
  attempt: Attempt;
  deck: Deck | undefined;
  questionById: Map<ID, Question>;
  queue: ID[];
  seed: number;
}

interface SubmittedFeedback {
  selectedOptionIds: ID[];
  isCorrect: boolean;
}

function nowMs(): number {
  return Date.now();
}

export function StudyPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [context, setContext] = useState<LoadedStudyContext | null>(null);
  const [cursor, setCursor] = useState(0);
  const [submitted, setSubmitted] = useState<SubmittedFeedback | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [exitOpen, setExitOpen] = useState(false);

  const questionStartedAtRef = useRef<number>(0);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!attemptId) {
        if (active) {
          setContext(null);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      const attempt = await getAttempt(attemptId);
      if (!active) {
        return;
      }
      if (!attempt) {
        setContext(null);
        setLoading(false);
        return;
      }
      if (attempt.finishedAt !== undefined) {
        navigate(`/result/${attempt.id}`, { replace: true });
        return;
      }

      const [deck, questions, answers] = await Promise.all([
        getDeck(attempt.deckId),
        getQuestionsByDeck(attempt.deckId),
        getAttemptAnswers(attempt.id),
      ]);
      if (!active) {
        return;
      }

      const questionById = new Map<ID, Question>(questions.map((q) => [q.id, q]));
      const stored = useStudySessionStore.getState().sessions[attempt.id];

      const seed = stored?.seed ?? attempt.startedAt >>> 0;
      const queue =
        stored?.queue ??
        buildPracticeQueue(questions, {
          shuffle: attempt.settings.shuffleQuestions,
          seed,
        });

      const fallbackCursor = Math.min(answers.length, Math.max(0, queue.length - 1));
      const initialCursor =
        stored !== undefined
          ? Math.min(stored.cursor, Math.max(0, queue.length - 1))
          : fallbackCursor;

      if (!stored) {
        useStudySessionStore.getState().setSession({
          attemptId: attempt.id,
          queue,
          seed,
          cursor: initialCursor,
        });
      }

      setContext({
        attempt,
        deck,
        questionById,
        queue,
        seed,
      });
      setCursor(initialCursor);
      setSubmitted(null);
      setActionError(null);
      questionStartedAtRef.current = nowMs();
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [attemptId, navigate]);

  const currentQuestionId = context?.queue[cursor];
  const currentQuestion =
    currentQuestionId && context ? context.questionById.get(currentQuestionId) : undefined;

  const arrangedOptions = useMemo(() => {
    if (!currentQuestion || !context) {
      return [];
    }
    const qSeed = deriveQuestionSeed(context.seed, cursor);
    return arrangeOptions(
      currentQuestion.options,
      createRng(qSeed),
      context.attempt.settings.shuffleOptions,
    );
  }, [context, currentQuestion, cursor]);

  const handleSelectOption = async (optionId: ID) => {
    if (!context || !currentQuestion || submitted || submitting || finishing) {
      return;
    }
    setSubmitting(true);
    setActionError(null);
    const selectedOptionIds = [optionId];
    const correct = isAnswerCorrect(currentQuestion, selectedOptionIds);
    const elapsed = nowMs() - questionStartedAtRef.current;

    try {
      await recordAnswer({
        attemptId: context.attempt.id,
        questionId: currentQuestion.id,
        deckId: context.attempt.deckId,
        selectedOptionIds,
        isCorrect: correct,
        timeMs: elapsed,
      });
      setSubmitted({
        selectedOptionIds,
        isCorrect: correct,
      });
    } catch {
      setActionError(STRINGS.studyPage.saveError);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdvance = async () => {
    if (!context || finishing || submitting) {
      return;
    }
    const totalQuestions = context.queue.length;
    const isLastQuestion = cursor >= totalQuestions - 1;
    if (!isLastQuestion) {
      const nextCursor = cursor + 1;
      setCursor(nextCursor);
      setSubmitted(null);
      setActionError(null);
      questionStartedAtRef.current = nowMs();
      useStudySessionStore.getState().updateCursor(context.attempt.id, nextCursor);
      return;
    }

    setFinishing(true);
    setActionError(null);
    try {
      await finishAttempt(context.attempt.id);
      useStudySessionStore.getState().clearSession(context.attempt.id);
      navigate(`/result/${context.attempt.id}`, { replace: true });
    } catch {
      setActionError(STRINGS.studyPage.saveError);
      setFinishing(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl py-8 text-sm text-slate-600 dark:text-slate-400">
        {STRINGS.studyPage.loading}
      </div>
    );
  }

  if (!context) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-3">
        <h2 className="text-xl font-semibold">{STRINGS.pages.study}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{STRINGS.studyPage.notFound}</p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          {STRINGS.pages.backHome}
        </Link>
      </div>
    );
  }

  const { attempt, deck, queue } = context;

  if (queue.length === 0) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-3">
        <h2 className="text-xl font-semibold">{deck?.name ?? STRINGS.pages.study}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{STRINGS.studyPage.emptyQueue}</p>
        <Link
          to={`/deck/${attempt.deckId}`}
          className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          {STRINGS.studyPage.backToDeck}
        </Link>
      </div>
    );
  }

  const totalQuestions = queue.length;
  const isLastQuestion = cursor >= totalQuestions - 1;
  const progressPercent = Math.round(((cursor + 1) / totalQuestions) * 100);

  const correctLabelText = currentQuestion
    ? arrangedOptions
        .filter((item) => currentQuestion.correctOptionIds.includes(item.option.id))
        .map((item) => item.displayLabel)
        .join(', ')
    : '';

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <header className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            {deck && (
              <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                {deck.name}
              </p>
            )}
            <h2 className="text-lg font-semibold">
              {STRINGS.studyPage.questionCounterPrefix} {cursor + 1}/{totalQuestions}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setExitOpen(true)}
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {STRINGS.studyPage.exitButton}
          </button>
        </div>

        <div
          role="progressbar"
          aria-valuenow={cursor + 1}
          aria-valuemin={1}
          aria-valuemax={totalQuestions}
          className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {!currentQuestion ? (
        <section className="flex flex-col items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {STRINGS.studyPage.questionRemoved}
          </p>
          <button
            type="button"
            onClick={() => void handleAdvance()}
            disabled={finishing}
            className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            {isLastQuestion ? STRINGS.studyPage.finishButton : STRINGS.studyPage.nextButton}
          </button>
        </section>
      ) : (
        <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="whitespace-pre-wrap text-base font-medium leading-relaxed text-slate-900 dark:text-slate-100">
            {currentQuestion.text}
          </p>

          <div className="flex flex-col gap-2.5">
            {arrangedOptions.map(({ option, displayLabel }) => {
              const isCorrectOption = currentQuestion.correctOptionIds.includes(option.id);
              const isSelected = submitted?.selectedOptionIds.includes(option.id) ?? false;

              let cardStyle =
                'border-slate-200 bg-white text-slate-900 hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-blue-500 dark:hover:bg-slate-800/80';
              let badgeStyle =
                'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200';

              if (submitted) {
                if (isCorrectOption) {
                  cardStyle =
                    'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-100';
                  badgeStyle = 'border-emerald-600 bg-emerald-600 text-white';
                } else if (isSelected) {
                  cardStyle =
                    'border-red-500 bg-red-50 text-red-950 dark:border-red-500 dark:bg-red-950/40 dark:text-red-100';
                  badgeStyle = 'border-red-600 bg-red-600 text-white';
                } else {
                  cardStyle =
                    'border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400';
                }
              }

              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={submitted !== null || submitting}
                  onClick={() => void handleSelectOption(option.id)}
                  className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${cardStyle}`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-semibold ${badgeStyle}`}
                    >
                      {displayLabel}
                    </span>
                    <span className="pt-0.5 leading-relaxed">{option.text}</span>
                  </div>

                  {submitted && isCorrectOption && (
                    <span className="shrink-0 text-base font-bold text-emerald-700 dark:text-emerald-300">
                      {STRINGS.studyPage.correctBadge}
                    </span>
                  )}
                  {submitted && !isCorrectOption && isSelected && (
                    <span className="shrink-0 text-base font-bold text-red-700 dark:text-red-300">
                      {STRINGS.studyPage.wrongBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {actionError && (
            <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
              {actionError}
            </p>
          )}

          {submitted && (
            <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div
                role="status"
                className={`rounded-xl border px-4 py-3 text-sm ${
                  submitted.isCorrect
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100'
                    : 'border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100'
                }`}
              >
                <p className="font-semibold">
                  {submitted.isCorrect
                    ? `${STRINGS.studyPage.correctBadge} ${STRINGS.studyPage.correctFeedback}`
                    : `${STRINGS.studyPage.wrongBadge} ${STRINGS.studyPage.wrongFeedback}`}
                </p>
                {correctLabelText && (
                  <p className="mt-1">
                    {STRINGS.studyPage.correctAnswerLabel}{' '}
                    <span className="font-semibold">{correctLabelText}</span>
                  </p>
                )}
              </div>

              {currentQuestion.explanation && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-800/60">
                  <p className="font-semibold text-slate-700 dark:text-slate-200">
                    {STRINGS.studyPage.explanationLabel}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                    {currentQuestion.explanation}
                  </p>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleAdvance()}
                  disabled={finishing}
                  className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {isLastQuestion ? STRINGS.studyPage.finishButton : STRINGS.studyPage.nextButton}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={exitOpen}
        title={STRINGS.studyPage.exitConfirmTitle}
        message={STRINGS.studyPage.exitConfirmMessage}
        confirmLabel={STRINGS.studyPage.exitConfirmAction}
        onCancel={() => setExitOpen(false)}
        onConfirm={() => {
          setExitOpen(false);
          navigate(`/deck/${attempt.deckId}`);
        }}
      />
    </div>
  );
}
