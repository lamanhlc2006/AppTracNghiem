// @vitest-environment jsdom
import { Capacitor } from '@capacitor/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  exitApp,
  formatBackupFileName,
  formatDeckExportFileName,
  isAndroid,
  isNative,
  listenBackButton,
  registerBackHandler,
  runRegisteredBackHandlers,
  saveFile,
  shouldShowBackupReminder,
} from './index';

const writeFileMock = vi.fn();
const shareMock = vi.fn();
const exitAppMock = vi.fn();
const appRemoveMock = vi.fn().mockResolvedValue(undefined);
let registeredBackListener: ((event: { canGoBack: boolean }) => void) | null = null;
const addListenerMock = vi.fn(
  async (_eventName: string, cb: (event: { canGoBack: boolean }) => void) => {
    registeredBackListener = cb;
    return { remove: appRemoveMock };
  },
);

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    writeFile: (...args: unknown[]) => writeFileMock(...args),
  },
}));

vi.mock('@capacitor/share', () => ({
  Share: {
    share: (...args: unknown[]) => shareMock(...args),
  },
}));

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: (...args: unknown[]) =>
      addListenerMock(args[0] as string, args[1] as (event: { canGoBack: boolean }) => void),
    exitApp: (...args: unknown[]) => exitAppMock(...args),
  },
}));

afterEach(() => {
  vi.restoreAllMocks();
  writeFileMock.mockReset();
  shareMock.mockReset();
  exitAppMock.mockReset();
  appRemoveMock.mockClear();
  addListenerMock.mockClear();
  registeredBackListener = null;
});

