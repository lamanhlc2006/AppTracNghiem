import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { listDecks } from '../../db/repositories/deckRepo';
import { formatDate } from '../../lib/date';
import { formatPercent } from '../../lib/format';
import { STRINGS } from '../../lib/strings';

export function LibraryPage() {
  const decks = useLiveQuery(() => listDecks(), []);

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{STRINGS.pages.library}</h2>
        <Link
          to="/import"
          className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
        >
          {STRINGS.libraryPage.importButton}
        </Link>
      </div>

      {decks && decks.length === 0 && (
        <section className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-slate-300 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
          <h3 className="text-base font-semibold">{STRINGS.libraryPage.emptyTitle}</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {STRINGS.libraryPage.emptyDescription}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <Link
              to="/import"
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              {STRINGS.libraryPage.importButton}
            </Link>
            <Link
              to="/settings"
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {STRINGS.libraryPage.formatHelpLink}
            </Link>
          </div>
        </section>
      )}

      {decks && decks.length > 0 && (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {decks.map((deck) => (
            <li key={deck.id}>
              <Link
                to={`/deck/${deck.id}`}
                className="flex min-h-11 flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {deck.name}
                  </h3>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {deck.questionCount} {STRINGS.libraryPage.questionCountUnit}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span>
                    {STRINGS.libraryPage.masteryLabel}: {formatPercent(0)}
                  </span>
                  <span>
                    {STRINGS.libraryPage.lastStudiedLabel}:{' '}
                    {deck.lastStudiedAt !== undefined
                      ? formatDate(deck.lastStudiedAt)
                      : STRINGS.libraryPage.neverStudied}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
