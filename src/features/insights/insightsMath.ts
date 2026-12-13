// Pure calculations behind the Spending Pulse, AI savings goals and what-if
// scenarios. No React here so they stay easy to test.
import type { Category, Transaction } from '../../types';
import { averageMonthly, isIncomeTx } from '../money-tools/moneyMath';

const DAY = 24 * 60 * 60 * 1000;

/** Parses a YYYY-MM-DD (or ISO) date as a local calendar day, so time zones don't shift it. */
function toLocalDay(date: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date || '');
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Monday of the week that holds `d`, used as the key the weekly report is cached under. */
export function weekKey(now = new Date()): string {
  const d = startOfDay(now);
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface PulseCategory {
  name: string;
  spent: number;
  typical: number; // average for one week over the 4 weeks before
  change: number; // spent - typical
}

export interface PulseBudget {
  name: string;
  spentThisMonth: number;
  budget: number;
  pct: number;
}

export interface SpendingPulse {
  periodStart: Date;
  periodEnd: Date;
  spent: number;
  income: number;
  typicalWeek: number;
  changePct: number | null; // null when there is no earlier spending to compare to
  categories: PulseCategory[];
  unusual: Transaction[];
  budgetsAtRisk: PulseBudget[];
  hasHistory: boolean;
  transactionCount: number;
}

/**
 * The last 7 days (today included) against the typical week of the 4 weeks
 * before them. Unusual purchases are expenses well above the person's usual
 * purchase size; budgets at risk are categories past 80% of this month's limit.
 */
export function buildSpendingPulse(transactions: Transaction[], categories: Category[], now = new Date()): SpendingPulse {
  const today = startOfDay(now);
  const periodStart = new Date(today.getTime() - 6 * DAY);
  const baselineStart = new Date(periodStart.getTime() - 28 * DAY);

  const inPeriod: Transaction[] = [];
  const baseline: Transaction[] = [];
  for (const tx of transactions) {
    const d = toLocalDay(tx.date);
    if (d > today) continue;
    if (d >= periodStart) inPeriod.push(tx);
    else if (d >= baselineStart) baseline.push(tx);
  }

  const expenses = (list: Transaction[]) => list.filter(t => !isIncomeTx(t));
  const sum = (list: Transaction[]) => list.reduce((s, t) => s + Math.abs(Number(t.amount) || 0), 0);

  const spent = sum(expenses(inPeriod));
  const income = sum(inPeriod.filter(isIncomeTx));
  const baselineSpent = sum(expenses(baseline));
  const typicalWeek = baselineSpent / 4;

  const byCat = new Map<string, { spent: number; base: number }>();
  for (const t of expenses(inPeriod)) {
    const c = byCat.get(t.category) || { spent: 0, base: 0 };
    c.spent += Math.abs(Number(t.amount) || 0);
    byCat.set(t.category, c);
  }
  for (const t of expenses(baseline)) {
    const c = byCat.get(t.category) || { spent: 0, base: 0 };
    c.base += Math.abs(Number(t.amount) || 0);
    byCat.set(t.category, c);
  }
  const pulseCategories: PulseCategory[] = [...byCat.entries()]
    .map(([name, v]) => ({ name, spent: v.spent, typical: v.base / 4, change: v.spent - v.base / 4 }))
    .filter(c => c.spent > 0 || c.typical > 0)
    .sort((a, b) => b.change - a.change);

  // Unusual: more than 2.5x the median purchase over the last 5 weeks, and at least 25 in the currency.
  const amounts = expenses([...inPeriod, ...baseline]).map(t => Math.abs(Number(t.amount) || 0)).sort((a, b) => a - b);
  const median = amounts.length ? amounts[Math.floor(amounts.length / 2)] : 0;
  const unusual = amounts.length >= 5
    ? expenses(inPeriod)
        .filter(t => Math.abs(Number(t.amount) || 0) >= Math.max(25, median * 2.5))
        .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
        .slice(0, 3)
    : [];

  // Budgets: this calendar month so far.
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthSpend = new Map<string, number>();
  for (const t of transactions) {
    if (isIncomeTx(t)) continue;
    const d = toLocalDay(t.date);
    if (d < monthStart || d > today) continue;
    monthSpend.set(t.category, (monthSpend.get(t.category) || 0) + Math.abs(Number(t.amount) || 0));
  }
  const budgetsAtRisk = categories
    .filter(c => Number(c.budget) > 0)
    .map(c => {
      const s = monthSpend.get(c.name) || 0;
      return { name: c.name, spentThisMonth: s, budget: Number(c.budget), pct: (s / Number(c.budget)) * 100 };
    })
    .filter(b => b.pct >= 80)
    .sort((a, b) => b.pct - a.pct);

  return {
    periodStart,
    periodEnd: today,
    spent,
    income,
    typicalWeek,
    changePct: typicalWeek > 0 ? ((spent - typicalWeek) / typicalWeek) * 100 : null,
    categories: pulseCategories,
    unusual,
    budgetsAtRisk,
    hasHistory: baseline.length > 0,
    transactionCount: inPeriod.length,
  };
}

// ---------------------------------------------------------------------------
// Savings goal suggestions
// ---------------------------------------------------------------------------

export interface MoneyPicture {
  avgIncome: number;
  avgSpend: number;
  avgSurplus: number;
  monthsOfData: number;
}

export function moneyPicture(transactions: Transaction[], now = new Date()): MoneyPicture {
  const avgIncome = averageMonthly(transactions, 'income', 3, now);
  const avgSpend = averageMonthly(transactions, 'expenses', 3, now);
  const months = new Set(transactions.map(t => (t.date || '').slice(0, 7)).filter(Boolean));
  return { avgIncome, avgSpend, avgSurplus: avgIncome - avgSpend, monthsOfData: months.size };
}

export interface GoalSuggestion {
  name: string;
  targetAmount: number;
  monthlyContribution: number;
  months: number;
  why: string;
}

const roundTo = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);

