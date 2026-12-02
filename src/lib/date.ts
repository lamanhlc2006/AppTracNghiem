/** Format an epoch timestamp (ms) as local DD/MM/YYYY. */
export function formatDate(epochMs: number): string {
  const date = new Date(epochMs);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
