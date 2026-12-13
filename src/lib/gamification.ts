/**
 * Gamification — private, habit-based progress for Mango.
 *
 * HARD RULES (see task):
 * - No public leaderboards, no gamified spending/trading/risk-taking,
 *   no lottery or random rewards.
 * - Every streak, badge and challenge is computed from the user's REAL
 *   data (transactions, tax reserves, Freedom Number). Nothing is
 *   invented or hardcoded.
 * - This module is pure logic + localStorage persistence (keyed by user
 *   id). It has no UI and no dependencies beyond the shared types.
 *
 * Honest proxies, documented where the data cannot prove the habit:
 * - "Weekly log check-in": a week counts when at least one expense was
 *   logged that week. The app cannot prove *every* expense was logged.
 * - "30-day no-leak": progress is the number of days in the trailing
 *   30 days with at least one expense logged, out of 30.
 * - "Tax-reserve streak": months where income was received. The Tax
 *   Vault sets aside 25% of income automatically, so feeding the
 *   reserve is the same signal as logging income — the two streaks will
 *   often match, and the panel says so.
 * - "Raise your Freedom Number by 1 this quarter": the baseline is the
 *   first Freedom Number observed in the current quarter (persisted).
 * - "Debt-free": total balance is not negative and there are no
 *   transactions in a debt/loan category.
 */

import type { Category, Transaction } from './shared';
import { parseLocalDate } from './date';

/* ------------------------------------------------------------------ */
/* Freedom Number levels                                               */
/* ------------------------------------------------------------------ */

/** Level thresholds in months of Freedom Number. */
export const FREEDOM_LEVEL_THRESHOLDS = [1, 3, 6, 12] as const;

export interface FreedomLevel {
  /** 0 = below the first threshold, 1 = 1+ months, 2 = 3+, 3 = 6+, 4 = 12+. */
  level: number;
  /** Threshold already reached (0 when below the first level). */
  currentThreshold: number;
  /** Next threshold to reach, or null at the top level. */
  nextThreshold: number | null;
  /** Months of Freedom Number still needed for the next level (0 at top). */
  monthsToNext: number;
  /** Progress from the current threshold to the next, 0..1 (1 at top). */
  progressToNext: number;
}

export function getFreedomLevel(freedomNumber: number): FreedomLevel {
  const value = Math.max(0, freedomNumber);
  let level = 0;
  let currentThreshold = 0;
  for (let i = 0; i < FREEDOM_LEVEL_THRESHOLDS.length; i++) {
    if (value >= FREEDOM_LEVEL_THRESHOLDS[i]) {
      level = i + 1;
      currentThreshold = FREEDOM_LEVEL_THRESHOLDS[i];
    }
  }
  const nextThreshold =
    level < FREEDOM_LEVEL_THRESHOLDS.length
      ? FREEDOM_LEVEL_THRESHOLDS[level]
      : null;
  const monthsToNext =
    nextThreshold === null ? 0 : Math.max(0, nextThreshold - value);
  const progressToNext =
    nextThreshold === null
      ? 1
      : Math.min(
          1,
          Math.max(0, (value - currentThreshold) / (nextThreshold - currentThreshold)),
        );
  return { level, currentThreshold, nextThreshold, monthsToNext, progressToNext };
}

/* ------------------------------------------------------------------ */
/* Date helpers (local time, Monday-start weeks)                       */
/* ------------------------------------------------------------------ */

export function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function dayKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

/** Monday of the week containing `date`, as a YYYY-MM-DD key. */
export function weekKeyOf(date: Date): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceMonday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - daysSinceMonday);
  return dayKeyOf(d);
}

export function addMonthsToKey(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKeyOf(d);
}

export function addWeeksToKey(key: string, delta: number): string {
  const [y, m, day] = key.split('-').map(Number);
  const d = new Date(y, m - 1, day + delta * 7);
  return dayKeyOf(d);
}

export function currentQuarterKey(date: Date = new Date()): string {
  const quarter = Math.floor(date.getMonth() / 3) + 1;
  return `${date.getFullYear()}-Q${quarter}`;
}

/* ------------------------------------------------------------------ */
/* Transaction signals                                                 */
/* ------------------------------------------------------------------ */

