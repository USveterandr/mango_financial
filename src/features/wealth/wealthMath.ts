// Pure calculations behind net worth, the Financial Health score, investment
// tools and the cash-flow (Sankey) diagram. No React here.
import type { Category, Transaction } from '../../types';
import { averageMonthly, isIncomeTx } from '../money-tools/moneyMath';

// ---------------------------------------------------------------------------
// Net worth
// ---------------------------------------------------------------------------

export type AssetType = 'cash' | 'investment' | 'crypto' | 'property' | 'vehicle' | 'other';
export type LiabilityType = 'credit_card' | 'loan' | 'mortgage' | 'student_loan' | 'other_debt';
export type ItemType = AssetType | LiabilityType;

export interface NetWorthItem {
  id: string;
  kind: 'asset' | 'liability';
  type: ItemType;
  name: string;
  /** Total value in `currency`. For holdings with a quantity it is quantity × price. */
  value: number;
  currency: string;
  /** Optional ticker or coin symbol, for the portfolio view. */
  symbol?: string;
  quantity?: number;
  /** Interest rate in % a year, for debts. */
  rate?: number;
  updatedAt?: string;
}

export const ASSET_TYPES: { id: AssetType; label: string }[] = [
  { id: 'cash', label: 'Cash and bank' },
  { id: 'investment', label: 'Stocks and funds' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'property', label: 'Real estate' },
  { id: 'vehicle', label: 'Vehicle' },
  { id: 'other', label: 'Other asset' },
];

export const LIABILITY_TYPES: { id: LiabilityType; label: string }[] = [
  { id: 'credit_card', label: 'Credit card' },
  { id: 'loan', label: 'Loan' },
  { id: 'mortgage', label: 'Mortgage' },
  { id: 'student_loan', label: 'Student loan' },
  { id: 'other_debt', label: 'Other debt' },
];

export const typeLabel = (t: ItemType) =>
  [...ASSET_TYPES, ...LIABILITY_TYPES].find(x => x.id === t)?.label ?? t;

/** Converts `amount` in `from` to `to` using rates quoted per 1 USD. Returns the amount unchanged when a rate is missing. */
export function convert(amount: number, from: string, to: string, ratesPerUsd: Record<string, number> | null): number {
  const f = from.toUpperCase();
  const t = to.toUpperCase();
  if (f === t || !ratesPerUsd) return amount;
  const rf = f === 'USD' ? 1 : ratesPerUsd[f];
  const rt = t === 'USD' ? 1 : ratesPerUsd[t];
  if (!rf || !rt) return amount;
  return (amount / rf) * rt;
}

/** True when `from` can be turned into `to` with the rates we have. */
export function canConvert(from: string, to: string, ratesPerUsd: Record<string, number> | null): boolean {
  const f = from.toUpperCase();
  const t = to.toUpperCase();
  if (f === t) return true;
  if (!ratesPerUsd) return false;
  return (f === 'USD' || !!ratesPerUsd[f]) && (t === 'USD' || !!ratesPerUsd[t]);
}

export interface NetWorthSummary {
  assets: number;
  liabilities: number;
  netWorth: number;
  byType: { type: ItemType; kind: 'asset' | 'liability'; total: number }[];
  /** Item currencies with no exchange rate yet; those items are left out of the totals. */
  unconverted: string[];
}

export function summarizeNetWorth(items: NetWorthItem[], main: string, rates: Record<string, number> | null): NetWorthSummary {
  let assets = 0;
  let liabilities = 0;
  const byType = new Map<string, { type: ItemType; kind: 'asset' | 'liability'; total: number }>();
  const unconverted = new Set<string>();
  for (const it of items) {
    const cur = (it.currency || main).toUpperCase();
    if (!canConvert(cur, main, rates)) {
      unconverted.add(cur);
      continue;
    }
    const v = Math.abs(convert(Number(it.value) || 0, cur, main, rates));
    if (it.kind === 'asset') assets += v;
    else liabilities += v;
    const key = `${it.kind}:${it.type}`;
    const row = byType.get(key) || { type: it.type, kind: it.kind, total: 0 };
    row.total += v;
    byType.set(key, row);
  }
  return {
    assets,
    liabilities,
    netWorth: assets - liabilities,
    byType: [...byType.values()].sort((a, b) => b.total - a.total),
    unconverted: [...unconverted],
  };
}

