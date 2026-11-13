// Spots an entry that looks like one already saved, so the app can ask before
// saving it twice (the same receipt scanned again, or typed in after a scan).
//
// A match needs the same amount (to the cent) and a date no more than a day
// apart, plus either a similar name or the very same day. The one-day leeway
// covers receipt dates versus the day something was typed in, and time zones.

export interface EntryLike {
  id?: string;
  amount: number;
  description: string;
  date: string;
}

// Words that say nothing about which shop or purchase it was.
const FILLER = new Set([
  'the', 'and', 'inc', 'llc', 'ltd', 'corp', 'co', 'store', 'shop', 'market',
  'payment', 'purchase', 'pos', 'debit', 'credit', 'card', 'online',
]);

// Names the app or a scan gives when it doesn't know the real one.
const GENERIC = new Set(['', 'scanned item', 'receipt', 'other', 'otro', 'expense', 'gasto']);

function cents(amount: number): number {
  return Math.round(Math.abs(Number(amount) || 0) * 100);
}

// The calendar day an entry belongs to, as a day count.
// A bare "YYYY-MM-DD" is that day; a full timestamp is its day on this device.
export function dayNumber(date: string): number | null {
  if (!date) return null;
  const bare = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if (bare) return Math.floor(Date.UTC(+bare[1], +bare[2] - 1, +bare[3]) / 86400000);
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

function normalize(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function words(text: string): string[] {
  return normalize(text)
    .split(' ')
    .filter((w) => w.length >= 3 && !FILLER.has(w) && !/^\d+$/.test(w));
}

export function similarNames(a: string, b: string): boolean {
  const na = normalize(a);
  const nb = normalize(b);
  if (GENERIC.has(na) || GENERIC.has(nb)) return true;
  if (na === nb) return true;
  if (na.length >= 3 && nb.length >= 3 && (na.includes(nb) || nb.includes(na))) return true;
  const wb = new Set(words(b));
  return words(a).some((w) => wb.has(w));
}

// The saved entry this one most likely repeats, or null.
export function findDuplicate<T extends EntryLike>(candidate: EntryLike, existing: T[]): T | null {
  const amount = cents(candidate.amount);
  const day = dayNumber(candidate.date);
  if (amount === 0 || day === null) return null;

  let best: { tx: T; score: number } | null = null;
  for (const tx of existing) {
    if (candidate.id && tx.id === candidate.id) continue;
    if (cents(tx.amount) !== amount) continue;
    const txDay = dayNumber(tx.date);
    if (txDay === null) continue;
    const gap = Math.abs(txDay - day);
    if (gap > 1) continue;
    const similar = similarNames(candidate.description, tx.description);
    if (!similar && gap !== 0) continue;
    const score = (similar ? 2 : 0) + (gap === 0 ? 1 : 0);
    if (!best || score > best.score) best = { tx, score };
  }
  return best ? best.tx : null;
}
