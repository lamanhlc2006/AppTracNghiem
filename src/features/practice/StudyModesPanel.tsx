import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  closeAbandonedAttempt,
  getUnfinishedPracticeAttempt,
  startAttempt,
} from '../../db/repositories/attemptRepo';
import { getReviewStatesByDeck } from '../../db/repositories/reviewRepo';
import {
  DEFAULT_SETTINGS,
  getAllSettings,
  getSetting,
  type AppSettings,
} from '../../db/repositories/settingsRepo';
import type { Attempt, ID, Question } from '../../db/types';
import { STRINGS } from '../../lib/strings';
import { useFocusRefreshTick } from '../../lib/useFocusRefresh';
import {
  buildExamQueue,
  buildPracticeQueue,
  selectBookmarked,
  selectDueQuestions,
  selectWrongQuestions,
} from '../../study/session';
import { ExamSetupDialog, type ExamConfig } from '../exam/ExamSetupDialog';
import { createSessionSeed, launchReviewAttempt, type ReviewMode } from './reviewSession';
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

export function StudyModesPanel({ deckId, questions, counts }: StudyModesPanelProps) {
  const navigate = useNavigate();
  const setSession = useStudySessionStore((s) => s.setSession);
  const clearSession = useStudySessionStore((s) => s.clearSession);
  const focusTick = useFocusRefreshTick();

  const unfinishedPractice = useLiveQuery(() => getUnfinishedPracticeAttempt(deckId), [deckId]);
  const reviewData = useLiveQuery(async () => {
    const [reviewStates, newPerDay] = await Promise.all([
      getReviewStatesByDeck(deckId),
      getSetting('srs.newPerDay'),
    ]);
    return { reviewStates, newPerDay, now: Date.now() };
  }, [deckId, focusTick]);

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [examDialogOpen, setExamDialogOpen] = useState(false);
  const [examDefaults, setExamDefaults] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [examSubmitting, setExamSubmitting] = useState(false);
  const [examError, setExamError] = useState<string | null>(null);

  const startLockRef = useRef(false);

  const validCount = Math.max(0, counts.all - counts.needsReview);
  const reviewCounts = useMemo(() => {
    const bookmarked = selectBookmarked(questions).length;
    if (!reviewData) {
      return { wrong: 0, srs: 0, bookmark: bookmarked };
    }
    const wrong = selectWrongQuestions(questions, reviewData.reviewStates).length;
    const srs = selectDueQuestions(questions, reviewData.reviewStates, {
      now: reviewData.now,
      newPerDay: reviewData.newPerDay,
    }).length;
    return { wrong, srs, bookmark: bookmarked };
  }, [questions, reviewData]);

  const reviewModes: {
    mode: ReviewMode;
    label: string;
    count: number;
    enabledClass: string;
    badgeClass: string;
  }[] = [
    {
      mode: 'wrong',
      label: STRINGS.deckDetail.modes.wrong,
      count: reviewCounts.wrong,
      enabledClass:
        'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100 dark:hover:bg-rose-950/70',
      badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200',
    },
    {
      mode: 'srs',
      label: STRINGS.deckDetail.modes.srs,
      count: reviewCounts.srs,
      enabledClass:
        'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100 dark:hover:bg-emerald-950/70',
      badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200',
    },
    {
      mode: 'bookmark',
      label: STRINGS.deckDetail.modes.bookmark,
      count: reviewCounts.bookmark,
      enabledClass:
        'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100 dark:hover:bg-amber-950/70',
      badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200',
    },
  ];

  const startFreshPractice = async (attemptToClose?: Attempt) => {
    if (startLockRef.current || starting || validCount === 0) {
      return;
    }
    startLockRef.current = true;
    setStarting(true);
    setStartError(null);
    try {
      if (attemptToClose) {
        await closeAbandonedAttempt(attemptToClose.id);
        clearSession(attemptToClose.id);
      }

      const appSettings = await getAllSettings();
      const seed = createSessionSeed();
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
        queue,
        cursor: 0,
        seed,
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
      startLockRef.current = false;
      setStarting(false);
    }
  };

  const handleResumePractice = (attempt: Attempt) => {
    const queue = attempt.queue ?? [];
    const total = queue.length > 0 ? queue.length : attempt.total;
    const cursor = Math.min(attempt.cursor ?? 0, Math.max(0, total - 1));
    const seed = attempt.seed ?? attempt.startedAt >>> 0;
    if (queue.length > 0) {
      setSession({
        attemptId: attempt.id,
        queue,
        seed,
        cursor,
      });
    }
    navigate(`/study/${attempt.id}`);
  };

  const handleOpenExamSetup = async () => {
    if (validCount === 0 || starting || examDialogOpen) {
      return;
    }
    setExamError(null);
    try {
      const appSettings = await getAllSettings();
      setExamDefaults(appSettings);
    } catch {
      setExamDefaults(DEFAULT_SETTINGS);
    }
    setExamDialogOpen(true);
  };

  const handleStartExam = async (config: ExamConfig) => {
    if (startLockRef.current || examSubmitting || validCount === 0) {
      return;
    }
    startLockRef.current = true;
    setExamSubmitting(true);
    setExamError(null);
    try {
      const seed = createSessionSeed();
      const queue = buildExamQueue(questions, {
        count: config.count,
        shuffle: config.shuffleQuestions,
        seed,
      });
      if (queue.length === 0) {
        setExamError(STRINGS.deckDetail.practiceNoValidQuestions);
        return;
      }

      const attemptSettings: Attempt['settings'] = {
        shuffleQuestions: config.shuffleQuestions,
        shuffleOptions: config.shuffleOptions,
        count: queue.length,
      };
      if (config.timeLimitMin > 0) {
        attemptSettings.timeLimitSec = config.timeLimitMin * 60;
      }

      const attempt = await startAttempt({
        deckId,
        mode: 'exam',
        total: queue.length,
        queue,
        cursor: 0,
        seed,
        settings: attemptSettings,
      });
      setSession({
        attemptId: attempt.id,
        queue,
        seed,
        cursor: 0,
      });
      setExamDialogOpen(false);
      navigate(`/study/${attempt.id}`);
    } catch {
      setExamError(STRINGS.deckDetail.examStartFailed);
    } finally {
      startLockRef.current = false;
      setExamSubmitting(false);
    }
  };

  const handleStartReviewMode = async (mode: ReviewMode) => {
    if (startLockRef.current || starting || reviewCounts[mode] === 0) {
      return;
    }
    startLockRef.current = true;
    setStarting(true);
    setStartError(null);
    try {
      const states = reviewData?.reviewStates ?? (await getReviewStatesByDeck(deckId));
      const attempt = await launchReviewAttempt({
        deckId,
        mode,
        questions,
        reviewStates: states,
      });
      if (!attempt) {
        setStartError(STRINGS.deckDetail.reviewStartFailed);
        return;
      }
      navigate(`/study/${attempt.id}`);
    } catch {
      setStartError(STRINGS.deckDetail.reviewStartFailed);
    } finally {
      startLockRef.current = false;
      setStarting(false);
    }
  };

  const unfinishedQueueLength = unfinishedPractice?.queue?.length ?? unfinishedPractice?.total ?? 0;
  const resumePosition = unfinishedPractice
    ? Math.min((unfinishedPractice.cursor ?? 0) + 1, Math.max(1, unfinishedQueueLength))
    : 1;

  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
        {STRINGS.deckDetail.studyModesTitle}
      </h3>

      {unfinishedPractice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-900 dark:bg-blue-950/30">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold tracking-wide text-blue-700 uppercase dark:text-blue-300">
              {STRINGS.deckDetail.modes.practice}
            </span>
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
              {STRINGS.deckDetail.modes.practice}: {resumePosition}/{unfinishedQueueLength}{' '}
              {STRINGS.deckDetail.practiceValidUnit}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={starting}
              onClick={() => handleResumePractice(unfinishedPractice)}
              className="inline-flex min-h-11 items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {STRINGS.deckDetail.practiceResumePrefix} {resumePosition}/{unfinishedQueueLength})
            </button>
            <button
              type="button"
              disabled={validCount === 0 || starting}
              onClick={() => void startFreshPractice(unfinishedPractice)}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {STRINGS.deckDetail.practiceRestartButton}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {!unfinishedPractice && (
          <button
            type="button"
            onClick={() => void startFreshPractice()}
            disabled={validCount === 0 || starting}
            className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
          >
            <span>{STRINGS.deckDetail.modes.practice}</span>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-medium">
              {validCount} {STRINGS.deckDetail.practiceValidUnit}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleOpenExamSetup()}
          disabled={validCount === 0 || starting}
          className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-900 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100 dark:hover:bg-indigo-950/70 dark:disabled:border-slate-800 dark:disabled:bg-slate-900/60 dark:disabled:text-slate-400"
        >
          <span>{STRINGS.deckDetail.modes.exam}</span>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200">
            {STRINGS.deckDetail.examSubtitle}
          </span>
        </button>

        {reviewModes.map(({ mode, label, count, enabledClass, badgeClass }) => {
          const isDisabled = count === 0 || starting;
          return (
            <button
              key={mode}
              type="button"
              disabled={isDisabled}
              onClick={() => void handleStartReviewMode(mode)}
              className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:font-medium disabled:text-slate-500 dark:disabled:border-slate-800 dark:disabled:bg-slate-900/60 dark:disabled:text-slate-400 ${enabledClass}`}
            >
              <span>{label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  count === 0
                    ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    : badgeClass
                }`}
              >
                {count} {STRINGS.deckDetail.practiceValidUnit}
              </span>
            </button>
          );
        })}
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

      <ExamSetupDialog
        open={examDialogOpen}
        maxQuestions={validCount}
        defaultCount={examDefaults['exam.defaultCount']}
        defaultTimeMin={examDefaults['exam.defaultTimeMin']}
        defaultShuffleQuestions={examDefaults.shuffleQuestions}
        defaultShuffleOptions={examDefaults.shuffleOptions}
        submitting={examSubmitting}
        error={examError}
        onConfirm={(config) => void handleStartExam(config)}
        onCancel={() => {
          if (!examSubmitting) {
            setExamDialogOpen(false);
          }
        }}
      />
    </section>
  );
}
