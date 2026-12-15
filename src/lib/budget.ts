// The one place Mango adds money up. Every total on screen comes from here,
// so the dashboard, the budget list and the monthly answer always agree.
//
// Rules:
// - Amounts are stored positive; the category says if it is income.
// - Currencies are never mixed: each total is for one currency only.
// - "This month" is the calendar month in the user's own time zone.
import { toDateKey } from './date';

export interface MoneyTx {
  amount: number | string;
  category: string;
  date: string;
  currency?: string | null;
}

export interface BudgetCategory {
  name: string;
  budget: number;
}

const INCOME_NAMES = new Set(['income', 'ingresos']);

export function isIncome(category: string): boolean {
  return INCOME_NAMES.has(category.trim().toLowerCase());
}

/** Positive number, or 0 for garbage. */
export function amountOf(tx: Pick<MoneyTx, 'amount'>): number {
  const n = typeof tx.amount === 'number' ? tx.amount : parseFloat(String(tx.amount));
  return Number.isFinite(n) ? Math.abs(n) : 0;
}

export function currencyOf(tx: Pick<MoneyTx, 'currency'>, fallback: string): string {
  return (tx.currency || fallback || 'USD').toUpperCase();
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface CurrencyTotals {
  currency: string;
  income: number;
  expenses: number;
  /** income - expenses */
  net: number;
}

/** Totals per currency, primary currency first. Never adds USD to DOP. */
export function totalsByCurrency(txs: MoneyTx[], primary: string): CurrencyTotals[] {
  const map = new Map<string, { income: number; expenses: number }>();
  map.set(primary.toUpperCase(), { income: 0, expenses: 0 });
  for (const tx of txs) {
    const cur = currencyOf(tx, primary);
    const row = map.get(cur) ?? { income: 0, expenses: 0 };
    if (isIncome(tx.category)) row.income += amountOf(tx);
    else row.expenses += amountOf(tx);
    map.set(cur, row);
  }
  return [...map.entries()].map(([currency, r]) => ({
    currency,
    income: round2(r.income),
    expenses: round2(r.expenses),
    net: round2(r.income - r.expenses),
  }));
}

export interface MonthAnswer {
  month: string; // YYYY-MM
  currency: string;
  spent: number;
  income: number;
  budget: number; // sum of category budgets (0 if none set)
  /** budget - spent; negative means over budget */
  left: number;
  status: 'no-budget' | 'on-track' | 'over';
  /** Money left per remaining day, never below 0 */
  safePerDay: number;
  byCategory: Array<{ name: string; spent: number; budget: number; left: number; over: boolean }>;
}

/**
 * The one answer Mango gives: this month, in this currency, did you stay on budget?
 */
export function monthAnswer(
  txs: MoneyTx[],
  categories: BudgetCategory[],
  currency: string,
  today: Date = new Date(),
): MonthAnswer {
  const y = today.getFullYear();
  const m = today.getMonth();
  const month = `${y}-${String(m + 1).padStart(2, '0')}`;
  const cur = currency.toUpperCase();

  const spentBy = new Map<string, number>();
  let spent = 0;
  let income = 0;
  for (const tx of txs) {
    if (currencyOf(tx, cur) !== cur) continue;
    if (!toDateKey(tx.date).startsWith(month)) continue;
    const amt = amountOf(tx);
    if (isIncome(tx.category)) {
      income += amt;
    } else {
      spent += amt;
      spentBy.set(tx.category, (spentBy.get(tx.category) ?? 0) + amt);
    }
  }

  const budgeted = categories.filter((c) => !isIncome(c.name) && c.budget > 0);
  const budget = budgeted.reduce((s, c) => s + c.budget, 0);
  const names = new Set([...budgeted.map((c) => c.name), ...spentBy.keys()]);
  const byCategory = [...names]
    .map((name) => {
      const b = budgeted.find((c) => c.name === name)?.budget ?? 0;
      const s = spentBy.get(name) ?? 0;
      return { name, spent: round2(s), budget: round2(b), left: round2(b - s), over: b > 0 && s > b };
    })
    .sort((a, b) => b.spent - a.spent);

  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - today.getDate() + 1);
  const left = budget - spent;

  return {
    month,
    currency: cur,
    spent: round2(spent),
    income: round2(income),
    budget: round2(budget),
    left: round2(left),
    status: budget <= 0 ? 'no-budget' : left < 0 ? 'over' : 'on-track',
    safePerDay: budget > 0 ? round2(Math.max(0, left) / daysLeft) : 0,
    byCategory,
  };
}
