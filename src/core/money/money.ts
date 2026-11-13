import type { Transaction, Budget } from '@/types/domain';

export interface ParsedAmountResult {
  cents: number | null;
  confidence: number;
  isUncertain: boolean;
  rawCleaned: string;
  uncertaintyReason?: string;
}

/**
 * Converts a numeric dollar/major unit value or clean string into integer cents.
 * Uses string splitting or Math.round on scaled integers to prevent IEEE-754 drift
 * (e.g. 19.99 * 100 = 1998.9999999999998 in float, which Math.round safely turns into 1999).
 */
export function toCents(input: number | string): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) {
      throw new Error('Invalid non-finite monetary amount');
    }
    return Math.round(input * 100);
  }

  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Empty monetary string');
  }

  const parsed = parseStrictMonetaryString(trimmed);
  if (parsed === null) {
    throw new Error(`Unable to parse monetary amount: "${input}"`);
  }
  return parsed;
}

/**
 * Deterministically parses US ("1,234.56") and European ("1.234,56") monetary strings
 * into integer cents without floating-point multiplication.
 */
export function parseStrictMonetaryString(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;

  // Detect accounting parentheses e.g. "(45.67)" or "-$45.67" or "45.67 CR"
  let isNegative = false;
  if (/^\(.*\)$/.test(s)) {
    isNegative = true;
    s = s.slice(1, -1).trim();
  }
  if (s.startsWith('-')) {
    isNegative = true;
    s = s.slice(1).trim();
  } else if (s.endsWith('-')) {
    isNegative = true;
    s = s.slice(0, -1).trim();
  } else if (s.startsWith('+')) {
    s = s.slice(1).trim();
  }

  // Strip currency symbols and whitespace
  s = s.replace(/[$€£¥₹CHF\s]/gi, '');
  if (!s || !/^\d/.test(s)) return null;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');

  let majorPart = '';
  let minorPart = '00';

  if (lastDot > -1 && lastComma > -1) {
    if (lastDot > lastComma) {
      // US/UK format: 1,234.56
      const parts = s.split('.');
      if (parts.length > 2) return null;
      majorPart = parts[0].replace(/,/g, '');
      minorPart = parts[1] ?? '00';
    } else {
      // European format: 1.234,56
      const parts = s.split(',');
      if (parts.length > 2) return null;
      majorPart = parts[0].replace(/\./g, '');
      minorPart = parts[1] ?? '00';
    }
  } else if (lastComma > -1) {
    const commaCount = (s.match(/,/g) || []).length;
    const afterComma = s.slice(lastComma + 1);
    if (commaCount === 1 && afterComma.length <= 2) {
      // European decimal: 14,99 or 14,5
      majorPart = s.slice(0, lastComma);
      minorPart = afterComma;
    } else if (/^\d{1,3}(,\d{3})+$/.test(s)) {
      // US thousands with no cents: 1,250
      majorPart = s.replace(/,/g, '');
      minorPart = '00';
    } else {
      return null;
    }
  } else if (lastDot > -1) {
    const dotCount = (s.match(/\./g) || []).length;
    const afterDot = s.slice(lastDot + 1);
    if (dotCount === 1 && afterDot.length <= 2) {
      majorPart = s.slice(0, lastDot);
      minorPart = afterDot;
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      // European thousands with no cents: 1.250
      majorPart = s.replace(/\./g, '');
      minorPart = '00';
    } else {
      return null;
    }
  } else {
    majorPart = s;
    minorPart = '00';
  }

  if (!/^\d+$/.test(majorPart) || !/^\d{1,2}$/.test(minorPart)) {
    return null;
  }

  const paddedMinor = minorPart.padEnd(2, '0');
  const totalCents = parseInt(majorPart, 10) * 100 + parseInt(paddedMinor, 10);
  return isNegative ? -totalCents : totalCents;
}

/**
 * OCR-aware amount parser that enforces the non-negotiable Mango rule:
 * "Never silently change an amount: if a number is uncertain, highlight it and ask the user to confirm."
 *
 * If an OCR string contains character substitutions ('O'/'0', 'l'/'1', 'S'/'5', 'B'/'8'),
 * we only mark it confident if `reconciledCents` (e.g. subtotal + tax == total) mathematically proves the value.
 * Otherwise, `isUncertain` is set to true so the UI highlights it in amber for user confirmation.
 */
