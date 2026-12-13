// Subscription detection: pure logic, no UI, no dependencies.
//
// Scans the user's transactions for recurring charges. A candidate is a set
// of expenses with the same normalized merchant name and a similar amount,
// repeating on a regular interval (weekly / monthly / yearly).
//
// Honest limit: this only DETECTS recurring charges from the user's own
// records. Mango cannot cancel a merchant's service for the user —
// cancellation always happens with the merchant (see CANCEL_GUIDES), and
// Mango tracks the savings once the user marks it cancelled.

import { parseLocalDate } from './date';

export type BillingCycle = 'weekly' | 'monthly' | 'yearly';
export type Confidence = 'high' | 'medium' | 'low';

export interface DetectedSubscription {
  /** Stable key for the merchant + currency group (normalized name::currency). */
  key: string;
  /** Display name, taken from the most common raw description. */
  name: string;
  /** Typical charge amount (median of the occurrences). */
  amount: number;
  /** Currency code (e.g. USD, DOP) of the detected charges. */
  currency?: string;
  frequency: BillingCycle;
  confidence: Confidence;
  occurrences: number;
  lastChargeDate: string; // YYYY-MM-DD
  nextExpectedDate: string; // YYYY-MM-DD
  category: string;
}

export interface TrackedSubscription {
  id: string;
  name: string;
  amount: number;
  currency?: string;
  billing_cycle: BillingCycle;
  next_billing_date: string;
  category: string;
  is_active: boolean;
  is_unused?: boolean;
  /** Set when the user cancelled with the merchant and marked it here. */
  cancelled_at?: string | null;
}

/** A minimal transaction shape — matches the app's Transaction type. */
export interface RecurringScanTransaction {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
  currency?: string;
}

const NOISE_TOKENS = new Set([
  'recurring', 'autopay', 'auto', 'pay', 'payment', 'subscription', 'subs',
  'monthly', 'annual', 'yearly', 'weekly', 'bill', 'billing', 'charge',
  'purchase', 'online', 'internet', 'debit', 'credit', 'card', 'visa',
  'mastercard', 'amex', 'paypal', 'apple', 'google', 'com', 'www',
  'inc', 'llc', 'ltd', 'corp', 'co', 'the', 'and', 'for', 'to', 'of',
  'usa', 'us',
]);