describe('platform layer (T11.2 & T11.3)', () => {
  it('formats backup and deck filenames cleanly', () => {
    const ts = new Date(2026, 11, 3, 9, 5, 0).getTime();
    expect(formatBackupFileName(ts)).toBe('tracnghiem-backup-20261203-0905.json');
    expect(formatDeckExportFileName('Giải tích 1 & Đại số', ts)).toBe(
      'tracnghiem-deck-giai-tich-1-dai-so-20261203.json',
    );
  });

  it('delegates isNative() and isAndroid() to Capacitor platform info', () => {
    expect(isNative()).toBe(false);
    expect(isAndroid()).toBe(false);

    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    expect(isNative()).toBe(true);
    expect(isAndroid()).toBe(false);

    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android');
    expect(isAndroid()).toBe(true);
  });

  it('triggers anchor download with Blob URL on Web and cleans up element', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    const createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    await saveFile('test-backup.json', '{"ok":true}', 'application/json');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('a')).toBeNull();
    expect(writeFileMock).not.toHaveBeenCalled();
    expect(shareMock).not.toHaveBeenCalled();
  });

  it('writes string content to Directory.Cache and calls Share.share on Native', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    writeFileMock.mockResolvedValue({ uri: 'file:///cache/backup.json' });
    shareMock.mockResolvedValue({});

    await expect(
      saveFile('backup.json', '{"app":"AppTracNghiem"}', 'application/json'),
    ).resolves.toBe('saved');

    expect(writeFileMock).toHaveBeenCalledWith({
      path: 'backup.json',
      data: '{"app":"AppTracNghiem"}',
      directory: 'CACHE',
      encoding: 'utf8',
      recursive: true,
    });
    expect(shareMock).toHaveBeenCalledWith({
      title: 'backup.json',
      files: ['file:///cache/backup.json'],
      dialogTitle: 'backup.json',
    });
  });

  it('writes Blob content as base64 to Directory.Cache and shares URI on Native', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    writeFileMock.mockResolvedValue({ uri: 'file:///cache/data.bin' });
    shareMock.mockResolvedValue({});

    const blob = new Blob([new Uint8Array([65, 66, 67])], { type: 'application/octet-stream' });
    await saveFile('data.bin', blob, 'application/octet-stream');

    expect(writeFileMock).toHaveBeenCalledWith({
      path: 'data.bin',
      data: 'QUJD',
      directory: 'CACHE',
      recursive: true,
    });
    expect(shareMock).toHaveBeenCalledWith({
      title: 'data.bin',
      files: ['file:///cache/data.bin'],
      dialogTitle: 'data.bin',
    });
  });

  it('R-11.3: reports cancelled (not an error) when the share sheet is dismissed', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    writeFileMock.mockResolvedValue({ uri: 'file:///cache/backup.json' });
    shareMock.mockRejectedValue(new Error('Share canceled'));

    await expect(saveFile('backup.json', '{}', 'application/json')).resolves.toBe('cancelled');
  });

  it('still throws when sharing fails for another reason', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    writeFileMock.mockResolvedValue({ uri: 'file:///cache/backup.json' });
    shareMock.mockRejectedValue(new Error('No app can handle this'));

    await expect(saveFile('backup.json', '{}', 'application/json')).rejects.toThrow('No app');
  });

  it('evaluates LIFO back handlers and stops on the first handler returning true', () => {
    const order: string[] = [];
    const unregFirst = registerBackHandler(() => {
      order.push('first');
      return true;
    });
    const unregPassThrough = registerBackHandler(() => {
      order.push('passthrough');
      return false;
    });
    const unregTop = registerBackHandler(() => {
      order.push('top');
      return true;
    });

    expect(runRegisteredBackHandlers()).toBe(true);
    expect(order).toEqual(['top']);

    order.length = 0;
    unregTop();
    expect(runRegisteredBackHandlers()).toBe(true);
    expect(order).toEqual(['passthrough', 'first']);

    unregPassThrough();
    unregFirst();
    expect(runRegisteredBackHandlers()).toBe(false);
  });

  it('registers backButton listener and exitApp only when native', async () => {
    const webCleanup = listenBackButton(() => {});
    await exitApp();
    webCleanup();
    expect(addListenerMock).not.toHaveBeenCalled();
    expect(exitAppMock).not.toHaveBeenCalled();

    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    const received: boolean[] = [];
    const cleanup = listenBackButton((canGoBack) => received.push(canGoBack));

    await vi.waitFor(() => expect(addListenerMock).toHaveBeenCalledTimes(1));
    registeredBackListener?.({ canGoBack: true });
    expect(received).toEqual([true]);

    cleanup();
    expect(appRemoveMock).toHaveBeenCalledTimes(1);

    await exitApp();
    expect(exitAppMock).toHaveBeenCalledTimes(1);
  });

  it('computes 7-day backup reminder only on Android with decks', () => {
    const dayMs = 24 * 60 * 60 * 1000;
    const now = 1_700_000_000_000;

    expect(
      shouldShowBackupReminder({
        isAndroidDevice: false,
        hasDecks: true,
        lastBackupAt: now - 10 * dayMs,
        oldestDeckCreatedAt: now - 10 * dayMs,
        now,
      }),
    ).toBe(false);

    expect(
      shouldShowBackupReminder({
        isAndroidDevice: true,
        hasDecks: false,
        lastBackupAt: null,
        oldestDeckCreatedAt: null,
        now,
      }),
    ).toBe(false);

    expect(
      shouldShowBackupReminder({
        isAndroidDevice: true,
        hasDecks: true,
        lastBackupAt: now - 6 * dayMs,
        oldestDeckCreatedAt: now - 20 * dayMs,
        now,
      }),
    ).toBe(false);

    expect(
      shouldShowBackupReminder({
        isAndroidDevice: true,
        hasDecks: true,
        lastBackupAt: now - (7 * dayMs + 1000),
        oldestDeckCreatedAt: now - 20 * dayMs,
        now,
      }),
    ).toBe(true);

    expect(
      shouldShowBackupReminder({
        isAndroidDevice: true,
        hasDecks: true,
        lastBackupAt: null,
        oldestDeckCreatedAt: now - 8 * dayMs,
        now,
      }),
    ).toBe(true);

    expect(
      shouldShowBackupReminder({
        isAndroidDevice: true,
        hasDecks: true,
        lastBackupAt: null,
        oldestDeckCreatedAt: now - 2 * dayMs,
        now,
      }),
    ).toBe(false);
  });
});