export function isIncomeTransaction(tx: Transaction): boolean {
  return tx.category === 'Income' || tx.category === 'Ingresos';
}

export function isExpenseTransaction(tx: Transaction): boolean {
  return !isIncomeTransaction(tx);
}

/** Month keys in which at least one income transaction was logged. */
export function incomeMonths(transactions: Transaction[]): Set<string> {
  const months = new Set<string>();
  for (const tx of transactions) {
    if (!isIncomeTransaction(tx)) continue;
    const d = parseLocalDate(tx.date);
    if (!Number.isNaN(d.getTime())) months.add(monthKeyOf(d));
  }
  return months;
}

/** Week keys (Monday) in which at least one expense was logged. */
export function expenseWeeks(transactions: Transaction[]): Set<string> {
  const weeks = new Set<string>();
  for (const tx of transactions) {
    if (!isExpenseTransaction(tx)) continue;
    const d = parseLocalDate(tx.date);
    if (!Number.isNaN(d.getTime())) weeks.add(weekKeyOf(d));
  }
  return weeks;
}

/** Day keys in which at least one expense was logged. */
export function expenseDays(transactions: Transaction[]): Set<string> {
  const days = new Set<string>();
  for (const tx of transactions) {
    if (!isExpenseTransaction(tx)) continue;
    const d = parseLocalDate(tx.date);
    if (!Number.isNaN(d.getTime())) days.add(dayKeyOf(d));
  }
  return days;
}

/* ------------------------------------------------------------------ */
/* Streaks                                                             */
/* ------------------------------------------------------------------ */

export interface MonthStreakResult {
  /** Consecutive months with activity, ending with the current or previous month. */
  streak: number;
  /** First missing month after the streak (the month a freeze could cover), or null. */
  gapMonth: string | null;
  /** True when the stored freeze is covering a missing month inside the streak. */
  freezeUsed: boolean;
  /** True when no freeze has been used yet and there is a gap it could cover. */
  freezeAvailable: boolean;
}

/**
 * Consecutive months with activity, ending with the current month — or
 * the previous month when the current one has no activity yet (the
 * month is still in progress, so it must not break the streak).
 * A stored freeze month bridges exactly one missing month inside the chain.
 */
export function computeMonthStreak(
  monthsWithActivity: Set<string>,
  freezeMonth: string | null,
): MonthStreakResult {
  const now = new Date();
  let cursor = monthKeyOf(now);
  if (!monthsWithActivity.has(cursor)) cursor = addMonthsToKey(cursor, -1);
  if (!monthsWithActivity.has(cursor)) {
    return { streak: 0, gapMonth: null, freezeUsed: false, freezeAvailable: freezeMonth === null };
  }

  let streak = 0;
  let freezeUsed = false;
  let c = cursor;
  while (monthsWithActivity.has(c) || (freezeMonth !== null && freezeMonth === c && !freezeUsed)) {
    if (!monthsWithActivity.has(c)) freezeUsed = true;
    streak += 1;
    c = addMonthsToKey(c, -1);
  }
  // `c` is the first missing month after the streak.
  const gapMonth = monthsWithActivity.has(c) ? null : c;
  return {
    streak,
    gapMonth,
    freezeUsed,
    freezeAvailable: freezeMonth === null && gapMonth !== null,
  };
}

/**
 * Consecutive weeks with at least one logged expense, ending with the
 * current week — or the previous week when the current one has no log
 * yet (the week is still in progress).
 */
export function computeWeeklyStreak(weeksWithExpense: Set<string>): number {
  const now = new Date();
  let cursor = weekKeyOf(now);
  if (!weeksWithExpense.has(cursor)) cursor = addWeeksToKey(cursor, -1);
  if (!weeksWithExpense.has(cursor)) return 0;
  let streak = 0;
  let c = cursor;
  while (weeksWithExpense.has(c)) {
    streak += 1;
    c = addWeeksToKey(c, -1);
  }
  return streak;
}

