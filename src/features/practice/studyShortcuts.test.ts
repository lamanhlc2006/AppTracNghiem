// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { isTypingTarget, parseOptionShortcutIndex } from './studyShortcuts';

describe('studyShortcuts', () => {
  it('parses keys 1-8 and A-H into 0-based indices', () => {
    expect(parseOptionShortcutIndex('1')).toBe(0);
    expect(parseOptionShortcutIndex('8')).toBe(7);
    expect(parseOptionShortcutIndex('a')).toBe(0);
    expect(parseOptionShortcutIndex('H')).toBe(7);
    expect(parseOptionShortcutIndex('9')).toBeNull();
    expect(parseOptionShortcutIndex('0')).toBeNull();
    expect(parseOptionShortcutIndex('I')).toBeNull();
    expect(parseOptionShortcutIndex('Enter')).toBeNull();
  });

  it('detects form inputs and editable elements as typing targets', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const button = document.createElement('button');

    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(textarea)).toBe(true);
    expect(isTypingTarget(select)).toBe(true);
    expect(isTypingTarget(button)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