// ---------------------------------------------------------------------------
// Financial Health score (0-100)
// ---------------------------------------------------------------------------

export interface HealthFactor {
  key: 'savings' | 'budget' | 'buffer' | 'debt' | 'tracking';
  label: string;
  score: number; // points earned
  max: number;
  tip: string;
}

export interface HealthScore {
  score: number;
  grade: 'Excellent' | 'Good' | 'Fair' | 'Needs work';
  factors: HealthFactor[];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Five factors, 100 points: savings rate (30), staying within budgets (20),
 * months of spending covered by cash (20), debt load (15) and how regularly
 * the person tracks (15). Missing data scores half, so a new user isn't
 * punished for an empty account.
 */
export function financialHealth(opts: {
  transactions: Transaction[];
  categories: Category[];
  netWorthItems: NetWorthItem[];
  cashBalance: number;
  now?: Date;
}): HealthScore {
  const now = opts.now ?? new Date();
  const income = averageMonthly(opts.transactions, 'income', 3, now);
  const spend = averageMonthly(opts.transactions, 'expenses', 3, now);
  const factors: HealthFactor[] = [];

  // Savings rate: 20%+ of income is full marks.
  const rate = income > 0 ? (income - spend) / income : null;
  factors.push({
    key: 'savings',
    label: 'Savings rate',
    max: 30,
    score: rate === null ? 15 : Math.round(clamp(rate / 0.2, 0, 1) * 30),
    tip: rate === null ? 'Add your income so Mango can work out your savings rate.' : rate >= 0.2 ? 'You keep 20% or more of what you earn.' : `You keep ${Math.max(0, Math.round(rate * 100))}% of your income. Aim for 20%.`,
  });

  // Budgets: share of budgeted categories under their limit this month.
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const spentByCat = new Map<string, number>();
  for (const t of opts.transactions) {
    if (isIncomeTx(t) || (t.date || '').slice(0, 7) !== monthKey) continue;
    spentByCat.set(t.category, (spentByCat.get(t.category) || 0) + Math.abs(Number(t.amount) || 0));
  }
  const budgeted = opts.categories.filter(c => Number(c.budget) > 0);
  const within = budgeted.filter(c => (spentByCat.get(c.name) || 0) <= Number(c.budget)).length;
  factors.push({
    key: 'budget',
    label: 'Budgets',
    max: 20,
    score: budgeted.length ? Math.round((within / budgeted.length) * 20) : 10,
    tip: budgeted.length ? `${within} of ${budgeted.length} budgets are on track this month.` : 'Set a monthly budget for your main categories.',
  });

  // Buffer: liquid cash vs monthly spending. 3 months is full marks.
  const liquid = opts.netWorthItems.filter(i => i.kind === 'asset' && i.type === 'cash').reduce((s, i) => s + Math.abs(i.value), 0) || Math.max(0, opts.cashBalance);
  const months = spend > 0 ? liquid / spend : null;
  factors.push({
    key: 'buffer',
    label: 'Emergency buffer',
    max: 20,
    score: months === null ? 10 : Math.round(clamp(months / 3, 0, 1) * 20),
    tip: months === null ? 'Track a month of spending to see how long your cash would last.' : `Your cash covers about ${months.toFixed(1)} months of spending. Aim for 3.`,
  });

  // Debt: non-mortgage debt vs yearly income. Under 10% is full marks, over 50% is zero.
  const debt = opts.netWorthItems.filter(i => i.kind === 'liability' && i.type !== 'mortgage').reduce((s, i) => s + Math.abs(i.value), 0);
  const yearly = income * 12;
  const ratio = yearly > 0 ? debt / yearly : null;
  factors.push({
    key: 'debt',
    label: 'Debt load',
    max: 15,
    score: debt === 0 ? 15 : ratio === null ? 7 : Math.round(clamp(1 - (ratio - 0.1) / 0.4, 0, 1) * 15),
    tip: debt === 0 ? 'No debt besides any mortgage. Nice.' : ratio === null ? 'Add your income to compare it with your debt.' : `Your debt is ${Math.round(ratio * 100)}% of a year's income.`,
  });

  // Tracking: days with at least one entry in the last 30.
  const since = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);
  const days = new Set(opts.transactions.map(t => (t.date || '').slice(0, 10)).filter(d => d >= since));
  factors.push({
    key: 'tracking',
    label: 'Tracking habit',
    max: 15,
    score: Math.round(clamp(days.size / 12, 0, 1) * 15),
    tip: `You logged spending on ${days.size} of the last 30 days.`,
  });