export interface Streaks {
  /** Months with income logged (one check-in per pay cycle), with one freeze. */
  payCycle: MonthStreakResult;
  /** Months where income was received, so the 25% tax share was set aside. */
  taxReserve: MonthStreakResult;
  /** Weeks with at least one expense logged. */
  weeklyLog: number;
}

export function computeStreaks(
  transactions: Transaction[],
  freezeMonth: string | null,
): Streaks {
  const income = incomeMonths(transactions);
  return {
    payCycle: computeMonthStreak(income, freezeMonth),
    // The vault sets aside 25% of every income payment automatically,
    // so the tax-reserve streak is the same income signal — but no freeze
    // applies to it; the single freeze belongs to the pay-cycle streak.
    taxReserve: { ...computeMonthStreak(income, null), freezeAvailable: false },
    weeklyLog: computeWeeklyStreak(expenseWeeks(transactions)),
  };
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

export type BadgeId =
  | 'first-budget'
  | 'first-income'
  | 'vault-starter'
  | 'tax-reserve-3'
  | 'steady-logger'
  | 'first-500'
  | 'debt-free'
  | 'freedom-6'
  | 'freedom-12';

export interface BadgeResult {
  id: BadgeId;
  earned: boolean;
}

export interface BadgeInputs {
  transactions: Transaction[];
  categories: Category[];
  freedomNumber: number;
  taxReserveStreak: number;
  weeklyStreak: number;
  totalBalance: number;
  totalIncome: number;
  totalExpenses: number;
  taxSetAside: number;
}

const DEBT_CATEGORY = /debt|loan|deuda|pr[eé]stamo/i;

export const ALL_BADGE_IDS: BadgeId[] = [
  'first-budget',
  'first-income',
  'vault-starter',
  'tax-reserve-3',
  'steady-logger',
  'first-500',
  'debt-free',
  'freedom-6',
  'freedom-12',
];

export function evaluateBadges(input: BadgeInputs): BadgeResult[] {
  const netSavings = Math.max(0, input.totalIncome - input.totalExpenses);
  const hasDebtActivity = input.transactions.some((tx) =>
    DEBT_CATEGORY.test(tx.category),
  );
  const earned: Record<BadgeId, boolean> = {
    'first-budget': input.categories.some((c) => c.budget > 0),
    'first-income': input.transactions.some(isIncomeTransaction),
    'vault-starter': input.taxSetAside > 0,
    'tax-reserve-3': input.taxReserveStreak >= 3,
    'steady-logger': input.weeklyStreak >= 4,
    'first-500': netSavings >= 500,
    // No negative balance and no debt/loan transactions on record.
    'debt-free': input.totalBalance >= 0 && !hasDebtActivity,
    'freedom-6': input.freedomNumber >= 6,
    'freedom-12': input.freedomNumber >= 12,
  };
  return ALL_BADGE_IDS.map((id) => ({ id, earned: earned[id] }));
}

/* ------------------------------------------------------------------ */
/* Challenges                                                          */
/* ------------------------------------------------------------------ */

export type ChallengeId = 'no-leak-30' | 'raise-freedom-1' | 'first-500';

export interface ChallengeProgress {
  id: ChallengeId;
  /** 0..1 */
  progress: number;
  current: number;
  target: number;
  completed: boolean;
}

export interface ChallengeInputs {
  transactions: Transaction[];
  freedomNumber: number;
  totalIncome: number;
  totalExpenses: number;
  /** Freedom Number at the start of the current quarter (persisted). */
  quarterBaseline: number;
}

export const ALL_CHALLENGE_IDS: ChallengeId[] = [
  'no-leak-30',
  'raise-freedom-1',
  'first-500',
];

export function computeChallenges(input: ChallengeInputs): ChallengeProgress[] {
  const days = expenseDays(input.transactions);
  const now = new Date();
  let loggedDays = 0;
  for (let i = 0; i < 30; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    if (days.has(dayKeyOf(d))) loggedDays += 1;
  }

  const freedomGain = Math.max(0, input.freedomNumber - input.quarterBaseline);
  const netSavings = Math.max(0, input.totalIncome - input.totalExpenses);

  const build = (id: ChallengeId, current: number, target: number): ChallengeProgress => ({
    id,
    progress: Math.min(1, Math.max(0, current / target)),
    current,
    target,
    completed: current >= target,
  });

  return [
    build('no-leak-30', loggedDays, 30),
    build('raise-freedom-1', freedomGain, 1),
    build('first-500', Math.floor(netSavings), 500),
  ];
}

/* ------------------------------------------------------------------ */
/* Referral milestones (progress framing only, no new mechanics)       */
/* ------------------------------------------------------------------ */

export const REFERRAL_MILESTONES = [3, 10, 25] as const;

export interface ReferralMilestone {
  /** Next milestone to reach, or null when past the last one. */
  next: number | null;
  /** Progress toward the next milestone, 0..1 (1 when past the last). */
  progress: number;
}

export function getReferralMilestone(totalReferred: number): ReferralMilestone {
  const next = REFERRAL_MILESTONES.find((m) => totalReferred < m) ?? null;
  if (next === null) return { next: null, progress: 1 };
  return { next, progress: Math.min(1, Math.max(0, totalReferred / next)) };
}

/* ------------------------------------------------------------------ */
/* Persistence — localStorage, keyed by user id (private, device-local)*/
/* ------------------------------------------------------------------ */

export interface GamificationState {
  /** Freedom Number thresholds already celebrated (once per level per user). */
  celebratedLevels: number[];
  /** Month key (YYYY-MM) the single pay-cycle freeze covered, or null. */
  freezeMonth: string | null;
  /** Freedom Number first observed in each quarter, keyed by "YYYY-Qn". */
  quarterBaselines: Record<string, number>;
}

export function emptyGamificationState(): GamificationState {
  return { celebratedLevels: [], freezeMonth: null, quarterBaselines: {} };
}

function storageKey(userId: string): string {
  return `gamification_${userId}`;
}

export function loadGamificationState(userId: string | null): GamificationState {
  if (!userId) return emptyGamificationState();
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return emptyGamificationState();
    const parsed = JSON.parse(raw) as Partial<GamificationState>;
    return {
      celebratedLevels: Array.isArray(parsed.celebratedLevels)
        ? parsed.celebratedLevels.filter((n) => typeof n === 'number')
        : [],
      freezeMonth: typeof parsed.freezeMonth === 'string' ? parsed.freezeMonth : null,
      quarterBaselines:
        parsed.quarterBaselines && typeof parsed.quarterBaselines === 'object'
          ? parsed.quarterBaselines
          : {},
    };
  } catch {
    return emptyGamificationState();
  }
}

