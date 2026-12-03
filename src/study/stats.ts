import type { Attempt, AttemptAnswer, ID, Question, ReviewState } from '../db/types';
import { startOfLocalDay } from './srs';

export interface BoxDistribution {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
  unseen: number;
}

export interface TopWrongItem {
  question: Question;
  timesWrong: number;
  timesSeen: number;
  timesCorrect: number;
}

export interface RecentExamItem {
  attemptId: ID;
  deckId: ID;
  finishedAt: number;
  correct: number;
  total: number;
  score10: number;
  ratio: number;
}

function toReviewStateMap(
  reviewStates: readonly ReviewState[] | ReadonlyMap<ID, ReviewState>,
): ReadonlyMap<ID, ReviewState> {
  if (!Array.isArray(reviewStates)) {
    return reviewStates as ReadonlyMap<ID, ReviewState>;
  }
  return new Map(reviewStates.map((s) => [s.questionId, s]));
}

/**
 * Compute mastery ratio (0..1) as the fraction of questions currently in Leitner box >= 4.
 */
export function deckMastery(
  questions: readonly Pick<Question, 'id'>[],
  reviewStates: readonly ReviewState[] | ReadonlyMap<ID, ReviewState>,
): number {
  if (questions.length === 0) {
    return 0;
  }
  const stateByQuestionId = toReviewStateMap(reviewStates);
  let mastered = 0;
  for (const q of questions) {
    const state = stateByQuestionId.get(q.id);
    if (state && state.box >= 4) {
      mastered += 1;
    }
  }
  return mastered / questions.length;
}

/**
 * Compute overall answer accuracy ratio (0..1) from recorded answers.
 */
export function accuracy(answers: readonly Pick<AttemptAnswer, 'isCorrect'>[]): number {
  if (answers.length === 0) {
    return 0;
  }
  let correct = 0;
  for (const ans of answers) {
    if (ans.isCorrect) {
      correct += 1;
    }
  }
  return correct / answers.length;
}

/**
 * Count questions across Leitner boxes 1..5 plus unseen questions (no ReviewState).
 */
export function boxDistribution(
  questions: readonly Pick<Question, 'id'>[],
  reviewStates: readonly ReviewState[] | ReadonlyMap<ID, ReviewState>,
): BoxDistribution {
  const dist: BoxDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, unseen: 0 };
  const stateByQuestionId = toReviewStateMap(reviewStates);

  for (const q of questions) {
    const state = stateByQuestionId.get(q.id);
    if (!state) {
      dist.unseen += 1;
    } else {
      dist[state.box] += 1;
    }
  }

  return dist;
}

/**
 * Compute consecutive study-day streak up to `today` (in local calendar days).
 * If the user has not studied today yet, an uninterrupted streak ending yesterday still counts.
 */
export function studyStreak(dates: readonly number[], today: number): number {
  if (dates.length === 0) {
    return 0;
  }
  const todayStart = startOfLocalDay(today, 0);
  const studiedDays = new Set<number>();

  for (const ts of dates) {
    if (!Number.isFinite(ts)) {
      continue;
    }
    const dayStart = startOfLocalDay(ts, 0);
    if (dayStart <= todayStart) {
      studiedDays.add(dayStart);
    }
  }

  let startOffset = 0;
  if (!studiedDays.has(todayStart)) {
    const yesterdayStart = startOfLocalDay(today, -1);
    if (!studiedDays.has(yesterdayStart)) {
      return 0;
    }
    startOffset = 1;
  }

  let streak = 0;
  for (let offset = startOffset; ; offset += 1) {
    const day = startOfLocalDay(today, -offset);
    if (!studiedDays.has(day)) {
      break;
    }
    streak += 1;
  }

  return streak;
}

/**
 * Return the top `n` most frequently missed existing questions ordered by `timesWrong` descending.
 * Safely skips states pointing to questions that no longer exist in `questions`.
 */
export function topWrong(
  questions: readonly Question[],
  reviewStates: readonly ReviewState[] | ReadonlyMap<ID, ReviewState>,
  n: number,
): TopWrongItem[] {
  const limit = Math.max(0, Math.floor(n));
  if (limit === 0 || questions.length === 0) {
    return [];
  }

  const stateByQuestionId = toReviewStateMap(reviewStates);
  const items: TopWrongItem[] = [];

  for (const question of questions) {
    const state = stateByQuestionId.get(question.id);
    if (!state || state.timesWrong <= 0) {
      continue;
    }
    items.push({
      question,
      timesWrong: state.timesWrong,
      timesSeen: state.timesSeen,
      timesCorrect: state.timesCorrect,
    });
  }

  items.sort((a, b) => {
    if (b.timesWrong !== a.timesWrong) {
      return b.timesWrong - a.timesWrong;
    }
    const aRate = a.timesWrong / Math.max(1, a.timesSeen);
    const bRate = b.timesWrong / Math.max(1, b.timesSeen);
    if (bRate !== aRate) {
      return bRate - aRate;
    }
    return a.question.order - b.question.order;
  });

  return items.slice(0, limit);
}

/**
 * Count answers recorded on the same local calendar day as `today`.
 */
export function todayCount(
  answers: readonly Pick<AttemptAnswer, 'answeredAt'>[],
  today: number,
): number {
  const todayStart = startOfLocalDay(today, 0);
  const tomorrowStart = startOfLocalDay(today, 1);
  let count = 0;

  for (const ans of answers) {
    if (ans.answeredAt >= todayStart && ans.answeredAt < tomorrowStart) {
      count += 1;
    }
  }

  return count;
}

/**
 * Return the most recent completed exam attempts (`finishedAt !== undefined`), newest first.
 */
export function recentExams(attempts: readonly Attempt[], limit = 10): RecentExamItem[] {
  const maxItems = Math.max(0, Math.floor(limit));
  if (maxItems === 0) {
    return [];
  }

  return attempts
    .filter(
      (a): a is Attempt & { finishedAt: number } =>
        a.mode === 'exam' && a.finishedAt !== undefined && a.total > 0,
    )
    .sort((a, b) => b.finishedAt - a.finishedAt)
    .slice(0, maxItems)
    .map((a) => {
      const ratio = a.correct / a.total;
      return {
        attemptId: a.id,
        deckId: a.deckId,
        finishedAt: a.finishedAt,
        correct: a.correct,
        total: a.total,
        score10: Number((ratio * 10).toFixed(1)),
        ratio,
      };
    });
}
