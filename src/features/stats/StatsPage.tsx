import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { listAllAttemptAnswers, listAllAttempts } from '../../db/repositories/attemptRepo';
import { listDecks } from '../../db/repositories/deckRepo';
import { getAllQuestions } from '../../db/repositories/questionRepo';
import { listAllReviewStates } from '../../db/repositories/reviewRepo';
import type { ID } from '../../db/types';
import { formatPercent } from '../../lib/format';
import { groupByDeckId } from '../../lib/groupByDeck';
import { STRINGS } from '../../lib/strings';
import { useFocusRefreshTick } from '../../lib/useFocusRefresh';
import {
  accuracy,
  boxDistribution,
  deckMastery,
  recentExams,
  studyStreak,
  todayCount,
  topWrong,
} from '../../study/stats';
import { ExamHistoryChart } from './ExamHistoryChart';
import { LeitnerBoxChart } from './LeitnerBoxChart';
import { TopWrongList } from './TopWrongList';

export function StatsPage() {
  const focusTick = useFocusRefreshTick();

  const data = useLiveQuery(async () => {
    const [decks, questions, reviewStates, attempts, answers] = await Promise.all([
      listDecks(),
      getAllQuestions(),
      listAllReviewStates(),
      listAllAttempts(),
      listAllAttemptAnswers(),
    ]);
    return { decks, questions, reviewStates, attempts, answers, now: Date.now() };
  }, [focusTick]);

  const stats = useMemo(() => {
    if (!data) {
      return null;
    }

    const deckNameById = new Map<ID, string>(data.decks.map((d) => [d.id, d.name]));
    const questionsByDeck = groupByDeckId(data.questions);
    const statesByDeck = groupByDeckId(data.reviewStates);
    const answersByDeck = groupByDeckId(data.answers);

    const studyDates = [
      ...data.answers.map((a) => a.answeredAt),
      ...data.attempts.filter((a) => a.finishedAt !== undefined).map((a) => a.finishedAt as number),
    ];

    const dist = boxDistribution(data.questions, data.reviewStates);
    const masteredCount = dist[4] + dist[5];
    const correctCount = data.answers.filter((a) => a.isCorrect).length;

    const perDeck = data.decks.map((deck) => {
      const deckQuestions = questionsByDeck.get(deck.id) ?? [];
      const deckStates = statesByDeck.get(deck.id) ?? [];
      const deckAnswers = answersByDeck.get(deck.id) ?? [];
      return {
        deck,
        questionCount: deckQuestions.length,
        mastery: deckMastery(deckQuestions, deckStates),
        accuracy: accuracy(deckAnswers),
        answeredCount: deckAnswers.length,
      };
    });

    return {
      deckNameById,
      streak: studyStreak(studyDates, data.now),
      answeredToday: todayCount(data.answers, data.now),
      overallAccuracy: accuracy(data.answers),
      correctCount,
      answeredTotal: data.answers.length,
      overallMastery: deckMastery(data.questions, data.reviewStates),
      masteredCount,
      questionTotal: data.questions.length,
      dist,
      exams: recentExams(data.attempts, 10),
      wrongItems: topWrong(data.questions, data.reviewStates, 5),
      perDeck,
    };
  }, [data]);

  const isEmpty = data && stats ? data.decks.length === 0 && data.answers.length === 0 : false;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <h2 className="text-xl font-semibold">{STRINGS.pages.stats}</h2>

      {data && stats && isEmpty && (
        <section className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-slate-300 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
          <h3 className="text-base font-semibold">{STRINGS.statsPage.emptyTitle}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {STRINGS.statsPage.emptyDescription}
          </p>
          <div className="mt-1 flex flex-wrap gap-3">
            <Link
              to="/import"
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              {STRINGS.libraryPage.importButton}
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {STRINGS.pages.backHome}
            </Link>
          </div>
        </section>
      )}

      {data && stats && !isEmpty && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {STRINGS.statsPage.streakCardLabel}
              </p>
              <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {stats.streak}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {STRINGS.statsPage.streakUnit}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {STRINGS.statsPage.todayCardLabel}
              </p>
              <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">
                {stats.answeredToday}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {STRINGS.libraryPage.questionCountUnit}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {STRINGS.statsPage.accuracyCardLabel}
              </p>
              <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {formatPercent(stats.overallAccuracy)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {stats.correctCount}/{stats.answeredTotal} {STRINGS.statsPage.answeredUnit}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {STRINGS.statsPage.masteryCardLabel}
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {formatPercent(stats.overallMastery)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {stats.masteredCount}/{stats.questionTotal} {STRINGS.libraryPage.questionCountUnit}
              </p>
            </div>
          </div>

          <LeitnerBoxChart distribution={stats.dist} />

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <ExamHistoryChart exams={stats.exams} deckNames={stats.deckNameById} />
            <TopWrongList items={stats.wrongItems} deckNames={stats.deckNameById} />
          </div>

          {stats.perDeck.length > 0 && (
            <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {STRINGS.statsPage.byDeckTitle}
              </h3>
              <ul className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
                {stats.perDeck.map((item) => (
                  <li key={item.deck.id}>
                    <Link
                      to={`/deck/${item.deck.id}`}
                      className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2.5 text-sm transition-colors hover:text-blue-600 dark:hover:text-blue-400"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{item.deck.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.questionCount} {STRINGS.libraryPage.questionCountUnit} ·{' '}
                          {item.answeredCount} {STRINGS.statsPage.answeredUnit}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-4 text-xs">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {STRINGS.libraryPage.masteryLabel}: {formatPercent(item.mastery)}
                        </span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {STRINGS.statsPage.accuracyCardLabel}: {formatPercent(item.accuracy)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
