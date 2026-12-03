import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { listAnswersByDeck, listAttemptsByDeck } from '../../db/repositories/attemptRepo';
import { getReviewStatesByDeck } from '../../db/repositories/reviewRepo';
import type { ID, Question } from '../../db/types';
import { formatPercent } from '../../lib/format';
import { STRINGS } from '../../lib/strings';
import { accuracy, boxDistribution, deckMastery, recentExams, topWrong } from '../../study/stats';
import { ExamHistoryChart } from '../stats/ExamHistoryChart';
import { LeitnerBoxChart } from '../stats/LeitnerBoxChart';
import { TopWrongList } from '../stats/TopWrongList';

export interface DeckStatsSectionProps {
  deckId: ID;
  questions: readonly Question[];
}

export function DeckStatsSection({ deckId, questions }: DeckStatsSectionProps) {
  const data = useLiveQuery(async () => {
    const [reviewStates, attempts, answers] = await Promise.all([
      getReviewStatesByDeck(deckId),
      listAttemptsByDeck(deckId),
      listAnswersByDeck(deckId),
    ]);
    return { reviewStates, attempts, answers };
  }, [deckId]);

  const stats = useMemo(() => {
    const reviewStates = data?.reviewStates ?? [];
    const attempts = data?.attempts ?? [];
    const answers = data?.answers ?? [];

    const mastery = deckMastery(questions, reviewStates);
    const acc = accuracy(answers);
    const correctCount = answers.filter((a) => a.isCorrect).length;
    const dist = boxDistribution(questions, reviewStates);
    const exams = recentExams(attempts, 10);
    const wrongItems = topWrong(questions, reviewStates, 5);
    const masteredCount = dist[4] + dist[5];

    return {
      mastery,
      masteredCount,
      acc,
      correctCount,
      answeredCount: answers.length,
      dist,
      exams,
      wrongItems,
    };
  }, [data, questions]);

  if (!data) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
        {STRINGS.statsPage.deckStatsTitle}
      </h3>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {STRINGS.libraryPage.masteryLabel}
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatPercent(stats.mastery)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {stats.masteredCount}/{questions.length} {STRINGS.libraryPage.questionCountUnit} (
            {STRINGS.statsPage.masteryHint})
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {STRINGS.statsPage.accuracyCardLabel}
          </p>
          <p className="mt-1 text-xl font-bold text-blue-600 dark:text-blue-400">
            {formatPercent(stats.acc)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {stats.correctCount}/{stats.answeredCount} {STRINGS.statsPage.answeredUnit}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-3.5 sm:col-span-1 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {STRINGS.statsPage.recentExamsTitle}
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
            {stats.exams.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {stats.exams[0]
              ? `${stats.exams[0].score10.toFixed(1)}/10 ${STRINGS.statsPage.scoreUnit}`
              : STRINGS.statsPage.recentExamsEmpty}
          </p>
        </div>
      </div>

      <LeitnerBoxChart distribution={stats.dist} />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <ExamHistoryChart exams={stats.exams} />
        <TopWrongList items={stats.wrongItems} />
      </div>
    </section>
  );
}
