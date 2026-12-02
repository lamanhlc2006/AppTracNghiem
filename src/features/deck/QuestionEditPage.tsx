import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { getDeck } from '../../db/repositories/deckRepo';
import { getQuestionsByDeck, updateQuestion } from '../../db/repositories/questionRepo';
import { STRINGS } from '../../lib/strings';
import { QuestionForm, type QuestionFormSubmitData } from './QuestionForm';

export function QuestionEditPage() {
  const { id, qid } = useParams<{ id: string; qid: string }>();
  const navigate = useNavigate();

  const data = useLiveQuery(async () => {
    if (!id || !qid) {
      return { deck: undefined, question: undefined, position: 0 };
    }
    const [deck, questions] = await Promise.all([getDeck(id), getQuestionsByDeck(id)]);
    // Only accept a question that belongs to this deck; show its position (1..n), not `order`.
    const index = questions.findIndex((q) => q.id === qid);
    return { deck, question: questions[index], position: index + 1 };
  }, [id, qid]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!data) {
    return null;
  }

  if (!data.question || !id) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-3">
        <h2 className="text-xl font-semibold">{STRINGS.pages.questionEdit}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {STRINGS.questionEdit.notFound}
        </p>
        <Link
          to={id ? `/deck/${id}` : '/'}
          className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          {id ? STRINGS.questionEdit.backToDeck : STRINGS.pages.backHome}
        </Link>
      </div>
    );
  }

  const { question, deck } = data;
  const correctSet = new Set(question.correctOptionIds);

  const handleSubmit = async (form: QuestionFormSubmitData) => {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await updateQuestion(question.id, {
        text: form.text,
        options: form.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          lockPosition: opt.lockPosition,
        })),
        correctIndexes: form.correctIndexes,
        explanation: form.explanation,
      });
      navigate(`/deck/${id}`, { replace: true });
    } catch {
      setError(STRINGS.questionEdit.saveFailed);
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">{STRINGS.pages.questionEdit}</h2>
          {deck && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {deck.name} · {STRINGS.importPreview.questionPrefix} {data.position}
            </p>
          )}
        </div>
        <Link
          to={`/deck/${id}`}
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {STRINGS.questionEdit.backToDeck}
        </Link>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
        >
          {error}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <QuestionForm
          initialValue={{
            text: question.text,
            options: question.options.map((opt) => ({
              id: opt.id,
              text: opt.text,
              correct: correctSet.has(opt.id),
            })),
            explanation: question.explanation,
          }}
          submitLabel={
            submitting ? STRINGS.questionEdit.savingButton : STRINGS.questionEdit.saveButton
          }
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={() => navigate(`/deck/${id}`)}
        />
      </section>
    </div>
  );
}
