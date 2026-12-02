import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getAttempt, getAttemptAnswers } from '../../db/repositories/attemptRepo';
import { getDeck } from '../../db/repositories/deckRepo';
import { getQuestionsByDeck } from '../../db/repositories/questionRepo';
import type { Attempt, AttemptAnswer, Deck, ID, Question } from '../../db/types';
import { formatPercent } from '../../lib/format';
import { STRINGS } from '../../lib/strings';
import { buildPracticeQueue } from '../../study/session';
import {
  arrangeOptions,
  createRng,
  deriveQuestionSeed,
  type ArrangedOption,
} from '../../study/shuffle';

type ReviewFilter = 'all' | 'wrong' | 'unanswered';
type ItemStatus = 'correct' | 'wrong' | 'unanswered';

interface ReviewItem {
  index: number;
  questionId: ID;
  question: Question | undefined;
  answer: AttemptAnswer | undefined;
  status: ItemStatus;
  arrangedOptions: ArrangedOption[];
  selectedLabels: string[];
  correctLabels: string[];
}

function formatDurationSeconds(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getModeLabel(mode: Attempt['mode']): string {
  return STRINGS.deckDetail.modes[mode];
}

export function ResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState<Attempt | undefined>(undefined);
  const [deck, setDeck] = useState<Deck | undefined>(undefined);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<AttemptAnswer[]>([]);
  const [filter, setFilter] = useState<ReviewFilter>('all');

  useEffect(() => {
    let active = true;

    async function load() {
      if (!attemptId) {
        if (active) {
          setAttempt(undefined);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      const loadedAttempt = await getAttempt(attemptId);
      if (!active) {
        return;
      }
      setAttempt(loadedAttempt);
      if (!loadedAttempt) {
        setLoading(false);
        return;
      }

      const [loadedDeck, loadedQuestions, loadedAnswers] = await Promise.all([
        getDeck(loadedAttempt.deckId),
        getQuestionsByDeck(loadedAttempt.deckId),
        getAttemptAnswers(loadedAttempt.id),
      ]);
      if (!active) {
        return;
      }
      setDeck(loadedDeck);
      setQuestions(loadedQuestions);
      setAnswers(loadedAnswers);
      setFilter('all');
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [attemptId]);

  const reviewItems = useMemo<ReviewItem[]>(() => {
    if (!attempt) {
      return [];
    }
    const seed = attempt.seed ?? attempt.startedAt >>> 0;
    const questionById = new Map<ID, Question>(questions.map((q) => [q.id, q]));
    const answerByQuestionId = new Map<ID, AttemptAnswer>();
    for (const ans of answers) {
      answerByQuestionId.set(ans.questionId, ans);
    }

    let queue: ID[];
    if (attempt.queue && attempt.queue.length > 0) {
      queue = attempt.queue;
    } else {
      const rebuilt = buildPracticeQueue(questions, {
        shuffle: attempt.settings.shuffleQuestions,
        seed,
      });
      const rebuiltSet = new Set(rebuilt);
      const missingAnswered = answers.map((a) => a.questionId).filter((id) => !rebuiltSet.has(id));
      queue = [...rebuilt, ...missingAnswered];
    }

    return queue.map((questionId, index) => {
      const question = questionById.get(questionId);
      const answer = answerByQuestionId.get(questionId);
      const hasSelection = answer !== undefined && answer.selectedOptionIds.length > 0;
      const status: ItemStatus = !hasSelection
        ? 'unanswered'
        : answer.isCorrect
          ? 'correct'
          : 'wrong';

      if (!question) {
        return {
          index,
          questionId,
          question: undefined,
          answer,
          status,
          arrangedOptions: [],
          selectedLabels: [],
          correctLabels: [],
        };
      }

      const qSeed = deriveQuestionSeed(seed, index);
      const arrangedOptions = arrangeOptions(
        question.options,
        createRng(qSeed),
        attempt.settings.shuffleOptions,
      );
      const selectedSet = new Set(answer?.selectedOptionIds ?? []);
      const correctSet = new Set(question.correctOptionIds);

      const selectedLabels = arrangedOptions
        .filter((item) => selectedSet.has(item.option.id))
        .map((item) => item.displayLabel);
      const correctLabels = arrangedOptions
        .filter((item) => correctSet.has(item.option.id))
        .map((item) => item.displayLabel);

      return {
        index,
        questionId,
        question,
        answer,
        status,
        arrangedOptions,
        selectedLabels,
        correctLabels,
      };
    });
  }, [answers, attempt, questions]);

  const filterCounts = useMemo(() => {
    let wrong = 0;
    let unanswered = 0;
    for (const item of reviewItems) {
      if (item.status === 'wrong') wrong += 1;
      if (item.status === 'unanswered') unanswered += 1;
    }
    return { all: reviewItems.length, wrong, unanswered };
  }, [reviewItems]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') {
      return reviewItems;
    }
    return reviewItems.filter((item) => item.status === filter);
  }, [filter, reviewItems]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl py-8 text-sm text-slate-600 dark:text-slate-400">
        {STRINGS.resultPage.loading}
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-3">
        <h2 className="text-xl font-semibold">{STRINGS.pages.result}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{STRINGS.resultPage.notFound}</p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          {STRINGS.resultPage.backToLibrary}
        </Link>
      </div>
    );
  }

  const ratio = attempt.total > 0 ? attempt.correct / attempt.total : 0;
  const score10 = `${(ratio * 10).toFixed(1)}/10`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          {deck && (
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{deck.name}</p>
          )}
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {getModeLabel(attempt.mode)}
          </span>
        </div>
        <h2 className="mt-1 text-2xl font-bold">{STRINGS.resultPage.title}</h2>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {STRINGS.resultPage.score10Label}
            </p>
            <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">{score10}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {STRINGS.resultPage.scoreLabel}
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {attempt.correct}/{attempt.total}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {STRINGS.resultPage.accuracyLabel}
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatPercent(ratio)}
            </p>
          </div>

          {attempt.durationSec !== undefined && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {STRINGS.resultPage.durationLabel}
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                {formatDurationSeconds(attempt.durationSec)}
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to={`/deck/${attempt.deckId}`}
            className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {STRINGS.resultPage.backToDeck}
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {STRINGS.resultPage.backToLibrary}
          </Link>
        </div>
      </div>

      {reviewItems.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">
              {STRINGS.resultPage.reviewSectionTitle}
            </h3>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `${STRINGS.resultPage.filterAll} (${filterCounts.all})`],
                  ['wrong', `${STRINGS.resultPage.filterWrong} (${filterCounts.wrong})`],
                  [
                    'unanswered',
                    `${STRINGS.resultPage.filterUnanswered} (${filterCounts.unanswered})`,
                  ],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={`inline-flex min-h-11 items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    filter === key
                      ? 'bg-blue-600 text-white dark:bg-blue-500'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              {STRINGS.resultPage.noQuestionsInFilter}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredItems.map((item) => {
                const statusBadgeStyle =
                  item.status === 'correct'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : item.status === 'wrong'
                      ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

                const statusText =
                  item.status === 'correct'
                    ? `${STRINGS.studyPage.correctBadge} ${STRINGS.resultPage.statusCorrect}`
                    : item.status === 'wrong'
                      ? `${STRINGS.studyPage.wrongBadge} ${STRINGS.resultPage.statusWrong}`
                      : STRINGS.resultPage.statusUnanswered;

                if (!item.question) {
                  return (
                    <article
                      key={`${item.questionId}-${item.index}`}
                      className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                          {STRINGS.importPreview.questionPrefix} {item.index + 1}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeStyle}`}
                        >
                          {statusText}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {STRINGS.resultPage.questionDeleted}
                      </p>
                    </article>
                  );
                }

                const selectedSet = new Set(item.answer?.selectedOptionIds ?? []);
                const correctSet = new Set(item.question.correctOptionIds);

                return (
                  <article
                    key={`${item.questionId}-${item.index}`}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                        {STRINGS.importPreview.questionPrefix} {item.index + 1}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeStyle}`}
                      >
                        {statusText}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
                      {item.question.text}
                    </p>

                    <ul className="flex flex-col gap-1.5">
                      {item.arrangedOptions.map(({ option, displayLabel }) => {
                        const isCorrect = correctSet.has(option.id);
                        const isSelected = selectedSet.has(option.id);

                        let rowStyle =
                          'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200';
                        if (isCorrect) {
                          rowStyle =
                            'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-100';
                        } else if (isSelected) {
                          rowStyle =
                            'border-red-500 bg-red-50 text-red-950 dark:border-red-600 dark:bg-red-950/50 dark:text-red-100';
                        }

                        return (
                          <li
                            key={option.id}
                            className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-sm ${rowStyle}`}
                          >
                            <div className="flex items-start gap-2">
                              <span className="font-semibold">{displayLabel}.</span>
                              <span className="whitespace-pre-wrap">{option.text}</span>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold">
                              {isSelected && (
                                <span className="rounded bg-black/10 px-1.5 py-0.5 dark:bg-white/10">
                                  {STRINGS.resultPage.yourChoiceTag}
                                </span>
                              )}
                              {isCorrect && <span>{STRINGS.studyPage.correctBadge}</span>}
                              {!isCorrect && isSelected && (
                                <span>{STRINGS.studyPage.wrongBadge}</span>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <span>
                        {STRINGS.resultPage.selectedAnswerLabel}{' '}
                        <strong>
                          {item.selectedLabels.length > 0
                            ? item.selectedLabels.join(', ')
                            : STRINGS.resultPage.noneSelectedLabel}
                        </strong>
                      </span>
                      {item.correctLabels.length > 0 && (
                        <span>
                          {STRINGS.resultPage.correctAnswerLabel}{' '}
                          <strong>{item.correctLabels.join(', ')}</strong>
                        </span>
                      )}
                    </div>

                    {item.question.explanation && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/60">
                        <p className="font-semibold text-slate-700 dark:text-slate-200">
                          {STRINGS.studyPage.explanationLabel}
                        </p>
                        <p className="mt-0.5 whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                          {item.question.explanation}
                        </p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
