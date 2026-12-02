import { INLINE_OPTION, STAR_SUFFIX } from './patterns';

export interface InlineOptionItem {
  label: string;
  text: string;
  star: boolean;
}

export interface InlineOptionWithSpan extends InlineOptionItem {
  labelRange: [number, number];
  textRange: [number, number];
}

export interface SplitInlineResult {
  before: string;
  options: InlineOptionItem[];
}

export interface SplitInlineWithSpansResult {
  before: string;
  options: InlineOptionWithSpan[];
}

const LABELS = 'ABCDEFGH';

/**
 * Split inline options with character offset spans for label and body text.
 */
export function splitInlineOptionsWithSpans(
  text: string,
  startLabel = 'A',
): SplitInlineWithSpansResult | null {
  const startIdx = LABELS.indexOf(startLabel.toUpperCase());
  if (startIdx === -1) {
    return null;
  }

  const matches = [...text.matchAll(INLINE_OPTION)];
  if (matches.length < 2) {
    return null;
  }

  for (let i = 0; i < matches.length; i++) {
    const first = matches[i]!;
    if (first[2] !== LABELS[startIdx]) {
      continue;
    }

    const chain = [first];
    let nextLabelIdx = startIdx + 1;

    for (let j = i + 1; j < matches.length && nextLabelIdx < LABELS.length; j++) {
      const candidate = matches[j]!;
      if (candidate[2] === LABELS[nextLabelIdx]) {
        chain.push(candidate);
        nextLabelIdx += 1;
      } else {
        break;
      }
    }

    if (chain.length < 2) {
      continue;
    }

    const firstStart = chain[0]!.index ?? 0;
    const before = text.slice(0, firstStart).trim();
    const options: InlineOptionWithSpan[] = [];

    for (let k = 0; k < chain.length; k++) {
      const current = chain[k]!;
      const next = chain[k + 1];
      const markerStart = current.index ?? 0;
      const bodyStart = markerStart + current[0].length;
      const bodyEnd = next ? (next.index ?? text.length) : text.length;
      let optText = text.slice(bodyStart, bodyEnd).trim();
      let star = current[1] === '*';

      if (STAR_SUFFIX.test(optText)) {
        star = true;
        optText = optText.replace(STAR_SUFFIX, '').trim();
      }

      options.push({
        label: current[2]!,
        text: optText,
        star,
        labelRange: [markerStart, bodyStart],
        textRange: [bodyStart, bodyEnd],
      });
    }

    return { before, options };
  }

  return null;
}

/**
 * Split inline options (e.g. "A. Đỏ  B. Xanh  C. Vàng  D. Tím") when at least
 * 2 consecutive ordered option labels appear starting from `startLabel`.
 */
export function splitInlineOptions(text: string, startLabel = 'A'): SplitInlineResult | null {
  const res = splitInlineOptionsWithSpans(text, startLabel);
  if (!res) {
    return null;
  }
  return {
    before: res.before,
    options: res.options.map(({ label, text: optText, star }) => ({
      label,
      text: optText,
      star,
    })),
  };
}
