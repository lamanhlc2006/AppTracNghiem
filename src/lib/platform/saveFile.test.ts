// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatBackupFileName, formatDeckExportFileName, saveFile } from './saveFile';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('saveFile (T9.3)', () => {
  it('formats backup and deck filenames cleanly', () => {
    const ts = new Date(2026, 11, 3, 9, 5, 0).getTime();
    expect(formatBackupFileName(ts)).toBe('tracnghiem-backup-20261203-0905.json');
    expect(formatDeckExportFileName('Giải tích 1 & Đại số', ts)).toBe(
      'tracnghiem-deck-giai-tich-1-dai-so-20261203.json',
    );
  });

  it('triggers anchor download with Blob URL and cleans up element', async () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    await saveFile('test-backup.json', '{"ok":true}', 'application/json');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('a')).toBeNull();
  });
});