/**
 * Rule-based suggestions used when AI is not available, and as the numbers
 * the AI is asked to work from. Saves a realistic share of the surplus
 * (half of it), or 10% of income when spending already eats everything.
 */
export function ruleBasedGoals(p: MoneyPicture): GoalSuggestion[] {
  if (p.avgIncome <= 0 && p.avgSpend <= 0) return [];
  const capacity = p.avgSurplus > 0 ? p.avgSurplus * 0.5 : p.avgIncome * 0.1;
  const monthly = roundTo(capacity, 5);
  const out: GoalSuggestion[] = [];

  const starter = roundTo(Math.min(1000, p.avgSpend || 1000), 50);
  out.push({
    name: 'Starter emergency fund',
    targetAmount: starter,
    monthlyContribution: monthly,
    months: Math.max(1, Math.ceil(starter / monthly)),
    why: 'A small cushion first means a surprise bill does not go on a credit card.',
  });

  if (p.avgSpend > 0) {
    const full = roundTo(p.avgSpend * 3, 100);
    out.push({
      name: '3-month safety net',
      targetAmount: full,
      monthlyContribution: monthly,
      months: Math.max(1, Math.ceil(full / monthly)),
      why: `Three months of your usual spending covers a job change or a long repair.`,
    });
  }

  const fun = roundTo(Math.max(300, (p.avgIncome || p.avgSpend) * 0.25), 50);
  const funMonthly = roundTo(monthly * 0.4, 5);
  out.push({
    name: 'Something to look forward to',
    targetAmount: fun,
    monthlyContribution: funMonthly,
    months: Math.max(1, Math.ceil(fun / funMonthly)),
    why: 'A short, fun goal alongside the safety ones keeps saving from feeling like a chore.',
  });
  return out;
}

