import type { QuestionOption } from '../db/types';

const LABELS = 'ABCDEFGH';

export interface ArrangedOption {
  option: QuestionOption;
  displayLabel: string;
}

/** Create a deterministic PRNG in [0, 1) using the mulberry32 algorithm. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Derive a deterministic per-question seed from an attempt seed and queue position. */
export function deriveQuestionSeed(attemptSeed: number, questionIndex: number): number {
  return (attemptSeed + Math.imul(questionIndex + 1, 0x9e3779b1)) >>> 0;
}

/** Return a new array shuffled via Fisher–Yates without mutating the input. */
export function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Arrange question options with optional shuffling while keeping options marked
 * `lockPosition` in their original positions and reassigning labels A, B, C...
 */
export function arrangeOptions(
  options: readonly QuestionOption[],
  rng: () => number,
  enabled: boolean,
): ArrangedOption[] {
  if (!enabled || options.length <= 1) {
    return options.map((option, idx) => ({
      option,
      displayLabel: LABELS[idx] ?? String(idx + 1),
    }));
  }

  const unlockedIndices: number[] = [];
  const unlockedOptions: QuestionOption[] = [];

  options.forEach((opt, idx) => {
    if (!opt.lockPosition) {
      unlockedIndices.push(idx);
      unlockedOptions.push(opt);
    }
  });

  const shuffledUnlocked = shuffle(unlockedOptions, rng);
  const arranged = [...options];
  unlockedIndices.forEach((origIdx, pos) => {
    arranged[origIdx] = shuffledUnlocked[pos]!;
  });

  return arranged.map((option, idx) => ({
    option,
    displayLabel: LABELS[idx] ?? String(idx + 1),
  }));
}
