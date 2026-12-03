import { STRINGS } from '../../lib/strings';
import type { BoxDistribution } from '../../study/stats';

export interface LeitnerBoxChartProps {
  distribution: BoxDistribution;
}

const BOX_STYLES: { box: 1 | 2 | 3 | 4 | 5; barClass: string }[] = [
  { box: 1, barClass: 'bg-rose-500 dark:bg-rose-400' },
  { box: 2, barClass: 'bg-amber-500 dark:bg-amber-400' },
  { box: 3, barClass: 'bg-blue-500 dark:bg-blue-400' },
  { box: 4, barClass: 'bg-emerald-500 dark:bg-emerald-400' },
  { box: 5, barClass: 'bg-teal-600 dark:bg-teal-400' },
];

export function LeitnerBoxChart({ distribution }: LeitnerBoxChartProps) {
  const maxCount = Math.max(
    1,
    distribution[1],
    distribution[2],
    distribution[3],
    distribution[4],
    distribution[5],
  );

  const summaryLabel = `${STRINGS.statsPage.boxDistributionTitle}: ${BOX_STYLES.map(
    ({ box }) => `${STRINGS.statsPage.boxLabelPrefix} ${box} ${distribution[box]}`,
  ).join(', ')}`;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          {STRINGS.statsPage.boxDistributionTitle}
        </h4>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {STRINGS.statsPage.unseenBoxLabel}: {distribution.unseen}{' '}
          {STRINGS.libraryPage.questionCountUnit}
        </span>
      </div>

      <div role="img" aria-label={summaryLabel} className="grid grid-cols-5 items-end gap-2.5 pt-2">
        {BOX_STYLES.map(({ box, barClass }) => {
          const count = distribution[box];
          const heightPct = count > 0 ? Math.max(10, Math.round((count / maxCount) * 100)) : 0;
          return (
            <div key={box} className="flex flex-col items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {count}
              </span>
              <div className="flex h-24 w-full items-end justify-center rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
                <div
                  className={`w-full rounded-md transition-all ${count > 0 ? barClass : 'bg-transparent'}`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                {STRINGS.statsPage.boxLabelPrefix} {box}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
