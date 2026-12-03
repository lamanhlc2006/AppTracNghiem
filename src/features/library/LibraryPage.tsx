import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { listDecks } from '../../db/repositories/deckRepo';
import { getAllQuestions } from '../../db/repositories/questionRepo';
import { listAllReviewStates } from '../../db/repositories/reviewRepo';
import { getSetting } from '../../db/repositories/settingsRepo';
import type { Deck, ID, Question, ReviewState } from '../../db/types';
import { formatDate } from '../../lib/date';
import { formatPercent } from '../../lib/format';
import { STRINGS } from '../../lib/strings';
import { useFocusRefreshTick } from '../../lib/useFocusRefresh';
import { selectDueQuestions } from '../../study/session';
import { launchReviewAttempt } from '../practice/reviewSession';
import { DueTodayModal } from './DueTodayModal';

interface DueDeckEntry {
  deck: Deck;
  dueCount: number;
  questions: Question[];
  reviewStates: ReviewState[];
}

export function LibraryPage() {
  const navigate = useNavigate();
  const focusTick = useFocusRefreshTick();

  const data = useLiveQuery(async () => {
    const [decks, questions, reviewStates, newPerDay] = await Promise.all([
      listDecks(),
      getAllQuestions(),
      listAllReviewStates(),
      getSetting('srs.newPerDay'),
    ]);
    return { decks, questions, reviewStates, newPerDay, now: Date.now() };
  }, [focusTick]);

  const [dueModalOpen, setDueModalOpen] = useState(false);
  const [launchingDeckId, setLaunchingDeckId] = useState<ID | null>(null);
  const [dueModalError, setDueModalError] = useState<string | null>(null);
  const launchLockRef = useRef(false);

  const dueSummary = useMemo(() => {
    if (!data) {
      return { totalDue: 0, dueDecks: [] as DueDeckEntry[] };
    }
    const questionsByDeck = new Map<ID, Question[]>();
    for (const q of data.questions) {
      const list = questionsByDeck.get(q.deckId);
      if (list) {
        list.push(q);
      } else {
        questionsByDeck.set(q.deckId, [q]);
      }
    }

    const statesByDeck = new Map<ID, ReviewState[]>();
    for (const s of data.reviewStates) {
      const list = statesByDeck.get(s.deckId);
      if (list) {
        list.push(s);
      } else {
        statesByDeck.set(s.deckId, [s]);
      }
    }

    let totalDue = 0;
    const dueDecks: DueDeckEntry[] = [];
    for (const deck of data.decks) {
      const deckQuestions = questionsByDeck.get(deck.id) ?? [];
      const deckStates = statesByDeck.get(deck.id) ?? [];
      const dueIds = selectDueQuestions(deckQuestions, deckStates, {
        now: data.now,
        newPerDay: data.newPerDay,
      });
      totalDue += dueIds.length;
      if (dueIds.length > 0) {
        dueDecks.push({
          deck,
          dueCount: dueIds.length,
          questions: deckQuestions,
          reviewStates: deckStates,
        });
      }
    }

    return { totalDue, dueDecks };
  }, [data]);

  const handleSelectDueDeck = async (deckId: ID) => {
    if (launchLockRef.current) {
      return;
    }
    const entry = dueSummary.dueDecks.find((item) => item.deck.id === deckId);
    if (!entry) {
      return;
    }

    launchLockRef.current = true;
    setLaunchingDeckId(deckId);
    setDueModalError(null);
    try {
      const attempt = await launchReviewAttempt({
        deckId: entry.deck.id,
        mode: 'srs',
        questions: entry.questions,
        reviewStates: entry.reviewStates,
        now: data?.now,
      });
      if (!attempt) {
        setDueModalError(STRINGS.libraryPage.dueModalStartFailed);
        return;
      }
      setDueModalOpen(false);
      navigate(`/study/${attempt.id}`);
    } catch {
      setDueModalError(STRINGS.libraryPage.dueModalStartFailed);
    } finally {
      launchLockRef.current = false;
      setLaunchingDeckId(null);
    }
  };

  const decks = data?.decks;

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
        <>
          <button
            type="button"
            disabled={dueSummary.totalDue === 0}
            onClick={() => {
              setDueModalError(null);
              setDueModalOpen(true);
            }}
            className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border p-4 text-left shadow-xs transition ${
              dueSummary.totalDue > 0
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950 hover:border-emerald-400 hover:bg-emerald-100/80 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/70'
                : 'cursor-default border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <div className="flex flex-col gap-0.5">
              <span className="text-base font-semibold">
                {STRINGS.libraryPage.dueTodayLabel}: {dueSummary.totalDue}{' '}
                {STRINGS.libraryPage.questionCountUnit}
              </span>
              <span
                className={`text-xs ${
                  dueSummary.totalDue > 0
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {dueSummary.totalDue > 0
                  ? STRINGS.libraryPage.dueTodayActiveHint
                  : STRINGS.libraryPage.dueTodayDoneHint}
              </span>
            </div>
            {dueSummary.totalDue > 0 && (
              <span className="shrink-0 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white dark:bg-emerald-500">
                {STRINGS.deckDetail.modes.srs}
              </span>
            )}
          </button>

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
        </>
      )}

      <DueTodayModal
        open={dueModalOpen}
        items={dueSummary.dueDecks}
        launchingDeckId={launchingDeckId}
        error={dueModalError}
        onSelectDeck={(deckId) => void handleSelectDueDeck(deckId)}
        onClose={() => setDueModalOpen(false)}
      />
    </div>
  );
}
