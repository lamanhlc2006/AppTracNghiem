import type {
  DocLine,
  ParsedQuestion,
  ParseOptions,
  ParseResult,
  ParseWarningCode,
  TextRun,
} from '../types';
import { extractAnswerKey } from './answerKey';
import {
  detectByFormatting,
  resolveDocumentFormatting,
  type FormattingDetectionResult,
} from './detectCorrect';
import { normalizeLines } from './normalize';
import {
  ANSWER_EMPTY,
  ANSWER_LETTERS_ONLY,
  ANSWER_LINE,
  ANSWER_PREFIX,
  EXPLANATION_LINE,
  LOCK_POSITION,
  NUMBERED_START,
  OPTION_START,
  QUESTION_START,
  SECTION_HEADING,
  STAR_SUFFIX,
} from './patterns';
import { splitInlineOptionsWithSpans } from './splitInlineOptions';

type State = 'SEEK_QUESTION' | 'IN_QUESTION_TEXT' | 'IN_OPTIONS' | 'AFTER_OPTIONS';

interface OptionDraft {
  label: string;
  text: string;
  star: boolean;
  labelRuns: TextRun[];
  textRuns: TextRun[];
}

interface QuestionDraft {
  sourceNumber?: number;
  text: string;
  options: OptionDraft[];
  answerLineLabels?: string[];
  explanation?: string;
  warnings: ParseWarningCode[];
  lineRange: [number, number];
  inExplanation: boolean;
  /** Started by a bare number ("1. ...") rather than "Câu 1". */
  fromNumbered: boolean;
  /** Saw an empty "Đáp án:" line; the next line may hold the letters. */
  awaitingAnswer: boolean;
}

const LABELS = 'ABCDEFGH';

const REVIEW_WARNINGS = new Set<ParseWarningCode>([
  'NO_CORRECT_ANSWER',
  'TOO_FEW_OPTIONS',
  'CONFLICTING_ANSWERS',
  'ANSWER_LABEL_NOT_FOUND',
  'AMBIGUOUS_FORMATTING',
]);

function addWarning(draft: QuestionDraft, code: ParseWarningCode): void {
  if (!draft.warnings.includes(code)) {
    draft.warnings.push(code);
  }
}

function appendText(current: string, addition: string): string {
  if (!addition) {
    return current;
  }
  return current ? `${current}\n${addition}` : addition;
}

function sliceRuns(runs: TextRun[], start: number, end: number): TextRun[] {
  if (end <= start) {
    return [];
  }
  const sliced: TextRun[] = [];
  let offset = 0;
  for (const run of runs) {
    const runStart = offset;
    const runEnd = offset + run.text.length;
    offset = runEnd;
    if (runEnd <= start || runStart >= end) {
      continue;
    }
    const from = Math.max(0, start - runStart);
    const to = Math.min(run.text.length, end - runStart);
    if (to > from) {
      sliced.push({ ...run, text: run.text.slice(from, to) });
    }
  }
  return sliced;
}

function extractAnswerLabels(rawList: string): string[] {
  const tokens = rawList.toUpperCase().match(/[A-H]/g);
  if (!tokens) {
    return [];
  }
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const label of tokens) {
    if (!seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }
  return labels;
}

function sameLabelSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((val, idx) => val === sb[idx]);
}

