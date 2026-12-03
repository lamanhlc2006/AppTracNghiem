import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { exportDeck } from '../../db/backup';
import { deleteDeck, getDeck, renameDeck } from '../../db/repositories/deckRepo';
import {
  addQuestion,
  deleteQuestion,
  getQuestionsByDeck,
  toggleQuestionBookmark,
} from '../../db/repositories/questionRepo';
import { formatDate } from '../../lib/date';
import { stripDiacritics } from '../../lib/format';
import { formatDeckExportFileName, saveFile } from '../../lib/platform/saveFile';
import { STRINGS } from '../../lib/strings';
import { StudyModesPanel } from '../practice/StudyModesPanel';
import { DeckStatsSection } from './DeckStatsSection';
import { QuestionForm, type QuestionFormSubmitData } from './QuestionForm';

type QuestionFilter = 'all' | 'bookmarked' | 'needsReview';

const LABELS = 'ABCDEFGH';
const PAGE_SIZE = 50;

export function DeckDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const data = useLiveQuery(async () => {
    if (!id) {
      return { deck: undefined, questions: [] };
    }
    const [deck, questions] = await Promise.all([getDeck(id), getQuestionsByDeck(id)]);
    return { deck, questions };
  }, [id]);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<QuestionFilter>('all');
  const [page, setPage] = useState(1);

  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [addingQuestion, setAddingQuestion] = useState(false);
  const [confirmDeleteDeck, setConfirmDeleteDeck] = useState(false);
  const [deletingDeckRedirect, setDeletingDeckRedirect] = useState(false);
  const [questionToDelete, setQuestionToDelete] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [exportingDeck, setExportingDeck] = useState(false);
  const exportLockRef = useRef(false);

  const counts = useMemo(() => {
    const questions = data?.questions ?? [];
    let bookmarked = 0;
    let needsReview = 0;
    for (const q of questions) {
      if (q.bookmarked === 1) bookmarked += 1;
      if (q.needsReview === 1) needsReview += 1;
    }
    return { all: questions.length, bookmarked, needsReview };
  }, [data?.questions]);

  // Display number = position in the deck (1..n), so deleting a question leaves no gap.
  // `order` keeps the original document order and is only used for sorting.
  const positionById = useMemo(() => {
    const map = new Map<string, number>();
    (data?.questions ?? []).forEach((q, idx) => map.set(q.id, idx + 1));
    return map;
  }, [data?.questions]);

  const filteredQuestions = useMemo(() => {
    const questions = data?.questions ?? [];
    const query = stripDiacritics(search.trim());

    return questions.filter((q) => {
      if (filter === 'bookmarked' && q.bookmarked !== 1) return false;
      if (filter === 'needsReview' && q.needsReview !== 1) return false;
      if (!query) return true;
      if (stripDiacritics(q.text).includes(query)) return true;
      return q.options.some((o) => stripDiacritics(o.text).includes(query));
    });
  }, [data?.questions, filter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedQuestions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [filteredQuestions, safePage]);

  if (deletingDeckRedirect) {
    return null;
  }

  if (!data) {
    return null;
  }

  if (!data.deck) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-3">
        <h2 className="text-xl font-semibold">{STRINGS.pages.deckDetail}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{STRINGS.deckDetail.notFound}</p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          {STRINGS.pages.backHome}
        </Link>
      </div>
    );
  }

  const { deck } = data;

  const handleStartRename = () => {
    setRenameValue(deck.name);
    setRenaming(true);
  };

  const handleConfirmRename = async () => {
    const trimmed = renameValue.trim();
    if (trimmed) {
      await renameDeck(deck.id, trimmed);
    }
    setRenaming(false);
  };

  const handleDeleteDeck = async () => {
    setConfirmDeleteDeck(false);
    setActionError(null);
    setDeletingDeckRedirect(true);
    try {
      await deleteDeck(deck.id);
      navigate('/', { replace: true });
    } catch {
      setDeletingDeckRedirect(false);
      setActionError(STRINGS.deckDetail.deleteDeckFailed);
    }
  };

  const handleAddQuestion = async (form: QuestionFormSubmitData) => {
    if (addingQuestion) return;
    setAddingQuestion(true);
    setActionError(null);
    try {
      await addQuestion(deck.id, {
        text: form.text,
        options: form.options.map((opt) => ({
          text: opt.text,
          lockPosition: opt.lockPosition,
        })),
        correctIndexes: form.correctIndexes,
        explanation: form.explanation,
      });
      setShowAddForm(false);
    } catch {
      setActionError(STRINGS.deckDetail.addQuestionFailed);
    } finally {
      setAddingQuestion(false);
    }
  };

  const handleConfirmDeleteQuestion = async () => {
    if (!questionToDelete) return;
    const target = questionToDelete;
    setQuestionToDelete(null);
    await deleteQuestion(target);
  };

  const handleExportDeck = async () => {
    if (exportLockRef.current || exportingDeck) return;
    exportLockRef.current = true;
    setExportingDeck(true);
    setActionError(null);
    try {
      const payload = await exportDeck(deck.id);
      await saveFile(
        formatDeckExportFileName(deck.name, payload.exportedAt),
        JSON.stringify(payload, null, 2),
        'application/json',
      );
    } catch {
      setActionError(STRINGS.deckDetail.exportDeckFailed);
    } finally {
      exportLockRef.current = false;
      setExportingDeck(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {renaming ? (
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <input
              type="text"
              aria-label={STRINGS.deckDetail.renameLabel}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => void handleConfirmRename()}
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {STRINGS.deckDetail.renameSaveButton}
            </button>
            <button
              type="button"
              onClick={() => setRenaming(false)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {STRINGS.importPreview.cancelButton}
            </button>
          </div>
        ) : (
          <h2 className="text-xl font-semibold">{deck.name}</h2>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {!renaming && (
            <button
              type="button"
              onClick={handleStartRename}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {STRINGS.deckDetail.renameButton}
            </button>
          )}
          <button
            type="button"
            disabled={exportingDeck}
            onClick={() => void handleExportDeck()}
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {exportingDeck
              ? STRINGS.deckDetail.exportingDeckButton
              : STRINGS.deckDetail.exportDeckButton}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteDeck(true)}
            className="inline-flex min-h-11 items-center rounded-lg border border-red-300 px-3 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
          >
            {STRINGS.deckDetail.deleteDeckButton}
          </button>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {STRINGS.pages.backHome}
          </Link>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {actionError}
        </p>
      )}

      <section className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-slate-700 dark:text-slate-300">
          <span>
            <strong>{deck.questionCount}</strong> {STRINGS.libraryPage.questionCountUnit}
          </span>
          <span>
            {STRINGS.libraryPage.lastStudiedLabel}:{' '}
            {deck.lastStudiedAt !== undefined
              ? formatDate(deck.lastStudiedAt)
              : STRINGS.libraryPage.neverStudied}
          </span>
          {deck.sourceFileName && (
            <span>
              {STRINGS.deckDetail.sourceFileLabel}: {deck.sourceFileName}
            </span>
          )}
        </div>
      </section>

      <StudyModesPanel deckId={deck.id} questions={data.questions} counts={counts} />

      <DeckStatsSection deckId={deck.id} questions={data.questions} />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
          >
            {STRINGS.deckDetail.addQuestionButton}
          </button>
        </div>

        {showAddForm && (
          <div className="rounded-xl border border-blue-200 bg-white p-4 dark:border-blue-900 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-semibold">{STRINGS.deckDetail.addQuestionTitle}</h3>
            <QuestionForm
              initialValue={{
                text: '',
                options: [
                  { text: '', correct: false },
                  { text: '', correct: false },
                  { text: '', correct: false },
                  { text: '', correct: false },
                ],
              }}
              submitLabel={STRINGS.questionEdit.saveButton}
              submitting={addingQuestion}
              onSubmit={handleAddQuestion}
              onCancel={() => setShowAddForm(false)}
            />
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="search"
            value={search}
            aria-label={STRINGS.deckDetail.searchAriaLabel}
            placeholder={STRINGS.deckDetail.searchPlaceholder}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `${STRINGS.deckDetail.filterAll} (${counts.all})`],
                ['bookmarked', `${STRINGS.deckDetail.filterBookmarked} (${counts.bookmarked})`],
                ['needsReview', `${STRINGS.deckDetail.filterNeedsReview} (${counts.needsReview})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFilter(key);
                  setPage(1);
                }}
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

        {pagedQuestions.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            {STRINGS.deckDetail.noQuestionsMatch}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {pagedQuestions.map((q) => {
              const correctSet = new Set(q.correctOptionIds);
              const isBookmarked = q.bookmarked === 1;
              return (
                <li
                  key={q.id}
                  className={`flex flex-col gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 ${
                    q.needsReview === 1
                      ? 'border-amber-400 dark:border-amber-600'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                        {STRINGS.importPreview.questionPrefix} {positionById.get(q.id)}
                      </span>
                      {q.type === 'multi' && (
                        <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                          {STRINGS.importPreview.multiBadge}
                        </span>
                      )}
                      {q.needsReview === 1 && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                          {STRINGS.importPreview.needsReviewBadge}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-pressed={isBookmarked}
                        aria-label={
                          isBookmarked
                            ? STRINGS.deckDetail.bookmarkRemoveAria
                            : STRINGS.deckDetail.bookmarkAddAria
                        }
                        onClick={() => void toggleQuestionBookmark(q.id)}
                        className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border text-base transition-colors ${
                          isBookmarked
                            ? 'border-amber-400 bg-amber-50 text-amber-600 dark:border-amber-500 dark:bg-amber-950/40 dark:text-amber-300'
                            : 'border-slate-300 bg-white text-slate-400 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {isBookmarked ? '★' : '☆'}
                      </button>
                      <Link
                        to={`/deck/${deck.id}/question/${q.id}`}
                        className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        {STRINGS.deckDetail.editQuestionLink}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setQuestionToDelete(q.id)}
                        className="inline-flex min-h-11 items-center rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                      >
                        {STRINGS.deckDetail.deleteQuestionButton}
                      </button>
                    </div>
                  </div>

                  <p className="whitespace-pre-line text-sm font-medium">{q.text}</p>

                  <ul className="flex flex-col gap-1.5">
                    {q.options.map((opt, idx) => {
                      const isCorrect = correctSet.has(opt.id);
                      const label = LABELS[idx] ?? String(idx + 1);
                      return (
                        <li
                          key={opt.id}
                          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                            isCorrect
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-100'
                              : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                          }`}
                        >
                          <span className="font-semibold">{label}.</span>
                          <span className="flex-1 whitespace-pre-line">{opt.text}</span>
                          {isCorrect && (
                            <span
                              aria-label={STRINGS.importPreview.correctBadgeAria}
                              className="font-bold text-emerald-600"
                            >
                              ✓
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>

                  {q.explanation && (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                      <span className="font-semibold">
                        {STRINGS.importPreview.explanationLabel}:{' '}
                      </span>
                      {q.explanation}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700"
            >
              {STRINGS.deckDetail.prevPage}
            </button>
            <span className="text-sm text-slate-600 dark:text-slate-300">
              {STRINGS.deckDetail.pageInfo} {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700"
            >
              {STRINGS.deckDetail.nextPage}
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmDeleteDeck}
        title={STRINGS.deckDetail.deleteDeckConfirmTitle}
        message={STRINGS.deckDetail.deleteDeckConfirmMessage}
        confirmLabel={STRINGS.deckDetail.deleteDeckConfirmAction}
        danger
        onConfirm={() => void handleDeleteDeck()}
        onCancel={() => setConfirmDeleteDeck(false)}
      />

      <ConfirmDialog
        open={questionToDelete !== null}
        title={STRINGS.deckDetail.deleteQuestionConfirmTitle}
        message={STRINGS.deckDetail.deleteQuestionConfirmMessage}
        confirmLabel={STRINGS.deckDetail.deleteQuestionConfirmAction}
        danger
        onConfirm={() => void handleConfirmDeleteQuestion()}
        onCancel={() => setQuestionToDelete(null)}
      />
    </div>
  );
}
