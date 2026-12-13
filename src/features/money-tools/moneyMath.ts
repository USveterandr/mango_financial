// Pure calculations behind Mango's Money Tools. No React here so they can be tested on their own.
import type { Transaction, Category } from '../../types';
import { parseLocalDate } from '../../lib/date';

// Words that usually mark essential spending (needs) or saving, used for 50/30/20 and to keep
// rent, loans and the like out of the subscription list.
const NEED_WORDS = /rent|mortgage|housing|utilit|electric|water|gas|grocer|insurance|health|medical|transport|car|fuel|childcare|phone|internet|debt|loan|bill|tax/i;
const SAVING_WORDS = /saving|invest|retire|401|ira|emergency|fund/i;

export const isIncomeTx = (tx: Transaction) => tx.category === 'Income' || tx.category === 'Ingresos';

const DAY = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Debt payoff: snowball, avalanche and hybrid
// ---------------------------------------------------------------------------

export interface Debt {
  id: string;
  name: string;
  balance: number;
  apr: number; // annual rate in percent, e.g. 24.99
  minPayment: number;
}

export type PayoffStrategy = 'snowball' | 'avalanche' | 'hybrid';

export interface PayoffResult {
  strategy: PayoffStrategy;
  months: number; // months until every debt is paid
  totalInterest: number;
  totalPaid: number;
  payoffOrder: { id: string; name: string; month: number }[];
  balanceByMonth: number[]; // total balance left at the end of each month
  feasible: boolean; // false when payments never get ahead of interest
}

/** Balance at or under this counts as a "quick win" in the hybrid method. */
export const HYBRID_QUICK_WIN_LIMIT = 1000;

export function orderDebts(debts: Debt[], strategy: PayoffStrategy): Debt[] {
  const live = debts.filter(d => d.balance > 0);
  if (strategy === 'snowball') {
    return [...live].sort((a, b) => a.balance - b.balance || b.apr - a.apr);
  }
  if (strategy === 'avalanche') {
    return [...live].sort((a, b) => b.apr - a.apr || a.balance - b.balance);
  }
  // Hybrid: clear small balances first for quick wins, then go highest rate first.
  const quick = live.filter(d => d.balance <= HYBRID_QUICK_WIN_LIMIT).sort((a, b) => a.balance - b.balance);
  const rest = live.filter(d => d.balance > HYBRID_QUICK_WIN_LIMIT).sort((a, b) => b.apr - a.apr || a.balance - b.balance);
  return [...quick, ...rest];
}

export function simulatePayoff(debts: Debt[], extraMonthly: number, strategy: PayoffStrategy, maxMonths = 600): PayoffResult {
  const order = orderDebts(debts, strategy);
  const balances = new Map(order.map(d => [d.id, d.balance]));
  // The monthly budget stays the same, so a paid-off debt's minimum rolls into the next one.
  const monthlyBudget = order.reduce((s, d) => s + d.minPayment, 0) + Math.max(0, extraMonthly);
  const payoffOrder: PayoffResult['payoffOrder'] = [];
  const balanceByMonth: number[] = [];
  let totalInterest = 0;
  let totalPaid = 0;
  let month = 0;

  const remaining = () => [...balances.values()].reduce((s, b) => s + b, 0);

  while (remaining() > 0.005 && month < maxMonths) {
    month++;
    // 1. Interest accrues
    for (const d of order) {
      const bal = balances.get(d.id)!;
      if (bal <= 0) continue;
      const interest = bal * (d.apr / 100 / 12);
      totalInterest += interest;
      balances.set(d.id, bal + interest);
    }
    // 2. Minimums on every open debt
    let budget = monthlyBudget;
    for (const d of order) {
      const bal = balances.get(d.id)!;
      if (bal <= 0) continue;
      const pay = Math.min(bal, d.minPayment, budget);
      balances.set(d.id, bal - pay);
      budget -= pay;
      totalPaid += pay;
    }
    // 3. Everything left goes to the target debts in order
    for (const d of order) {
      if (budget <= 0) break;
      const bal = balances.get(d.id)!;
      if (bal <= 0) continue;
      const pay = Math.min(bal, budget);
      balances.set(d.id, bal - pay);
      budget -= pay;
      totalPaid += pay;
    }
    for (const d of order) {
      if ((balances.get(d.id) ?? 0) <= 0.005 && !payoffOrder.some(p => p.id === d.id)) {
        balances.set(d.id, 0);
        payoffOrder.push({ id: d.id, name: d.name, month });
      }
    }
    balanceByMonth.push(remaining());
  }

  return {
    strategy,
    months: month,
    totalInterest,
    totalPaid,
    payoffOrder,
    balanceByMonth,
    feasible: remaining() <= 0.005,
  };
}