  const score = factors.reduce((s, f) => s + f.score, 0);
  const grade = score >= 80 ? 'Excellent' : score >= 65 ? 'Good' : score >= 45 ? 'Fair' : 'Needs work';
  return { score, grade, factors };
}

// ---------------------------------------------------------------------------
// Retirement Monte Carlo
// ---------------------------------------------------------------------------

export interface RetirementInput {
  currentAge: number;
  retireAge: number;
  endAge: number;
  savings: number;
  monthlyContribution: number;
  yearlySpendInRetirement: number; // today's money
  meanReturn: number; // % a year
  volatility: number; // % standard deviation
  inflation: number; // %
  runs?: number;
}

export interface RetirementResult {
  successRate: number; // 0-1, money lasts to endAge
  medianAtRetirement: number; // today's money
  p10AtRetirement: number;
  p90AtRetirement: number;
  /** Median, 10th and 90th percentile balances per year, today's money. */
  bands: { age: number; p10: number; p50: number; p90: number }[];
}

/** Seeded RNG so the same inputs give the same answer. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number) {
  let u = 0;
  while (u === 0) u = rand();
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const percentile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))];

export function monteCarloRetirement(input: RetirementInput): RetirementResult {
  const runs = input.runs ?? 1000;
  const years = Math.max(1, Math.round(input.endAge - input.currentAge));
  const toRetire = Math.max(0, Math.round(input.retireAge - input.currentAge));
  const rand = mulberry32(42);
  const mean = input.meanReturn / 100;
  const vol = input.volatility / 100;
  const infl = input.inflation / 100;
  const paths: number[][] = [];
  let successes = 0;

  for (let r = 0; r < runs; r++) {
    let bal = input.savings;
    let ok = true;
    const path = [bal];
    for (let y = 1; y <= years; y++) {
      // Real return: nominal draw minus inflation, so everything stays in today's money.
      const ret = mean + vol * gaussian(rand) - infl;
      bal = bal * (1 + ret);
      if (y <= toRetire) bal += input.monthlyContribution * 12;
      else bal -= input.yearlySpendInRetirement;
      if (bal <= 0) {
        bal = 0;
        ok = false;
      }
      path.push(bal);
    }
    if (ok) successes++;
    paths.push(path);
  }

  const bands: RetirementResult['bands'] = [];
  for (let y = 0; y <= years; y++) {
    const col = paths.map(p => p[y]).sort((a, b) => a - b);
    bands.push({ age: input.currentAge + y, p10: percentile(col, 0.1), p50: percentile(col, 0.5), p90: percentile(col, 0.9) });
  }
  const atRetire = bands[Math.min(toRetire, bands.length - 1)];
  return {
    successRate: successes / runs,
    medianAtRetirement: atRetire.p50,
    p10AtRetirement: atRetire.p10,
    p90AtRetirement: atRetire.p90,
    bands,
  };
}

// ---------------------------------------------------------------------------
// Stock options: RSUs and ISOs
// ---------------------------------------------------------------------------

export interface RsuInput {
  shares: number;
  sharePrice: number;
  taxRate: number; // % withheld/owed at vest (ordinary income)
}

export function rsuValue({ shares, sharePrice, taxRate }: RsuInput) {
  const gross = shares * sharePrice;
  const tax = gross * (taxRate / 100);
  return { gross, tax, net: gross - tax };
}

export interface IsoInput {
  shares: number;
  strikePrice: number;
  currentPrice: number; // fair market value at exercise
  salePrice: number;
  ordinaryRate: number; // %
  longTermRate: number; // %
  amtRate: number; // % (26 or 28 in the US)
}

/**
 * Estimates for exercising ISOs: the cash to exercise, the AMT bargain element,
 * and after-tax proceeds for a qualifying sale (long-term rate on the whole gain)
 * against a same-year disqualifying sale (ordinary rate on the bargain element,
 * long-term or short-term on the rest is simplified to ordinary).
 */