function finalizeDrafts(
  drafts: QuestionDraft[],
  answerKey: Map<number, string[]>,
  useFormatting: boolean,
): ParsedQuestion[] {
  const prepared = drafts.map((draft, questionIndex) => {
    const starLabels: string[] = [];
    const options = draft.options.map((opt) => {
      let text = opt.text.trim();
      let star = opt.star;
      if (STAR_SUFFIX.test(text)) {
        star = true;
        text = text.replace(STAR_SUFFIX, '').trim();
      }
      if (star) {
        starLabels.push(opt.label);
      }
      return {
        label: opt.label,
        text,
        lockPosition: LOCK_POSITION.test(text),
        labelRuns: opt.labelRuns,
        textRuns: opt.textRuns,
      };
    });

    const lookupNumber = draft.sourceNumber ?? questionIndex + 1;
    const keyLabels = answerKey.get(lookupNumber);

    const candidates: {
      source: NonNullable<ParsedQuestion['correctSource']>;
      labels: string[];
    }[] = [];
    if (draft.answerLineLabels && draft.answerLineLabels.length > 0) {
      candidates.push({ source: 'answer-line', labels: draft.answerLineLabels });
    }
    if (keyLabels && keyLabels.length > 0) {
      candidates.push({ source: 'answer-key', labels: keyLabels });
    }
    if (starLabels.length > 0) {
      candidates.push({ source: 'star-marker', labels: starLabels });
    }

    return { draft, options, candidates };
  });

  // Run formatting inference only on questions without explicit answer sources
  const formattingTargets: number[] = [];
  const rawDetections: FormattingDetectionResult[] = [];
  if (useFormatting) {
    prepared.forEach((item, idx) => {
      if (item.candidates.length === 0) {
        formattingTargets.push(idx);
        rawDetections.push(detectByFormatting(item.options));
      }
    });
  }

  const resolvedFormatting = resolveDocumentFormatting(rawDetections);
  const formattingByQuestion = new Map<number, FormattingDetectionResult>();
  formattingTargets.forEach((qIdx, pos) => {
    formattingByQuestion.set(qIdx, resolvedFormatting[pos]!);
  });

  return prepared.map(({ draft, options, candidates }, idx) => {
    let correctLabels: string[] = [];
    let correctSource: ParsedQuestion['correctSource'];

    if (candidates.length > 0) {
      const chosen = candidates[0]!;
      correctLabels = chosen.labels;
      correctSource = chosen.source;

      if (candidates.some((c) => !sameLabelSet(c.labels, chosen.labels))) {
        addWarning(draft, 'CONFLICTING_ANSWERS');
      }
    } else if (useFormatting) {
      const fmt = formattingByQuestion.get(idx);
      if (fmt?.ambiguous) {
        addWarning(draft, 'AMBIGUOUS_FORMATTING');
      } else if (fmt && fmt.labels.length > 0) {
        correctLabels = fmt.labels;
        correctSource = 'formatting';
      }
    }

    if (options.length < 2) {
      addWarning(draft, 'TOO_FEW_OPTIONS');
    }

    if (correctLabels.length > 0) {
      const optionLabels = new Set(options.map((o) => o.label));
      if (correctLabels.some((lbl) => !optionLabels.has(lbl))) {
        addWarning(draft, 'ANSWER_LABEL_NOT_FOUND');
      }
    } else {
      addWarning(draft, 'NO_CORRECT_ANSWER');
    }

    const question: ParsedQuestion = {
      text: draft.text.trim(),
      options: options.map(({ label, text, lockPosition }) => ({ label, text, lockPosition })),
      correctLabels,
      type: correctLabels.length > 1 ? 'multi' : 'single',
      warnings: draft.warnings,
      lineRange: draft.lineRange,
    };
    if (draft.sourceNumber !== undefined) {
      question.sourceNumber = draft.sourceNumber;
    }
    if (correctSource !== undefined) {
      question.correctSource = correctSource;
    }
    if (draft.explanation !== undefined) {
      question.explanation = draft.explanation.trim();
    }
    return question;
  });
}

