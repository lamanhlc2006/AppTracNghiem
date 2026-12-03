import { Link } from 'react-router';
import type { ID } from '../../db/types';
import { formatDate } from '../../lib/date';
import { formatPercent } from '../../lib/format';
import { STRINGS } from '../../lib/strings';
import type { RecentExamItem } from '../../study/stats';

export interface ExamHistoryChartProps {
  exams: readonly RecentExamItem[];
  deckNames?: ReadonlyMap<ID, string>;
}

export function ExamHistoryChart({ exams, deckNames }: ExamHistoryChartProps) {
  const chronological = [...exams].reverse();

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
        {STRINGS.statsPage.recentExamsTitle}
      </h4>

      {exams.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {STRINGS.statsPage.recentExamsEmpty}
        </p>
      ) : (
        <>
          <div
            role="img"
            aria-label={`${STRINGS.statsPage.recentExamsTitle}: ${exams.length}`}
            className="flex h-28 items-end gap-2 pt-2"
          >
            {chronological.map((exam, idx) => {
              const heightPct = Math.max(8, Math.round((exam.score10 / 10) * 100));
              const barColor =
                exam.score10 >= 8
                  ? 'bg-emerald-500 dark:bg-emerald-400'
                  : exam.score10 >= 5
                    ? 'bg-blue-500 dark:bg-blue-400'
                    : 'bg-rose-500 dark:bg-rose-400';

              return (
                <div
                  key={exam.attemptId}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                >
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    {exam.score10.toFixed(1)}
                  </span>
                  <div className="flex h-18 w-full items-end rounded-md bg-slate-100 p-0.5 dark:bg-slate-800/80">
                    <div
                      className={`w-full rounded-sm ${barColor}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">#{idx + 1}</span>
                </div>
              );
            })}
          </div>

          <ul className="flex flex-col divide-y divide-slate-100 border-t border-slate-100 pt-1 dark:divide-slate-800 dark:border-slate-800">
            {exams.map((exam) => {
              const deckName = deckNames?.get(exam.deckId);
              return (
                <li
                  key={exam.attemptId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    {deckName && (
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {deckName}
                      </span>
                    )}
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatDate(exam.finishedAt)} · {exam.correct}/{exam.total} (
                      {formatPercent(exam.ratio)})
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-blue-700 dark:text-blue-300">
                      {exam.score10.toFixed(1)}/10
                    </span>
                    <Link
                      to={`/result/${exam.attemptId}`}
                      className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {STRINGS.statsPage.viewResultLink}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
