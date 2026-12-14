/**
 * Local-timezone date helpers so YYYY-MM-DD inputs never shift by ±1 day due to UTC conversion.
 */

export function localTodayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Normalizes a YYYY-MM-DD string to local noon ISO so storing in UTC Postgres
 * never rolls back or forward across calendar days.
 */
export function toLocalNoonISO(dateStr?: string | null): string {
  if (!dateStr) return new Date().toISOString();
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0).toISOString();
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

/**
 * Extracts a YYYY-MM-DD key for inclusive date-range comparisons.
 */
export function toDateKey(dateStr?: string | null): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  const isoPrefix = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoPrefix) {
    // If it's a midnight UTC timestamp or bare date, preserve the calendar date directly
    if (trimmed.length === 10 || /T00:00:00(?:\.0+)?Z$/i.test(trimmed)) {
      return isoPrefix[1];
    }
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return isoPrefix ? isoPrefix[1] : '';
  return localTodayISO(parsed);
}

/**
 * Parses a transaction date into a local Date without UTC-midnight off-by-one shifts.
 * Bare YYYY-MM-DD and YYYY-MM-DDT00:00:00Z strings resolve to local noon of that date.
 */
export function parseLocalDate(dateStr?: string | null): Date {
  if (!dateStr) return new Date(NaN);
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || /^\d{4}-\d{2}-\d{2}T00:00:00(?:\.0+)?Z$/i.test(trimmed)) {
    const [y, m, d] = trimmed.slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  }
  return new Date(trimmed);
}

/**
 * Formats a transaction date for display without UTC-midnight off-by-one shifts.
 */
export function formatTxDate(dateStr?: string | null, locale?: string): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed) || /^\d{4}-\d{2}-\d{2}T00:00:00(?:\.0+)?Z$/i.test(trimmed)) {
    const [y, m, d] = trimmed.slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(locale || undefined);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  return parsed.toLocaleDateString(locale || undefined);
}
