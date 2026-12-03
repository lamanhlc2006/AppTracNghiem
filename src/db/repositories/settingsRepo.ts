import { db } from '../db';

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  fontScale: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  'practice.autoNext': boolean;
  'exam.defaultCount': number;
  'exam.defaultTimeMin': number;
  'srs.newPerDay': number;
  keepSourceFile: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  fontScale: 1,
  shuffleQuestions: true,
  shuffleOptions: true,
  'practice.autoNext': false,
  'exam.defaultCount': 40,
  'exam.defaultTimeMin': 45,
  'srs.newPerDay': 20,
  keepSourceFile: true,
};

/** Read a setting value, falling back to Spec 5.3 defaults when unset. */
export async function getSetting<K extends keyof AppSettings>(key: K): Promise<AppSettings[K]> {
  const row = await db.settings.get(key);
  if (!row || row.value === undefined) {
    return DEFAULT_SETTINGS[key];
  }
  return row.value as AppSettings[K];
}

/** Persist a setting value by key. */
export async function setSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K],
): Promise<void> {
  await db.settings.put({ key, value });
}

/** Read all settings merged with Spec 5.3 defaults. */
export async function getAllSettings(): Promise<AppSettings> {
  const rows = await db.settings.toArray();
  const merged: AppSettings = { ...DEFAULT_SETTINGS };
  const record = merged as unknown as Record<string, unknown>;
  for (const row of rows) {
    if (row.key in DEFAULT_SETTINGS && row.value !== undefined) {
      record[row.key] = row.value;
    }
  }
  return merged;
}

const LAST_BACKUP_KEY = 'lastBackupAt';

/** Read the timestamp of the last full backup export, if any. */
export async function getLastBackupAt(): Promise<number | undefined> {
  const row = await db.settings.get(LAST_BACKUP_KEY);
  return row && typeof row.value === 'number' && Number.isFinite(row.value) ? row.value : undefined;
}

/** Persist the timestamp of the last full backup export. */
export async function setLastBackupAt(timestamp: number): Promise<void> {
  await db.settings.put({ key: LAST_BACKUP_KEY, value: timestamp });
}
