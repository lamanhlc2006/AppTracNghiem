import type { AppSettings } from '../db/repositories/settingsRepo';

export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
export const MIN_FONT_SCALE = 0.9;
export const MAX_FONT_SCALE = 1.4;

/** Clamp font scale into the supported Spec 5.3 range (0.9..1.4). */
export function clampFontScale(scale: number): number {
  if (!Number.isFinite(scale)) {
    return 1;
  }
  const clamped = Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, scale));
  return Math.round(clamped * 100) / 100;
}

/** Resolve whether dark mode should be active for a given theme preference. */
export function isDarkTheme(theme: AppSettings['theme']): boolean {
  if (theme === 'dark') {
    return true;
  }
  if (theme === 'light') {
    return false;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

/** Apply light/dark class on `<html>` immediately. */
export function applyTheme(theme: AppSettings['theme']): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.classList.toggle('dark', isDarkTheme(theme));
}

/** Apply `--font-scale` CSS custom property on `<html>` immediately. */
export function applyFontScale(scale: number): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.style.setProperty('--font-scale', String(clampFontScale(scale)));
}