/** Pulls goal suggestions out of an AI answer that should be a JSON array. Returns [] when it isn't. */
export function parseGoalSuggestions(text: string): GoalSuggestion[] {
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    const raw = JSON.parse(match[0]);
    if (!Array.isArray(raw)) return [];
    return raw
      .map((g: any): GoalSuggestion => ({
        name: String(g.name || '').slice(0, 60),
        targetAmount: Math.round(Number(g.targetAmount) || 0),
        monthlyContribution: Math.round(Number(g.monthlyContribution) || 0),
        months: Math.round(Number(g.months) || 0),
        why: String(g.why || '').slice(0, 220),
      }))
      .filter(g => g.name && g.targetAmount > 0 && g.monthlyContribution > 0)
      .map(g => ({ ...g, months: g.months > 0 ? g.months : Math.ceil(g.targetAmount / g.monthlyContribution) }))
      .slice(0, 4);
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// What-if scenarios
// ---------------------------------------------------------------------------

export interface WhatIfInput {
  baseIncome: number;
  baseSpend: number;
  categoryCuts: Record<string, number>; // category -> % cut (0-100)
  categorySpend: Record<string, number>; // category -> average monthly spend
  extraIncome: number; // per month
  newMonthlyCost: number; // e.g. a car payment
  oneTimeCost: number; // e.g. a vacation, paid in month 1
  startingBalance: number;
  months: number;
}

export interface WhatIfResult {
  baseMonthlySavings: number;
  newMonthlySavings: number;
  monthlyDifference: number;
  baseEndBalance: number;
  newEndBalance: number;
  savedFromCuts: number;
  series: { month: number; base: number; scenario: number }[];
}

export function runWhatIf(input: WhatIfInput): WhatIfResult {
  const savedFromCuts = Object.entries(input.categoryCuts).reduce((s, [name, pct]) => {
    const spend = input.categorySpend[name] || 0;
    return s + spend * Math.min(100, Math.max(0, pct)) / 100;
  }, 0);
  const baseMonthlySavings = input.baseIncome - input.baseSpend;
  const newMonthlySavings = baseMonthlySavings + savedFromCuts + input.extraIncome - input.newMonthlyCost;
  const series: WhatIfResult['series'] = [];
  let base = input.startingBalance;
  let scenario = input.startingBalance - input.oneTimeCost;
  series.push({ month: 0, base, scenario });
  for (let m = 1; m <= input.months; m++) {
    base += baseMonthlySavings;
    scenario += newMonthlySavings;
    series.push({ month: m, base, scenario });
  }
  return {
    baseMonthlySavings,
    newMonthlySavings,
    monthlyDifference: newMonthlySavings - baseMonthlySavings,
    baseEndBalance: base,
    newEndBalance: scenario,
    savedFromCuts,
    series,
  };
}

/** Average monthly spend per expense category over the last 3 complete months. */
export function categoryMonthlySpend(transactions: Transaction[], now = new Date()): Record<string, number> {
  const start = new Date(now.getFullYear(), now.getMonth() - 3, 1);
  const end = new Date(now.getFullYear(), now.getMonth(), 1);
  const totals: Record<string, number> = {};
  const months = new Set<string>();
  for (const t of transactions) {
    if (isIncomeTx(t)) continue;
    const d = toLocalDay(t.date);
    if (d < start || d >= end) continue;
    months.add(`${d.getFullYear()}-${d.getMonth()}`);
    totals[t.category] = (totals[t.category] || 0) + Math.abs(Number(t.amount) || 0);
  }
  const n = Math.max(1, months.size);
  for (const k of Object.keys(totals)) totals[k] = totals[k] / n;
  return totals;
}

// ---------------------------------------------------------------------------
// Budget alerts
// ---------------------------------------------------------------------------

/**
 * The budget threshold (80 or 100) a new expense pushes its category over this
 * month, or null when it crosses none. `before` excludes the new expense.
 */
export function crossedBudgetThreshold(spentBefore: number, amount: number, budget: number): 80 | 100 | null {
  if (!(budget > 0)) return null;
  const before = (spentBefore / budget) * 100;
  const after = ((spentBefore + Math.abs(amount)) / budget) * 100;
  if (before < 100 && after >= 100) return 100;
  if (before < 80 && after >= 80) return 80;
  return null;
}