/** Parse normalized document lines into structured multiple-choice questions. */
export function parseQuestions(rawLines: DocLine[], opts?: ParseOptions): ParseResult {
  const maxOptions = Math.min(Math.max(opts?.maxOptions ?? 8, 2), LABELS.length);
  const allowNumbered = opts?.allowNumberedQuestions ?? 'auto';
  const useFormatting = opts?.useFormatting !== false;
  const normalized = normalizeLines(rawLines);
  const answerKeyResult = extractAnswerKey(normalized);
  const lines = normalized.filter((l) => !answerKeyResult.consumedIndexes.has(l.index));

  const drafts: QuestionDraft[] = [];
  const docWarnings: ParseResult['warnings'] = [];
  let current: QuestionDraft | null = null;
  let state: State = 'SEEK_QUESTION';

  // A bare-number draft without any option is not a question (e.g. exam instructions
  // "1. Thời gian làm bài 45 phút") -> drop it in auto mode.
  const pushDraft = (draft: QuestionDraft): void => {
    if (allowNumbered === 'auto' && draft.fromNumbered && draft.options.length === 0) {
      return;
    }
    drafts.push(draft);
  };

  /**
   * Handle answer markers and section headings while in IN_OPTIONS / AFTER_OPTIONS.
   * Returns true when the line was consumed.
   */
  const handleAnswerOrBoundary = (draft: QuestionDraft, line: DocLine): boolean => {
    if (draft.awaitingAnswer) {
      draft.awaitingAnswer = false;
      const letters = ANSWER_LETTERS_ONLY.exec(line.text);
      if (letters) {
        draft.answerLineLabels = extractAnswerLabels(letters[1] ?? '');
        draft.lineRange[1] = line.index;
        return true;
      }
    }

    const ansMatch = ANSWER_LINE.exec(line.text);
    if (ansMatch) {
      draft.answerLineLabels = extractAnswerLabels(ansMatch[1] ?? '');
      draft.inExplanation = false;
      draft.lineRange[1] = line.index;
      state = 'AFTER_OPTIONS';
      return true;
    }

    if (ANSWER_PREFIX.test(line.text)) {
      // "Đáp án:" (answer on the next line) or an answer we cannot read:
      // never glue it onto the last option.
      draft.awaitingAnswer = ANSWER_EMPTY.test(line.text);
      draft.inExplanation = false;
      draft.lineRange[1] = line.index;
      state = 'AFTER_OPTIONS';
      return true;
    }

    if (SECTION_HEADING.test(line.text)) {
      draft.inExplanation = false;
      state = 'SEEK_QUESTION';
      return true;
    }

    return false;
  };

  const canStartNumbered = (num: number): boolean => {
    if (allowNumbered === false) {
      return false;
    }
    const validState =
      state === 'SEEK_QUESTION' ||
      state === 'AFTER_OPTIONS' ||
      (state === 'IN_OPTIONS' && current !== null && current.options.length >= 2);
    if (!validState) {
      return false;
    }
    if (allowNumbered === true) {
      return true;
    }
    return (
      current === null || (current.sourceNumber !== undefined && num === current.sourceNumber + 1)
    );
  };

  const applyInlineSplit = (
    draft: QuestionDraft,
    lineText: string,
    lineRuns: TextRun[],
    lineIndex: number,
  ): boolean => {
    const startLabel = LABELS[draft.options.length];
    if (!startLabel || draft.options.length >= maxOptions) {
      return false;
    }
    const split = splitInlineOptionsWithSpans(lineText, startLabel);
    if (!split) {
      return false;
    }
    if (split.before) {
      if (state === 'IN_QUESTION_TEXT') {
        draft.text = appendText(draft.text, split.before);
      } else if (state === 'IN_OPTIONS' && draft.options.length > 0) {
        const last = draft.options[draft.options.length - 1]!;
        last.text = appendText(last.text, split.before);
        const beforeEnd = split.options[0]?.labelRange[0] ?? 0;
        last.textRuns.push(...sliceRuns(lineRuns, 0, beforeEnd));
      }
    }
    for (const opt of split.options) {
      if (draft.options.length >= maxOptions) {
        break;
      }
      draft.options.push({
        label: opt.label,
        text: opt.text,
        star: opt.star,
        labelRuns: sliceRuns(lineRuns, opt.labelRange[0], opt.labelRange[1]),
        textRuns: sliceRuns(lineRuns, opt.textRange[0], opt.textRange[1]),
      });
    }
    draft.lineRange[1] = lineIndex;
    state = 'IN_OPTIONS';
    return true;
  };

  const pushSingleOption = (
    draft: QuestionDraft,
    line: DocLine,
    optMatch: RegExpExecArray,
  ): boolean => {
    const label = optMatch[2]!.toUpperCase();
    const expected = LABELS[draft.options.length];
    if (!expected || label !== expected || draft.options.length >= maxOptions) {
      return false;
    }
    const rawBody = optMatch[3] ?? '';
    const prefixEnd = line.text.length - rawBody.length;
    draft.options.push({
      label,
      text: rawBody.trim(),
      star: optMatch[1] === '*',
      labelRuns: sliceRuns(line.runs, 0, prefixEnd),
      textRuns: sliceRuns(line.runs, prefixEnd, line.text.length),
    });
    draft.lineRange[1] = line.index;
    return true;
  };

  for (const line of lines) {
    const qMatch = QUESTION_START.exec(line.text);
    const numMatch = !qMatch ? NUMBERED_START.exec(line.text) : null;
    const matchedNumbered = numMatch && canStartNumbered(Number(numMatch[1])) ? numMatch : null;
    const headerMatch = qMatch ?? matchedNumbered;

    if (headerMatch) {
      const sourceNumber = Number(headerMatch[1]);
      if (current?.sourceNumber !== undefined && sourceNumber > current.sourceNumber + 1) {
        docWarnings.push({
          code: 'NUMBER_SEQUENCE_GAP',
          message: `Nhảy số thứ tự câu hỏi từ ${current.sourceNumber} lên ${sourceNumber}`,
          lineIndex: line.index,
        });
      }
      if (current) {
        pushDraft(current);
      }
      const rest = (headerMatch[2] ?? '').trim();
      current = {
        sourceNumber,
        text: '',
        options: [],
        warnings: [],
        lineRange: [line.index, line.index],
        inExplanation: false,
        fromNumbered: !qMatch,
        awaitingAnswer: false,
      };
      state = 'IN_QUESTION_TEXT';
      if (rest) {
        const restStart = line.text.length - rest.length;
        const restRuns = sliceRuns(line.runs, restStart, line.text.length);
        if (!applyInlineSplit(current, rest, restRuns, line.index)) {
          current.text = rest;
        }
      }
      continue;
    }

    if (!current || state === 'SEEK_QUESTION') {
      continue;
    }

    if (state === 'IN_QUESTION_TEXT') {
      if (applyInlineSplit(current, line.text, line.runs, line.index)) {
        continue;
      }

      const optMatch = OPTION_START.exec(line.text);
      if (optMatch && pushSingleOption(current, line, optMatch)) {
        state = 'IN_OPTIONS';
        continue;
      }

      current.text = appendText(current.text, line.text);
      current.lineRange[1] = line.index;
      continue;
    }

    if (handleAnswerOrBoundary(current, line)) {
      continue;
    }

    if (state === 'IN_OPTIONS') {
      const expMatch = EXPLANATION_LINE.exec(line.text);
      if (expMatch) {
        current.explanation = (expMatch[1] ?? '').trim();
        current.inExplanation = true;
        current.lineRange[1] = line.index;
        state = 'AFTER_OPTIONS';
        continue;
      }

      if (applyInlineSplit(current, line.text, line.runs, line.index)) {
        continue;
      }

      const optMatch = OPTION_START.exec(line.text);
      if (optMatch) {
        if (pushSingleOption(current, line, optMatch)) {
          continue;
        }
        const optLabel = optMatch[2]!.toUpperCase();
        if (current.options.some((o) => o.label === optLabel)) {
          addWarning(current, 'DUPLICATE_LABEL');
        } else {
          const labelIdx = LABELS.indexOf(optLabel);
          if (labelIdx > current.options.length && labelIdx < maxOptions) {
            addWarning(current, 'LABEL_GAP');
          }
        }
      }

      if (current.options.length > 0) {
        const lastOpt = current.options[current.options.length - 1]!;
        lastOpt.text = appendText(lastOpt.text, line.text);
        lastOpt.textRuns.push(...line.runs);
        current.lineRange[1] = line.index;
      }
      continue;
    }

    // AFTER_OPTIONS
    const expMatch = EXPLANATION_LINE.exec(line.text);
    if (expMatch) {
      const body = (expMatch[1] ?? '').trim();
      current.explanation = current.explanation ? appendText(current.explanation, body) : body;
      current.inExplanation = true;
      current.lineRange[1] = line.index;
      continue;
    }

    if (current.inExplanation) {
      current.explanation = appendText(current.explanation ?? '', line.text);
      current.lineRange[1] = line.index;
    }
  }

  if (current) {
    pushDraft(current);
  }

  const questions = finalizeDrafts(drafts, answerKeyResult.key, useFormatting);

  const imageLines = opts?.flags?.hasImage ?? [];
  const equationLines = opts?.flags?.hasEquation ?? [];
  for (const q of questions) {
    const [start, end] = q.lineRange;
    if (imageLines.some((idx) => idx >= start && idx <= end) && !q.warnings.includes('HAS_IMAGE')) {
      q.warnings.push('HAS_IMAGE');
    }
    if (
      equationLines.some((idx) => idx >= start && idx <= end) &&
      !q.warnings.includes('HAS_EQUATION')
    ) {
      q.warnings.push('HAS_EQUATION');
    }
  }

  const withAnswer = questions.filter((q) => {
    if (q.correctLabels.length === 0) {
      return false;
    }
    const optionLabels = new Set(q.options.map((o) => o.label));
    return q.correctLabels.some((lbl) => optionLabels.has(lbl));
  }).length;
  const needsReview = questions.filter((q) =>
    q.warnings.some((w) => REVIEW_WARNINGS.has(w)),
  ).length;

  return {
    questions,
    warnings: docWarnings,
    stats: {
      lines: rawLines.length,
      questions: questions.length,
      withAnswer,
      needsReview,
    },
  };
}