export function saveGamificationState(userId: string | null, state: GamificationState): void {
  if (!userId) return;
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {
    /* storage full or blocked — gamification stays in memory only */
  }
}

export function isLevelCelebrated(userId: string | null, threshold: number): boolean {
  return loadGamificationState(userId).celebratedLevels.includes(threshold);
}

/** Marks a level celebrated. Returns true when this is the first time. */
export function markLevelCelebrated(userId: string | null, threshold: number): boolean {
  if (!userId) return false;
  const state = loadGamificationState(userId);
  if (state.celebratedLevels.includes(threshold)) return false;
  state.celebratedLevels = [...state.celebratedLevels, threshold];
  saveGamificationState(userId, state);
  return true;
}

/** Spends the single pay-cycle freeze on `monthKey` (YYYY-MM). No-op if already used. */
export function applyPayCycleFreeze(userId: string | null, monthKey: string): boolean {
  if (!userId) return false;
  const state = loadGamificationState(userId);
  if (state.freezeMonth !== null) return false;
  state.freezeMonth = monthKey;
  saveGamificationState(userId, state);
  return true;
}

/**
 * Returns the stored Freedom Number baseline for `quarterKey`, recording
 * the current value first when the quarter has no baseline yet.
 */
export function ensureQuarterBaseline(
  userId: string | null,
  quarterKey: string,
  freedomNumber: number,
): number {
  if (!userId) return freedomNumber;
  const state = loadGamificationState(userId);
  const existing = state.quarterBaselines[quarterKey];
  if (typeof existing === 'number') return existing;
  state.quarterBaselines = { ...state.quarterBaselines, [quarterKey]: freedomNumber };
  saveGamificationState(userId, state);
  return freedomNumber;
}
