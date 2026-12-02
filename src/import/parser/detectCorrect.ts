import type { TextRun } from '../types';

export interface FormattingOptionInput {
  label?: string;
  labelRuns: TextRun[];
  textRuns: TextRun[];
}

export interface FormattingDetectionResult {
  labels: string[];
  feature?: string;
  ambiguous: boolean;
}

const LABELS = 'ABCDEFGH';
const COVERAGE_THRESHOLD = 0.8;

function nonSpaceLength(text: string): number {
  return text.replace(/\s+/g, '').length;
}

function isRedHex(color?: string): boolean {
  if (!color) {
    return false;
  }
  const clean = color.replace(/^#/, '').toUpperCase();
  if (!/^[0-9A-F]{6}$/.test(clean)) {
    return false;
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return r >= 0xb0 && g <= 0x60 && b <= 0x60;
}

function hasHighlightValue(highlight?: string): boolean {
  if (!highlight) {
    return false;
  }
  const normalized = highlight.trim().toUpperCase();
  return (
    normalized !== '' && normalized !== 'NONE' && normalized !== 'AUTO' && normalized !== 'FFFFFF'
  );
}

function normalizeColor(color?: string): string {
  if (!color) {
    return 'DEFAULT';
  }
  const clean = color.replace(/^#/, '').trim().toUpperCase();
  if (!clean || clean === 'AUTO' || clean === '000000') {
    return 'DEFAULT';
  }
  return clean;
}

function meetsRatio(runs: TextRun[], predicate: (run: TextRun) => boolean): boolean {
  let total = 0;
  let matched = 0;
  for (const run of runs) {
    const len = nonSpaceLength(run.text);
    if (len === 0) {
      continue;
    }
    total += len;
    if (predicate(run)) {
      matched += len;
    }
  }
  return total > 0 && matched / total >= COVERAGE_THRESHOLD;
}

function dominantColor(runs: TextRun[]): string {
  const counts = new Map<string, number>();
  let total = 0;
  for (const run of runs) {
    const len = nonSpaceLength(run.text);
    if (len === 0) {
      continue;
    }
    total += len;
    const col = normalizeColor(run.color);
    counts.set(col, (counts.get(col) ?? 0) + len);
  }
  if (total === 0) {
    return 'DEFAULT';
  }
  for (const [col, count] of counts.entries()) {
    if (count / total >= COVERAGE_THRESHOLD) {
      return col;
    }
  }
  return 'MIXED';
}

function findDistinctColorIndices(runsPerOption: TextRun[][]): number[] {
  const colors = runsPerOption.map((runs) => dominantColor(runs));
  const counts = new Map<string, number>();
  for (const col of colors) {
    if (col !== 'MIXED') {
      counts.set(col, (counts.get(col) ?? 0) + 1);
    }
  }

  let majorityColor = 'DEFAULT';
  let maxCount = 0;
  for (const [col, count] of counts.entries()) {
    if (count > maxCount) {
      maxCount = count;
      majorityColor = col;
    }
  }

  if (maxCount < 2) {
    return [];
  }

  const distinct: number[] = [];
  for (let i = 0; i < colors.length; i++) {
    const col = colors[i]!;
    if (col !== majorityColor && col !== 'DEFAULT' && col !== 'MIXED') {
      distinct.push(i);
    }
  }
  return distinct;
}

function sameSortedLabels(a: string[], b: string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

function checkBooleanFeature(
  runsList: TextRun[][],
  optionLabels: string[],
  featureName: string,
  predicate: (run: TextRun) => boolean,
): { feature: string; labels: string[] } | null {
  const matched: string[] = [];
  for (let i = 0; i < runsList.length; i++) {
    if (meetsRatio(runsList[i]!, predicate)) {
      matched.push(optionLabels[i]!);
    }
  }
  // Ignore if none or all options share the feature
  if (matched.length === 0 || matched.length === runsList.length) {
    return null;
  }
  return { feature: featureName, labels: matched };
}

/**
 * Infer correct option label(s) from run formatting on option labels and texts.
 */
export function detectByFormatting(options: FormattingOptionInput[]): FormattingDetectionResult {
  if (options.length < 2) {
    return { labels: [], ambiguous: false };
  }

  const optionLabels = options.map((opt, idx) => opt.label ?? LABELS[idx] ?? String(idx));
  const labelRunsList = options.map((o) => o.labelRuns);
  const textRunsList = options.map((o) => o.textRuns);

  const signals: { feature: string; labels: string[] }[] = [];

  const collectForSlice = (runsList: TextRun[][]): void => {
    const bold = checkBooleanFeature(runsList, optionLabels, 'bold', (r) => r.bold === true);
    if (bold) signals.push(bold);

    const underline = checkBooleanFeature(
      runsList,
      optionLabels,
      'underline',
      (r) => r.underline === true,
    );
    if (underline) signals.push(underline);

    const red = checkBooleanFeature(runsList, optionLabels, 'color', (r) => isRedHex(r.color));
    if (red) {
      signals.push(red);
    } else {
      const distinct = findDistinctColorIndices(runsList);
      if (distinct.length > 0 && distinct.length < options.length) {
        signals.push({
          feature: 'color',
          labels: distinct.map((i) => optionLabels[i]!),
        });
      }
    }

    const hl = checkBooleanFeature(runsList, optionLabels, 'highlight', (r) =>
      hasHighlightValue(r.highlight),
    );
    if (hl) signals.push(hl);
  };

  collectForSlice(labelRunsList);
  collectForSlice(textRunsList);

  if (signals.length === 0) {
    return { labels: [], ambiguous: false };
  }

  const primary = signals[0]!;
  for (let i = 1; i < signals.length; i++) {
    if (!sameSortedLabels(signals[i]!.labels, primary.labels)) {
      return { labels: [], ambiguous: true };
    }
  }

  // Prefer color/highlight feature name when multiple agreeing signals exist
  const preferred =
    signals.find((s) => s.feature === 'color' || s.feature === 'highlight') ?? primary;

  return {
    labels: primary.labels,
    feature: preferred.feature,
    ambiguous: false,
  };
}

/**
 * Evaluate document-level formatting consistency (> 70% single-answer with same feature)
 * and flag multi-marked or inconsistent formatting questions as ambiguous.
 */
export function resolveDocumentFormatting(
  detections: FormattingDetectionResult[],
): FormattingDetectionResult[] {
  if (detections.length === 0) {
    return detections;
  }

  const featureCounts = new Map<string, number>();
  for (const det of detections) {
    if (!det.ambiguous && det.labels.length === 1 && det.feature) {
      featureCounts.set(det.feature, (featureCounts.get(det.feature) ?? 0) + 1);
    }
  }

  let dominantFeature: string | null = null;
  let dominantCount = 0;
  for (const [feat, count] of featureCounts.entries()) {
    if (count > dominantCount) {
      dominantCount = count;
      dominantFeature = feat;
    }
  }

  const hasSingleAnswerPattern =
    dominantFeature !== null && dominantCount / detections.length > 0.7;

  return detections.map((det) => {
    if (det.ambiguous || det.labels.length === 0) {
      return det;
    }
    if (det.labels.length >= 2) {
      return { labels: [], ambiguous: true };
    }
    if (hasSingleAnswerPattern && det.feature !== dominantFeature) {
      return { labels: [], ambiguous: true };
    }
    return det;
  });
}
