import { useEffect } from 'react';
import type { Deck, ID } from '../../db/types';
import { useBackHandler } from '../../lib/platform';
import { STRINGS } from '../../lib/strings';

export interface DueDeckItem {
  deck: Deck;
  dueCount: number;
}

export interface DueTodayModalProps {
  open: boolean;
  items: readonly DueDeckItem[];
  launchingDeckId: ID | null;
  error: string | null;
  onSelectDeck: (deckId: ID) => void;
  onClose: () => void;
}

export function DueTodayModal({
  open,
  items,
  launchingDeckId,
  error,
  onSelectDeck,
  onClose,
}: DueTodayModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && launchingDeckId === null) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [launchingDeckId, onClose, open]);

  useBackHandler(open, () => {
    if (launchingDeckId === null) {
      onClose();
    }
    return true;
  });

  if (!open) {
    return null;
  }

  return (
    <div
      className="safe-area-modal fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={() => {
        if (launchingDeckId === null) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="due-today-modal-title"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="due-today-modal-title" className="text-lg font-semibold">
          {STRINGS.libraryPage.dueModalTitle}
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {STRINGS.libraryPage.dueModalSubtitle}
        </p>

        <ul className="mt-4 flex max-h-80 flex-col gap-2 overflow-y-auto">
          {items.map(({ deck, dueCount }) => {
            const busy = launchingDeckId !== null;
            return (
              <li key={deck.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onSelectDeck(deck.id)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-sm font-medium text-slate-900 transition hover:border-blue-400 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-blue-500 dark:hover:bg-slate-700"
                >
                  <span className="truncate">{deck.name}</span>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                    {dueCount} {STRINGS.libraryPage.questionCountUnit}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            disabled={launchingDeckId !== null}
            onClick={onClose}
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {STRINGS.libraryPage.dueModalClose}
          </button>
        </div>
      </div>
    </div>
  );
}
