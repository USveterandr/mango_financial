import type { Transaction, Cadence } from '@/types/domain';
import { normalizeMerchantName } from '@/core/deduplication/deduplication';

export interface DetectedRecurringBill {
  normalizedMerchant: string;
  displayMerchant: string;
  categoryId: string | null;
  cadence: Cadence;
  expectedAmountCents: number;
  amountVarianceCents: number;
  lastChargedDate: string;
  nextDueDate: string;
  occurrencesCount: number;
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(ms)) return isoDate;
  return new Date(ms + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Analyzes transaction history to detect recurring bills and subscriptions
 * (weekly, biweekly, monthly, yearly) and estimates the next due date and price variance.
 */
export function detectRecurringBills(
  transactions: Pick<
    Transaction,
    | 'merchant_name'
    | 'normalized_merchant'
    | 'amount_cents'
    | 'transaction_date'
    | 'kind'
    | 'category_id'
  >[]
): DetectedRecurringBill[] {
  const expensesByMerchant = new Map<
    string,
    Array<{
      merchantName: string;
      amountCents: number;
      date: string;
      categoryId: string | null;
    }>
  >();

  for (const tx of transactions) {
    if (tx.kind !== 'expense') continue;
    const norm = tx.normalized_merchant || normalizeMerchantName(tx.merchant_name);
    if (!norm) continue;
    const list = expensesByMerchant.get(norm) ?? [];
    list.push({
      merchantName: tx.merchant_name,
      amountCents: Math.abs(Math.round(tx.amount_cents)),
      date: tx.transaction_date,
      categoryId: tx.category_id,
    });
    expensesByMerchant.set(norm, list);
  }

  const results: DetectedRecurringBill[] = [];

  for (const [normMerchant, items] of expensesByMerchant.entries()) {
    if (items.length < 2) continue;

    const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
    const intervalsDays: number[] = [];

    for (let i = 1; i < sorted.length; i++) {
      const prevMs = Date.parse(`${sorted[i - 1].date}T00:00:00Z`);
      const currMs = Date.parse(`${sorted[i].date}T00:00:00Z`);
      const diffDays = Math.round((currMs - prevMs) / (1000 * 60 * 60 * 24));
      if (diffDays > 0) intervalsDays.push(diffDays);
    }

    if (intervalsDays.length === 0) continue;

    const avgInterval =
      intervalsDays.reduce((sum, d) => sum + d, 0) / intervalsDays.length;

    let cadence: Cadence | null = null;
    let stepDays = 30;

    if (avgInterval >= 5 && avgInterval <= 9) {
      cadence = 'weekly';
      stepDays = 7;
    } else if (avgInterval >= 12 && avgInterval <= 16) {
      cadence = 'biweekly';
      stepDays = 14;
    } else if (avgInterval >= 26 && avgInterval <= 35) {
      cadence = 'monthly';
      stepDays = 30;
    } else if (avgInterval >= 85 && avgInterval <= 96) {
      cadence = 'quarterly';
      stepDays = 91;
    } else if (avgInterval >= 355 && avgInterval <= 375) {
      cadence = 'yearly';
      stepDays = 365;
    }

    if (!cadence) continue;

    const amounts = sorted.map((s) => s.amountCents);
    const minAmt = Math.min(...amounts);
    const maxAmt = Math.max(...amounts);
    const latest = sorted[sorted.length - 1];

    results.push({
      normalizedMerchant: normMerchant,
      displayMerchant: latest.merchantName,
      categoryId: latest.categoryId,
      cadence,
      expectedAmountCents: latest.amountCents,
      amountVarianceCents: maxAmt - minAmt,
      lastChargedDate: latest.date,
      nextDueDate: addDaysToIsoDate(latest.date, stepDays),
      occurrencesCount: sorted.length,
    });
  }

  return results.sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
}