export function isoScenarios(i: IsoInput) {
  const cost = i.shares * i.strikePrice;
  const bargain = Math.max(0, (i.currentPrice - i.strikePrice) * i.shares);
  const proceeds = i.shares * i.salePrice;
  const gain = proceeds - cost;
  const qualifyingTax = Math.max(0, gain) * (i.longTermRate / 100);
  const disqualifyingTax = Math.max(0, gain) * (i.ordinaryRate / 100);
  return {
    cost,
    bargain,
    possibleAmt: bargain * (i.amtRate / 100),
    proceeds,
    gain,
    qualifying: { tax: qualifyingTax, net: proceeds - cost - qualifyingTax },
    disqualifying: { tax: disqualifyingTax, net: proceeds - cost - disqualifyingTax },
  };
}

// ---------------------------------------------------------------------------
// Asset allocation
// ---------------------------------------------------------------------------

export function allocation(items: NetWorthItem[], main: string, rates: Record<string, number> | null) {
  const assets = items.filter(i => i.kind === 'asset' && canConvert(i.currency || main, main, rates));
  const total = assets.reduce((s, i) => s + Math.abs(convert(i.value, i.currency || main, main, rates)), 0);
  const byType = new Map<AssetType, number>();
  for (const a of assets) byType.set(a.type as AssetType, (byType.get(a.type as AssetType) || 0) + Math.abs(convert(a.value, a.currency || main, main, rates)));
  return {
    total,
    slices: [...byType.entries()]
      .map(([type, value]) => ({ type, label: typeLabel(type), value, pct: total ? (value / total) * 100 : 0 }))
      .sort((a, b) => b.value - a.value),
  };
}

// ---------------------------------------------------------------------------
// Cash flow (Sankey)
// ---------------------------------------------------------------------------

export interface SankeyData {
  nodes: { name: string }[];
  links: { source: number; target: number; value: number }[];
  income: number;
  spent: number;
  saved: number;
}

/**
 * Income sources flow into "Income", which flows out to the top expense
 * categories, "Other spending" and "Saved" (or "Overspent" from savings when
 * spending is higher than income).
 */
export function cashFlowSankey(transactions: Transaction[], start: string, end: string, maxCategories = 7): SankeyData {
  const inRange = transactions.filter(t => {
    const d = (t.date || '').slice(0, 10);
    return d >= start && d <= end;
  });
  const sources = new Map<string, number>();
  const cats = new Map<string, number>();
  for (const t of inRange) {
    const v = Math.abs(Number(t.amount) || 0);
    if (!v) continue;
    if (isIncomeTx(t)) {
      const name = (t.description || 'Income').trim().slice(0, 24) || 'Income';
      sources.set(name, (sources.get(name) || 0) + v);
    } else {
      cats.set(t.category || 'Other', (cats.get(t.category || 'Other') || 0) + v);
    }
  }
  const income = [...sources.values()].reduce((s, v) => s + v, 0);
  const spent = [...cats.values()].reduce((s, v) => s + v, 0);

  // Keep the 4 largest income sources; fold the rest into "Other income".
  const srcSorted = [...sources.entries()].sort((a, b) => b[1] - a[1]);
  const srcTop = srcSorted.slice(0, 4);
  const srcRest = srcSorted.slice(4).reduce((s, [, v]) => s + v, 0);
  if (srcRest > 0) srcTop.push(['Other income', srcRest]);

  const catSorted = [...cats.entries()].sort((a, b) => b[1] - a[1]);
  const catTop = catSorted.slice(0, maxCategories);
  const catRest = catSorted.slice(maxCategories).reduce((s, [, v]) => s + v, 0);
  if (catRest > 0) catTop.push(['Other spending', catRest]);

  const nodes: { name: string }[] = [];
  const links: SankeyData['links'] = [];
  const add = (name: string) => nodes.push({ name }) - 1;
  const hub = add('Income');
  for (const [name, v] of srcTop) links.push({ source: add(name), target: hub, value: v });
  if (spent > income) {
    // Spending came partly from savings.
    links.push({ source: add('From savings'), target: hub, value: spent - income });
  }
  for (const [name, v] of catTop) links.push({ source: hub, target: add(name), value: v });
  if (income > spent) links.push({ source: hub, target: add('Saved'), value: income - spent });

  return { nodes, links, income, spent, saved: income - spent };
}