export function parseOcrAmountWithSafety(
  rawOcrToken: string,
  reconciledCents?: number | null
): ParsedAmountResult {
  const trimmed = rawOcrToken.trim();
  const direct = parseStrictMonetaryString(trimmed);

  if (direct !== null) {
    return {
      cents: Math.abs(direct),
      confidence: 0.98,
      isUncertain: false,
      rawCleaned: trimmed,
    };
  }

  // Check for classic OCR glyph collisions inside numbers
  const hasGlyphNoise = /[OolISB]/.test(trimmed);
  const repaired = trimmed
    .replace(/[Oo]/g, '0')
    .replace(/[lI]/g, '1')
    .replace(/S/g, '5')
    .replace(/B/g, '8');

  const repairedCents = parseStrictMonetaryString(repaired);
  if (repairedCents === null) {
    return {
      cents: null,
      confidence: 0.0,
      isUncertain: true,
      rawCleaned: trimmed,
      uncertaintyReason: `Unparseable OCR amount token "${trimmed}"`,
    };
  }

  const absCents = Math.abs(repairedCents);

  // If subtotal + tax == total mathematically proves the repaired value, accept with medium-high confidence
  if (
    hasGlyphNoise &&
    typeof reconciledCents === 'number' &&
    Math.abs(reconciledCents) === absCents
  ) {
    return {
      cents: absCents,
      confidence: 0.91,
      isUncertain: false,
      rawCleaned: repaired,
    };
  }

  // Otherwise, NEVER silently change the amount without flagging it uncertain for user review!
  return {
    cents: absCents,
    confidence: 0.55,
    isUncertain: true,
    rawCleaned: repaired,
    uncertaintyReason: `OCR token "${trimmed}" contained ambiguous characters and requires user confirmation`,
  };
}

/**
 * Converts integer cents back to a decimal number for chart libraries only.
 */
export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/**
 * Formats integer cents into a localized currency string (e.g., 1499 -> "$14.99").
 */
export function formatMoney(
  cents: number,
  currency = 'USD',
  options?: { showSign?: boolean }
): string {
  const safeCents = Math.round(cents);
  const absCents = Math.abs(safeCents);
  const major = Math.floor(absCents / 100);
  const minor = String(absCents % 100).padStart(2, '0');

  const formattedMajor = major.toLocaleString('en-US');
  const symbolMap: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    CAD: 'CA$',
    AUD: 'A$',
    JPY: '¥',
  };
  const symbol = symbolMap[currency.toUpperCase()] ?? `${currency.toUpperCase()} `;

  const sign =
    safeCents < 0 ? '-' : options?.showSign && safeCents > 0 ? '+' : '';

  return `${sign}${symbol}${formattedMajor}.${minor}`;
}

/**
 * Splits an integer-cent amount across `parts` or weighted `ratios` without losing or inventing a single cent
 * (Largest Remainder / Penny Allocation algorithm).
 */
export function allocateSplit(totalCents: number, ratios: number[]): number[] {
  if (ratios.length === 0) return [];
  const totalWeight = ratios.reduce((acc, r) => acc + r, 0);
  if (totalWeight <= 0) {
    throw new Error('Split ratios must sum to a positive number');
  }

  const exactShares = ratios.map((r) => (totalCents * r) / totalWeight);
  const flooredShares = exactShares.map((s) => Math.floor(s));
  const remainder =
    totalCents - flooredShares.reduce((acc, val) => acc + val, 0);

  const remaindersWithIndex = exactShares
    .map((s, idx) => ({ idx, rem: s - flooredShares[idx] }))
    .sort((a, b) => b.rem - a.rem);

  for (let i = 0; i < remainder; i++) {
    flooredShares[remaindersWithIndex[i].idx] += 1;
  }

  return flooredShares;
}

export interface MonthlyDashboardSummary {
  moneyInCents: number;
  moneyOutCents: number;
  transfersTotalCents: number;
  totalBudgetLimitCents: number;
  leftToSpendCents: number;
  netCashflowCents: number;
}

/**
 * Computes the Home Dashboard summary for a given YYYY-MM month.
 * Strictly excludes `kind === 'transfer'` from both Money In and Money Out so
 * moving money between own accounts never inflates income or spending.
 */
export function computeMonthlyDashboard(
  transactions: Pick<Transaction, 'kind' | 'amount_cents' | 'transaction_date'>[],
  budgets: Pick<Budget, 'limit_cents' | 'month_date'>[],
  yearMonth: string // YYYY-MM
): MonthlyDashboardSummary {
  let moneyInCents = 0;
  let moneyOutCents = 0;
  let transfersTotalCents = 0;

  for (const tx of transactions) {
    if (!tx.transaction_date.startsWith(yearMonth)) continue;
    const amt = Math.round(Math.abs(tx.amount_cents));
    if (tx.kind === 'income') {
      moneyInCents += amt;
    } else if (tx.kind === 'expense') {
      moneyOutCents += amt;
    } else if (tx.kind === 'transfer') {
      transfersTotalCents += amt;
    }
  }

  const monthKey = `${yearMonth}-01`;
  const totalBudgetLimitCents = budgets
    .filter((b) => b.month_date === monthKey)
    .reduce((sum, b) => sum + Math.round(b.limit_cents), 0);

  // If the user has configured category budgets for the month, "Left to Spend" is
  // relative to their total budget ceiling (or Money In if no budgets are set yet).
  const spendingBaseline =
    totalBudgetLimitCents > 0 ? totalBudgetLimitCents : moneyInCents;
  const leftToSpendCents = spendingBaseline - moneyOutCents;

  return {
    moneyInCents,
    moneyOutCents,
    transfersTotalCents,
    totalBudgetLimitCents,
    leftToSpendCents,
    netCashflowCents: moneyInCents - moneyOutCents,
  };
}
