import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getAttempt } from '../../db/repositories/attemptRepo';
import { getDeck } from '../../db/repositories/deckRepo';
import type { Attempt, Deck } from '../../db/types';
import { formatPercent } from '../../lib/format';
import { STRINGS } from '../../lib/strings';

function formatDurationSeconds(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function ResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState<Attempt | undefined>(undefined);
  const [deck, setDeck] = useState<Deck | undefined>(undefined);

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
      if (loadedAttempt) {
        const loadedDeck = await getDeck(loadedAttempt.deckId);
        if (active) {
          setDeck(loadedDeck);
        }
      }
      if (active) {
        setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [attemptId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl py-8 text-sm text-slate-600 dark:text-slate-400">
        {STRINGS.resultPage.loading}
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-start gap-3">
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

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {deck && (
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{deck.name}</p>
        )}
        <h2 className="mt-1 text-2xl font-bold">{STRINGS.resultPage.title}</h2>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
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
            <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">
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
    </div>
  );
}
