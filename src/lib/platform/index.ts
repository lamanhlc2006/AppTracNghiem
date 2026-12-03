import { Capacitor } from '@capacitor/core';

export {
  registerBackHandler,
  runRegisteredBackHandlers,
  useBackHandler,
  type BackHandler,
} from './backButton';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export interface BackupReminderInput {
  isAndroidDevice: boolean;
  hasDecks: boolean;
  lastBackupAt: number | null;
  oldestDeckCreatedAt: number | null;
  now?: number;
}

/** Return true when running inside a native Capacitor shell (Android/iOS). */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/** Return true specifically on native Android (Capacitor WebView). */
export function isAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

/**
 * Determine whether Android should show the > 7-day backup reminder banner.
 * WebView IndexedDB is wiped if the user uninstalls the app or clears app data.
 */
export function shouldShowBackupReminder({
  isAndroidDevice,
  hasDecks,
  lastBackupAt,
  oldestDeckCreatedAt,
  now = Date.now(),
}: BackupReminderInput): boolean {
  if (!isAndroidDevice || !hasDecks) {
    return false;
  }
  const baseline = lastBackupAt ?? oldestDeckCreatedAt;
  if (baseline === null) {
    return false;
  }
  return now - baseline > SEVEN_DAYS_MS;
}

/**
 * Listen for Android hardware back button events via `@capacitor/app`.
 * Returns a cleanup function safe to call before the async import resolves.
 */
export function listenBackButton(handler: (canGoBack: boolean) => void): () => void {
  if (!isNative()) {
    return () => {};
  }

  let disposed = false;
  let listenerHandle: { remove: () => Promise<void> } | null = null;

  void import('@capacitor/app')
    .then(({ App }) =>
      App.addListener('backButton', ({ canGoBack }) => {
        handler(canGoBack);
      }),
    )
    .then((handle) => {
      if (disposed) {
        void handle.remove();
      } else {
        listenerHandle = handle;
      }
    });

  return () => {
    disposed = true;
    if (listenerHandle) {
      void listenerHandle.remove();
    }
  };
}

/** Exit the native Android application (used after user confirms exit). */
export async function exitApp(): Promise<void> {
  if (!isNative()) {
    return;
  }
  const { App } = await import('@capacitor/app');
  await App.exitApp();
}

function saveFileWeb(fileName: string, content: string | Blob, mime: string): void {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

/** `cancelled` = the user closed the Android share sheet without picking a target. */
export type SaveFileResult = 'saved' | 'cancelled';

function isShareCancelled(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /cancel/i.test(message);
}

async function saveFileNative(fileName: string, content: string | Blob): Promise<SaveFileResult> {
  const [{ Directory, Encoding, Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);

  const { uri } =
    typeof content === 'string'
      ? await Filesystem.writeFile({
          path: fileName,
          data: content,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
          recursive: true,
        })
      : await Filesystem.writeFile({
          path: fileName,
          data: await blobToBase64(content),
          directory: Directory.Cache,
          recursive: true,
        });

  try {
    await Share.share({
      title: fileName,
      files: [uri],
      dialogTitle: fileName,
    });
  } catch (error) {
    if (isShareCancelled(error)) {
      return 'cancelled';
    }
    throw error;
  }
  return 'saved';
}

/**
 * Save/export content across platforms:
 * - Web/desktop: Blob download via `<a download>`
 * - Native (Android): write into `Directory.Cache` via Filesystem, then invoke OS Share sheet
 */
export async function saveFile(
  fileName: string,
  content: string | Blob,
  mime = 'application/json',
): Promise<SaveFileResult> {
  if (isNative()) {
    return saveFileNative(fileName, content);
  }
  saveFileWeb(fileName, content, mime);
  return 'saved';
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Format backup timestamp as `tracnghiem-backup-YYYYMMDD-HHmm.json` (Spec 10). */
export function formatBackupFileName(epochMs = Date.now()): string {
  const d = new Date(epochMs);
  const stamp =
    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}` +
    `-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
  return `tracnghiem-backup-${stamp}.json`;
}

/** Build a safe filename for exporting a single deck as JSON. */
export function formatDeckExportFileName(deckName: string, epochMs = Date.now()): string {
  const slug = deckName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const d = new Date(epochMs);
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
  return `tracnghiem-deck-${slug || 'bo-de'}-${stamp}.json`;
}
