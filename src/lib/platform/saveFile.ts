/**
 * Save/download content on Web via Blob + `<a download>`.
 * T11.2 will wrap/extend this with Capacitor Filesystem + Share on Android.
 */
export async function saveFile(
  fileName: string,
  content: string | Blob,
  mime = 'application/json',
): Promise<void> {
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
