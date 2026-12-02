import { useState } from 'react';
import { useNavigate } from 'react-router';
import { startAttempt } from '../../db/repositories/attemptRepo';
import { getAllSettings } from '../../db/repositories/settingsRepo';
import type { ID, Question } from '../../db/types';
import { STRINGS } from '../../lib/strings';
import { buildPracticeQueue } from '../../study/session';
import { useStudySessionStore } from './studySessionStore';

export interface StudyModesPanelProps {
  deckId: ID;
  questions: readonly Question[];
  counts: {
    all: number;
    bookmarked: number;
    needsReview: number;
  };
}

function createRandomSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

export function StudyModesPanel({ deckId, questions, counts }: StudyModesPanelProps) {
  const navigate = useNavigate();
  const setSession = useStudySessionStore((s) => s.setSession);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const validCount = Math.max(0, counts.all - counts.needsReview);
  const disabledModes = [
    STRINGS.deckDetail.modes.exam,
    STRINGS.deckDetail.modes.wrong,
    STRINGS.deckDetail.modes.srs,
    STRINGS.deckDetail.modes.bookmark,
  ];

  const handleStartPractice = async () => {
    if (starting || validCount === 0) {
      return;
    }
    setStarting(true);
    setStartError(null);
    try {
      const appSettings = await getAllSettings();
      const seed = createRandomSeed();
      const queue = buildPracticeQueue(questions, {
        shuffle: appSettings.shuffleQuestions,
        seed,
      });
      if (queue.length === 0) {
        setStartError(STRINGS.deckDetail.practiceNoValidQuestions);
        return;
      }

      const attempt = await startAttempt({
        deckId,
        mode: 'practice',
        total: queue.length,
        settings: {
          shuffleQuestions: appSettings.shuffleQuestions,
          shuffleOptions: appSettings.shuffleOptions,
        },
      });
      setSession({
        attemptId: attempt.id,
        queue,
        seed,
        cursor: 0,
      });
      navigate(`/study/${attempt.id}`);
    } catch {
      setStartError(STRINGS.deckDetail.practiceStartFailed);
    } finally {
      setStarting(false);
    }
  };

  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
        {STRINGS.deckDetail.studyModesTitle}
      </h3>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <button
          type="button"
          onClick={() => void handleStartPractice()}
          disabled={validCount === 0 || starting}
          className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
        >
          <span>{STRINGS.deckDetail.modes.practice}</span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-medium">
            {validCount} {STRINGS.deckDetail.practiceValidUnit}
          </span>
        </button>

        {disabledModes.map((modeLabel) => (
          <button
            key={modeLabel}
            type="button"
            disabled
            className="flex min-h-11 cursor-not-allowed items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400"
          >
            <span>{modeLabel}</span>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs dark:bg-slate-800">
              {STRINGS.deckDetail.comingSoon}
            </span>
          </button>
        ))}
      </div>

      {counts.needsReview > 0 && (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          {STRINGS.deckDetail.practiceExcludedPrefix} {counts.needsReview}{' '}
          {STRINGS.deckDetail.practiceExcludedSuffix}
        </p>
      )}
      {validCount === 0 && counts.all > 0 && (
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {STRINGS.deckDetail.practiceNoValidQuestions}
        </p>
      )}
      {startError && (
        <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {startError}
        </p>
      )}
    </section>
  );
}
