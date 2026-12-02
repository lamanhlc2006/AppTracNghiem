/** Format a ratio (0..1) as a rounded percentage string, e.g. 0.756 -> "76%". */
export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) {
    return '0%';
  }
  return `${Math.round(value * 100)}%`;
}
