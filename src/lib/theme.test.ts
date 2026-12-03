// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyFontScale, applyTheme, clampFontScale } from './theme';

afterEach(() => {
  document.documentElement.classList.remove('dark');
  document.documentElement.style.removeProperty('--font-scale');
  vi.restoreAllMocks();
});

describe('theme helpers', () => {
  it('applies dark class for dark/light and system preference', () => {
    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-color-scheme: dark)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    applyTheme('system');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('clamps fontScale to 0.9..1.4 and sets --font-scale CSS variable', () => {
    expect(clampFontScale(0.5)).toBe(0.9);
    expect(clampFontScale(2)).toBe(1.4);
    expect(clampFontScale(Number.NaN)).toBe(1);

    applyFontScale(1.25);
    expect(document.documentElement.style.getPropertyValue('--font-scale')).toBe('1.25');

    applyFontScale(0.7);
    expect(document.documentElement.style.getPropertyValue('--font-scale')).toBe('0.9');
  });
});
