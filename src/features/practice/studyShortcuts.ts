/**
 * Parse a desktop keyboard shortcut key (`1`–`8` or `A`–`H`, case-insensitive)
 * into a 0-based option index, or return `null` if the key does not map to an option.
 */
export function parseOptionShortcutIndex(key: string): number | null {
  if (key.length !== 1) {
    return null;
  }
  if (key >= '1' && key <= '8') {
    return Number(key) - 1;
  }
  const upper = key.toUpperCase();
  if (upper >= 'A' && upper <= 'H') {
    return upper.charCodeAt(0) - 65;
  }
  return null;
}

/** Return true when keyboard focus/target is inside a form input or editable element. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') {
    return false;
  }
  const el = target as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return el.isContentEditable === true;
}