/** Lowercase a merchant/description and strip the noise around the real name. */
export function normalizeMerchant(raw: string): string {
  let text = (raw || '').toLowerCase();
  // Card/account tails like "*1234", "xxxx1234", "#1234" carry no identity.
  text = text.replace(/[*x#]+\s*\d{2,4}/g, ' ');
  // "paypal *netflix" / "apple.com/bill netflix" — keep the merchant, drop the processor.
  // ("amazon" is NOT stripped here: "Amazon Prime" is a merchant in its own right.)
  text = text.replace(/^(paypal|apple\.com\/bill|google)\s*\*?\s*/g, '');
  text = text.replace(/[^a-z0-9\s]/g, ' ');
  const words = text
    .split(/\s+/)
    .filter((w) => w.length > 1 && !NOISE_TOKENS.has(w) && !/^\d+$/.test(w));
  return words.join(' ').trim();
}

/** A clean display name for a merchant group. */
export function displayMerchantName(raw: string): string {
  const normalized = normalizeMerchant(raw);
  if (!normalized) return raw.trim() || 'Unknown';
  return normalized
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function daysBetween(a: string, b: string): number {
  const ms = new Date(b).getTime() - new Date(a).getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

const INTERVAL_DAYS: Record<BillingCycle, number> = {
  weekly: 7,
  monthly: 30,
  yearly: 365,
};

function classifyInterval(gaps: number[]): BillingCycle | null {
  const avg = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  if (avg >= 5 && avg <= 9) return 'weekly';
  if (avg >= 24 && avg <= 38) return 'monthly';
  if (avg >= 330 && avg <= 400) return 'yearly';
  return null;
}

/**
 * Scan transactions for recurring charges.
 *
 * A candidate needs at least 3 occurrences for weekly/monthly (2 is enough
 * for yearly, since a year of history rarely holds more), amounts within
 * 10% (or $2) of the median so price changes still match, and gaps that
 * stay close to a regular interval.
 */
export function detectSubscriptions(
  transactions: RecurringScanTransaction[],
  options: { minOccurrences?: number; defaultCurrency?: string } = {},
): DetectedSubscription[] {
  const minOccurrences = options.minOccurrences ?? 3;
  const fallbackCurrency = (options.defaultCurrency || 'USD').toUpperCase();

  // Only expenses count: income categories never repeat as a charge.
  const expenses = transactions.filter(
    (tx) =>
      tx.category !== 'Income' &&
      tx.category !== 'Ingresos' &&
      typeof tx.amount === 'number' &&
      tx.amount !== 0 &&
      tx.date,
  );

  const groups = new Map<string, { currency: string; items: RecurringScanTransaction[] }>();
  for (const tx of expenses) {
    const merchantKey = normalizeMerchant(tx.description);
    if (!merchantKey) continue;
    const txCurr = (tx.currency || fallbackCurrency).toUpperCase();
    const groupKey = `${merchantKey}::${txCurr}`;
    const entry = groups.get(groupKey) ?? { currency: txCurr, items: [] };
    entry.items.push(tx);
    groups.set(groupKey, entry);
  }

  const candidates: DetectedSubscription[] = [];

  for (const [key, { currency: groupCurrency, items: list }] of groups) {
    if (list.length < 2) continue;

    const amounts = list.map((tx) => Math.abs(tx.amount));
    const typical = median(amounts);
    // Drop outliers: keep charges within 10% of the median (or $2, whichever is bigger).
    const tolerance = Math.max(typical * 0.1, 2);
    const steady = list.filter((tx) => Math.abs(Math.abs(tx.amount) - typical) <= tolerance);
    if (steady.length < 2) continue;

    const sorted = [...steady].sort(
      (a, b) => parseLocalDate(a.date).getTime() - parseLocalDate(b.date).getTime(),
    );
    const gaps: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      gaps.push(daysBetween(sorted[i - 1].date, sorted[i].date));
    }
    const frequency = classifyInterval(gaps);
    if (!frequency) continue;

    const needed = frequency === 'yearly' ? 2 : minOccurrences;
    if (sorted.length < needed) continue;

    // Confidence: more occurrences + steadier gaps + steadier amounts = surer.
    const avgGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
    const expected = INTERVAL_DAYS[frequency];
    const gapSpread = Math.max(...gaps) - Math.min(...gaps);
    const amountSpread = Math.max(...amounts) - Math.min(...amounts);
    const amountStable = amountSpread <= Math.max(typical * 0.05, 1);
    let confidence: Confidence = 'low';
    if (sorted.length >= 4 && gapSpread <= expected * 0.4 && amountStable) confidence = 'high';
    else if (sorted.length >= 3 && Math.abs(avgGap - expected) <= expected * 0.25) confidence = 'medium';
    else if (sorted.length >= 2 && frequency === 'yearly') confidence = 'medium';

    // Display name: the most common raw description in the group.
    const rawCounts = new Map<string, number>();
    for (const tx of sorted) rawCounts.set(tx.description, (rawCounts.get(tx.description) || 0) + 1);
    const commonRaw = [...rawCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];

    const lastCharge = sorted[sorted.length - 1];
    const categoryCounts = new Map<string, number>();
    for (const tx of sorted) categoryCounts.set(tx.category, (categoryCounts.get(tx.category) || 0) + 1);
    const category = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];

    candidates.push({
      key,
      name: displayMerchantName(commonRaw),
      amount: Math.round(typical * 100) / 100,
      currency: groupCurrency,
      frequency,
      confidence,
      occurrences: sorted.length,
      lastChargeDate: lastCharge.date.split('T')[0],
      nextExpectedDate: addDays(lastCharge.date.split('T')[0], INTERVAL_DAYS[frequency]),
      category,
    });
  }

  return candidates.sort((a, b) => {
    const rank: Record<Confidence, number> = { high: 0, medium: 1, low: 2 };
    return rank[a.confidence] - rank[b.confidence] || b.amount - a.amount;
  });
}

/** What one billing period costs per month. */
export function monthlyCost(amount: number, cycle: BillingCycle): number {
  if (cycle === 'weekly') return (amount * 52) / 12;
  if (cycle === 'yearly') return amount / 12;
  return amount;
}

/** Next billing date after `from`, stepping forward by the billing cycle. */
export function nextBillingDate(lastDate: string, cycle: BillingCycle, from: Date = new Date()): string {
  let next = lastDate.split('T')[0];
  const step = INTERVAL_DAYS[cycle];
  let guard = 0;
  while (new Date(next).getTime() <= from.getTime() && guard < 60) {
    next = addDays(next, step);
    guard += 1;
  }
  return next;
}

export interface CancelGuide {
  /** Direct link to the merchant's manage / cancel page, when known. */
  url?: string;
  /** Short plain-language steps for cancelling with the merchant. */
  instructions: string;
}

// Known cancel pages for common services. These are the merchant's own
// pages — Mango opens them for the user, it does not cancel on their behalf.
const KNOWN_GUIDES: Record<string, CancelGuide> = {
  netflix: {
    url: 'https://www.netflix.com/cancelplan',
    instructions: 'Sign in to Netflix, open your account page, and choose Cancel Membership.',
  },
  spotify: {
    url: 'https://www.spotify.com/account/subscription/',
    instructions: 'Sign in to Spotify, open your subscription page, and choose Cancel Premium.',
  },
  'amazon prime': {
    url: 'https://www.amazon.com/gp/primecentral',
    instructions: 'Sign in to Amazon, open Prime Central, and choose End Membership.',
  },
  'disney plus': {
    url: 'https://www.disneyplus.com/account',
    instructions: 'Sign in to Disney+, open your account, and choose Cancel Subscription.',
  },
  hulu: {
    url: 'https://secure.hulu.com/account',
    instructions: 'Sign in to Hulu, open your account page, and choose Cancel under Your Subscription.',
  },
  'youtube premium': {
    url: 'https://www.youtube.com/paid_memberships',
    instructions: 'Sign in to YouTube, open Paid memberships, and choose Deactivate on Premium.',
  },
  'apple music': {
    url: 'https://support.apple.com/en-us/118428',
    instructions: 'On your iPhone, open Settings, tap your name, tap Subscriptions, then Apple Music, then Cancel Subscription.',
  },
  icloud: {
    url: 'https://support.apple.com/en-us/108047',
    instructions: 'On your iPhone, open Settings, tap your name, tap iCloud, tap Manage Account Storage, then Change Storage Plan and choose Downgrade Options.',
  },
  'google one': {
    url: 'https://one.google.com/settings',
    instructions: 'Sign in to Google One, open Settings, and choose Cancel membership.',
  },
  'microsoft 365': {
    url: 'https://account.microsoft.com/services',
    instructions: 'Sign in to your Microsoft account, open Services & subscriptions, and choose Cancel subscription.',
  },
  adobe: {
    url: 'https://account.adobe.com/plans',
    instructions: 'Sign in to your Adobe account, open Plans and payment, and choose Cancel plan.',
  },
  dropbox: {
    url: 'https://www.dropbox.com/account/plan',
    instructions: 'Sign in to Dropbox, open your plan page, and choose Cancel plan.',
  },
  audible: {
    url: 'https://www.audible.com/account/membership',
    instructions: 'Sign in to Audible, open your membership page, and choose Cancel Membership.',
  },
  max: {
    url: 'https://www.max.com/account',
    instructions: 'Sign in to Max, open your account, and choose Cancel Subscription.',
  },
  'paramount plus': {
    url: 'https://www.paramountplus.com/account',
    instructions: 'Sign in to Paramount+, open your account, and choose Cancel Subscription.',
  },
  peacock: {
    url: 'https://www.peacocktv.com/account',
    instructions: 'Sign in to Peacock, open Plans & Payment, and choose Cancel Plan.',
  },
  'xbox game pass': {
    url: 'https://account.microsoft.com/services',
    instructions: 'Sign in to your Microsoft account, open Services & subscriptions, find Game Pass, and choose Cancel.',
  },
  'playstation plus': {
    url: 'https://www.playstation.com/en-us/support/subscriptions/cancel-playstation-plus/',
    instructions: 'Sign in to PlayStation, open Subscription Management, and turn off auto-renew for PlayStation Plus.',
  },
  canva: {
    url: 'https://www.canva.com/settings/billing',
    instructions: 'Sign in to Canva, open Billing & plans, and choose Cancel subscription.',
  },
  zoom: {
    url: 'https://zoom.us/billing',
    instructions: 'Sign in to Zoom, open Billing, and choose Cancel Plan under your current plan.',
  },
  'new york times': {
    url: 'https://www.nytimes.com/subscription',
    instructions: 'Sign in to The New York Times, open your subscription page, and choose Cancel.',
  },
  linkedin: {
    url: 'https://www.linkedin.com/premium/manage',
    instructions: 'Sign in to LinkedIn, open Premium settings, and choose Cancel subscription.',
  },
};

/** How to cancel a subscription with its merchant. Falls back to generic steps. */
export function getCancelGuide(name: string): CancelGuide {
  const key = normalizeMerchant(name);
  const match = Object.keys(KNOWN_GUIDES).find((k) => key.includes(k) || k.includes(key));
  if (match) return KNOWN_GUIDES[match];
  return {
    instructions:
      'Sign in to the merchant’s website or app, open Settings or Billing, and look for Cancel or Turn off auto-renew. If there is no cancel button, send a written cancellation request using the email template below.',
  };
}

export function buildCancelEmail(sub: Pick<TrackedSubscription, 'name' | 'amount' | 'currency' | 'billing_cycle'>): { subject: string; body: string } {
  const curr = (sub.currency || 'USD').toUpperCase();
  const subject = `Cancellation Request: ${sub.name} Subscription`;
  const body = `Hello ${sub.name} Support,\n\nPlease cancel my ${sub.billing_cycle} subscription (${curr} ${sub.amount.toFixed(2)}) effective immediately and turn off auto-renewal so no further charges are made.\n\nPlease reply with written confirmation of this cancellation.\n\nThank you.`;
  return { subject, body };
}
