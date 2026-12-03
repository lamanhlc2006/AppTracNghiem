import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import { DEFAULT_SETTINGS, getAllSettings, getSetting, setSetting } from './settingsRepo';

afterEach(async () => {
  await db.settings.clear();
});

describe('settingsRepo', () => {
  it('returns Spec 5.3 default values when settings are unset', async () => {
    expect(await getSetting('theme')).toBe('system');
    expect(await getSetting('fontScale')).toBe(1);
    expect(await getSetting('keepSourceFile')).toBe(true);
    expect(await getSetting('exam.defaultCount')).toBe(40);
    expect(await getSetting('srs.newPerDay')).toBe(20);
    expect(await getAllSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('persists and reads back updated settings', async () => {
    await setSetting('theme', 'dark');
    await setSetting('keepSourceFile', false);
    await setSetting('exam.defaultCount', 25);

    expect(await getSetting('theme')).toBe('dark');
    expect(await getSetting('keepSourceFile')).toBe(false);
    expect(await getSetting('exam.defaultCount')).toBe(25);
    expect(await getAllSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'dark',
      keepSourceFile: false,
      'exam.defaultCount': 25,
    });
  });
});