// ---------------------------------------------------------------------------
// Expense leaks
// ---------------------------------------------------------------------------

export type LeakKind = 'subscription' | 'small-purchases' | 'over-budget' | 'rising-category' | 'duplicate' | 'fee';

export interface Leak {
  kind: LeakKind;
  title: string;
  detail: string;
  monthlyImpact: number; // estimated money per month this leak costs
  transactionIds: string[];
}

export const normalizeMerchant = (description: string) =>
  description
    .toLowerCase()
    .replace(/[0-9#*]+/g, ' ')
    .replace(/[^a-z\s&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const monthKey = (date: string) => date.substring(0, 7);

export interface RecurringCharge {
  merchant: string;
  label: string;
  averageAmount: number;
  months: number;
  lastDate: string;
  transactionIds: string[];
}

/** Charges with the same merchant and a similar amount in at least 2 different months. */
export function findRecurringCharges(transactions: Transaction[], { includeEssentials = false } = {}): RecurringCharge[] {
  const groups = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    if (isIncomeTx(tx)) continue;
    if (!includeEssentials && (NEED_WORDS.test(tx.category) || SAVING_WORDS.test(tx.category) || NEED_WORDS.test(tx.description))) continue;
    const key = normalizeMerchant(tx.description);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(tx);
  }
  const result: RecurringCharge[] = [];
  for (const [merchant, txs] of groups) {
    const months = new Set(txs.map(t => monthKey(t.date)));
    if (months.size < 2) continue;
    const amounts = txs.map(t => Math.abs(t.amount));
    const avg = amounts.reduce((s, a) => s + a, 0) / amounts.length;
    const similar = amounts.every(a => Math.abs(a - avg) <= Math.max(1, avg * 0.15));
    if (!similar) continue;
    const sorted = [...txs].sort((a, b) => b.date.localeCompare(a.date));
    result.push({
      merchant,
      label: sorted[0].description,
      averageAmount: avg,
      months: months.size,
      lastDate: sorted[0].date,
      transactionIds: txs.map(t => t.id),
    });
  }
  return result.sort((a, b) => b.averageAmount - a.averageAmount);
}

const FEE_PATTERN = /\b(fee|fees|overdraft|nsf|late charge|late payment|finance charge|interest charge|atm|service charge|penalty)\b/i;

export function detectLeaks(transactions: Transaction[], categories: Category[], now = new Date()): Leak[] {
  const leaks: Leak[] = [];
  const expenses = transactions.filter(t => !isIncomeTx(t));
  const last30 = expenses.filter(t => {
    const dt = parseLocalDate(t.date);
    return now.getTime() - dt.getTime() <= 30 * DAY && dt <= now;
  });
  const prev30 = expenses.filter(t => {
    const age = now.getTime() - parseLocalDate(t.date).getTime();
    return age > 30 * DAY && age <= 60 * DAY;
  });

  // Subscriptions and other repeating charges
  for (const r of findRecurringCharges(transactions)) {
    const active = now.getTime() - parseLocalDate(r.lastDate).getTime() <= 45 * DAY;
    if (!active) continue;
    leaks.push({
      kind: 'subscription',
      title: r.label,
      detail: `Repeats in ${r.months} months. Still worth it?`,
      monthlyImpact: r.averageAmount,
      transactionIds: r.transactionIds,
    });
  }

  // Many small purchases in one category
  const smallByCat = new Map<string, Transaction[]>();
  for (const t of last30) {
    if (Math.abs(t.amount) > 15) continue;
    if (!smallByCat.has(t.category)) smallByCat.set(t.category, []);
    smallByCat.get(t.category)!.push(t);
  }
  for (const [cat, txs] of smallByCat) {
    if (txs.length < 6) continue;
    const total = txs.reduce((s, t) => s + Math.abs(t.amount), 0);
    leaks.push({
      kind: 'small-purchases',
      title: `Small ${cat} purchases`,
      detail: `${txs.length} small purchases in the last 30 days add up.`,
      monthlyImpact: total,
      transactionIds: txs.map(t => t.id),
    });
  }

  // Categories over their budget this month
  const thisMonth = monthKey(now.toISOString());
  for (const cat of categories) {
    if (!cat.budget || cat.budget <= 0) continue;
    const spent = expenses
      .filter(t => t.category === cat.name && monthKey(t.date) === thisMonth)
      .reduce((s, t) => s + Math.abs(t.amount), 0);
    if (spent > cat.budget) {
      leaks.push({
        kind: 'over-budget',
        title: `${cat.name} is over budget`,
        detail: `Spent ${spent.toFixed(0)} of a ${cat.budget.toFixed(0)} budget this month.`,
        monthlyImpact: spent - cat.budget,
        transactionIds: [],
      });
    }
  }

  // Categories growing fast versus the 30 days before
  const sumBy = (txs: Transaction[]) => {
    const m = new Map<string, number>();
    for (const t of txs) m.set(t.category, (m.get(t.category) || 0) + Math.abs(t.amount));
    return m;
  };
  const nowByCat = sumBy(last30);
  const prevByCat = sumBy(prev30);
  for (const [cat, amount] of nowByCat) {
    const before = prevByCat.get(cat) || 0;
    if (before > 0 && amount > before * 1.25 && amount - before >= 50) {
      leaks.push({
        kind: 'rising-category',
        title: `${cat} is climbing`,
        detail: `Up ${Math.round(((amount - before) / before) * 100)}% versus the 30 days before.`,
        monthlyImpact: amount - before,
        transactionIds: [],
      });
    }
  }

  // Possible double charges: same merchant and amount within 2 days. Small everyday buys
  // (coffee, transit) and merchants you visit very often are left out to avoid noise.
  const recent60 = expenses.filter(t => now.getTime() - parseLocalDate(t.date).getTime() <= 60 * DAY);
  const visits = new Map<string, number>();
  for (const t of last30) visits.set(normalizeMerchant(t.description), (visits.get(normalizeMerchant(t.description)) || 0) + 1);
  const paired = new Set<string>();
  const sortedExp = [...recent60].sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 0; i < sortedExp.length; i++) {
    const s = sortedExp[i];
    const merchant = normalizeMerchant(s.description);
    if (paired.has(s.id) || Math.abs(s.amount) < 20 || (visits.get(merchant) || 0) >= 4) continue;
    for (let j = i + 1; j < sortedExp.length; j++) {
      const t = sortedExp[j];
      if (parseLocalDate(t.date).getTime() - parseLocalDate(s.date).getTime() > 2 * DAY) break;
      if (paired.has(t.id)) continue;
      if (normalizeMerchant(t.description) === merchant && Math.abs(Math.abs(s.amount) - Math.abs(t.amount)) < 0.01) {
        paired.add(s.id);
        paired.add(t.id);
        leaks.push({
          kind: 'duplicate',
          title: `Possible double charge: ${t.description}`,
          detail: 'Same amount twice within 2 days. Worth checking with the merchant.',
          monthlyImpact: Math.abs(t.amount),
          transactionIds: [s.id, t.id],
        });
        break;
      }
    }
  }

  // Bank and card fees
  const fees = expenses.filter(t => FEE_PATTERN.test(t.description) && now.getTime() - parseLocalDate(t.date).getTime() <= 90 * DAY);
  if (fees.length) {
    const total = fees.reduce((s, t) => s + Math.abs(t.amount), 0);
    leaks.push({
      kind: 'fee',
      title: 'Fees and penalty charges',
      detail: `${fees.length} fee charges in the last 90 days. Many can be waived if you ask.`,
      monthlyImpact: total / 3,
      transactionIds: fees.map(t => t.id),
    });
  }

  return leaks.sort((a, b) => b.monthlyImpact - a.monthlyImpact);
}

export const feeTransactions = (transactions: Transaction[]) =>
  transactions.filter(t => !isIncomeTx(t) && FEE_PATTERN.test(t.description));

// ---------------------------------------------------------------------------
// Monthly history, averages
// ---------------------------------------------------------------------------

export interface MonthTotals {
  month: string; // YYYY-MM
  income: number;
  expenses: number;
}

export function monthlyTotals(transactions: Transaction[], monthsBack = 6, now = new Date()): MonthTotals[] {
  const out: MonthTotals[] = [];
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    out.push({ month: key, income: 0, expenses: 0 });
  }
  const byKey = new Map(out.map(m => [m.month, m]));
  for (const t of transactions) {
    const m = byKey.get(monthKey(t.date));
    if (!m) continue;
    if (isIncomeTx(t)) m.income += Math.abs(t.amount);
    else m.expenses += Math.abs(t.amount);
  }
  return out;
}

/** Average of the last N complete months (skips the current, partial month). Months with no data are ignored. */
export function averageMonthly(transactions: Transaction[], field: 'income' | 'expenses', months = 3, now = new Date()): number {
  const totals = monthlyTotals(transactions, months + 1, now).slice(0, months).map(m => m[field]).filter(v => v > 0);
  if (!totals.length) return 0;
  return totals.reduce((s, v) => s + v, 0) / totals.length;
}

// ---------------------------------------------------------------------------
// 50/30/20
// ---------------------------------------------------------------------------

export type Bucket = 'needs' | 'wants' | 'savings';


export function defaultBucket(categoryName: string): Bucket {
  if (SAVING_WORDS.test(categoryName)) return 'savings';
  if (NEED_WORDS.test(categoryName)) return 'needs';
  return 'wants';
}

export function bucketTotals(
  transactions: Transaction[],
  mapping: Record<string, Bucket>,
  month: string,
): Record<Bucket, number> {
  const totals: Record<Bucket, number> = { needs: 0, wants: 0, savings: 0 };
  for (const t of transactions) {
    if (isIncomeTx(t) || monthKey(t.date) !== month) continue;
    const b = mapping[t.category] ?? defaultBucket(t.category);
    totals[b] += Math.abs(t.amount);
  }
  return totals;
}

// ---------------------------------------------------------------------------
// Savings automation
// ---------------------------------------------------------------------------

export interface SavingsPlan {
  monthlySavings: number;
  perPaycheck: number; // assumes 2 paychecks a month
  milestones: { label: string; target: number; monthsAway: number | null }[];
}

export function buildSavingsPlan(opts: {
  monthlyTakeHome: number;
  currentSavings: number;
  monthlyEssentials: number;
  saveRatePercent: number;
  starterFund?: number;
}): SavingsPlan {
  const starter = opts.starterFund ?? 1000;
  const monthlySavings = Math.max(0, opts.monthlyTakeHome * (opts.saveRatePercent / 100));
  const monthsTo = (target: number) => {
    const gap = target - opts.currentSavings;
    if (gap <= 0) return 0;
    if (monthlySavings <= 0) return null;
    return Math.ceil(gap / monthlySavings);
  };
  const targets = [
    { label: 'Starter emergency fund', target: starter },
    { label: '3 months of essentials', target: opts.monthlyEssentials * 3 },
    { label: '6 months of essentials', target: opts.monthlyEssentials * 6 },
  ].filter(t => t.target > 0);
  return {
    monthlySavings,
    perPaycheck: monthlySavings / 2,
    milestones: targets.map(t => ({ ...t, monthsAway: monthsTo(t.target) })),
  };
}
