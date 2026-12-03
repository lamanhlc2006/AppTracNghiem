import { Link } from 'react-router';
import type { ID } from '../../db/types';
import { STRINGS } from '../../lib/strings';
import type { TopWrongItem } from '../../study/stats';

export interface TopWrongListProps {
  items: readonly TopWrongItem[];
  deckNames?: ReadonlyMap<ID, string>;
}

export function TopWrongList({ items, deckNames }: TopWrongListProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
        {STRINGS.statsPage.topWrongTitle}
      </h4>

      {items.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {STRINGS.statsPage.topWrongEmpty}
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800">
          {items.map(({ question, timesWrong, timesSeen }) => {
            const deckName = deckNames?.get(question.deckId);
            return (
              <li
                key={question.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                    {question.text}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {deckName ? `${deckName} · ` : ''}
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      {STRINGS.statsPage.wrongTimesPrefix} {timesWrong}/{timesSeen}{' '}
                      {STRINGS.statsPage.wrongTimesUnit}
                    </span>
                  </p>
                </div>

                <Link
                  to={`/deck/${question.deckId}/question/${question.id}`}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {STRINGS.statsPage.editQuestionLink}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
