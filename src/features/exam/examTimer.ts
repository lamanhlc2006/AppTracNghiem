/**
 * Compute remaining milliseconds on a wall-clock exam timer without relying on interval tick counts.
 */
export function computeRemainingMs(startedAt: number, timeLimitSec: number, now: number): number {
  if (timeLimitSec <= 0) {
    return 0;
  }
  const deadline = startedAt + timeLimitSec * 1000;
  return Math.max(0, deadline - now);
}

/** Format remaining milliseconds as `MM:SS` (or `H:MM:SS` when >= 1 hour). */
export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}
