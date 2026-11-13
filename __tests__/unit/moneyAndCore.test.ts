import {
  toCents,
  fromCents,
  formatMoney,
  parseStrictMonetaryString,
  parseOcrAmountWithSafety,
  allocateSplit,
  computeMonthlyDashboard,
} from '@/core/money/money';
import {
  normalizeMerchantName,
  computeDedupeFingerprint,
  detectDuplicateTransaction,
  detectSelfTransfer,
} from '@/core/deduplication/deduplication';
import { proposeCategoryForMerchant } from '@/core/categorizer/categorizer';

describe('Integer-Cent Money Engine (src/core/money/money.ts)', () => {
  test('converts standard US and European monetary strings to integer cents without float drift', () => {
    expect(toCents(19.99)).toBe(1999);
    expect(toCents('19.99')).toBe(1999);
    expect(toCents('$1,234.56')).toBe(123456);
    expect(toCents('€1.234,56')).toBe(123456);
    expect(toCents('14,50')).toBe(1450);
    expect(toCents('(45.67)')).toBe(-4567);
    expect(toCents('-$89.01')).toBe(-8901);
    expect(fromCents(123456)).toBe(1234.56);
  });

  test('formats integer cents into readable currency strings', () => {
    expect(formatMoney(1499, 'USD')).toBe('$14.99');
    expect(formatMoney(0, 'USD')).toBe('$0.00');
    expect(formatMoney(-4567, 'USD')).toBe('-$45.67');
    expect(formatMoney(250000, 'EUR', { showSign: true })).toBe('+€2,500.00');
  });

  test('allocates penny splits across ratios without losing a cent', () => {
    const splitThreeWays = allocateSplit(1000, [1, 1, 1]);
    expect(splitThreeWays).toEqual([334, 333, 333]);
    expect(splitThreeWays.reduce((a, b) => a + b, 0)).toBe(1000);
  });

  test('never silently alters an ambiguous OCR amount unless mathematically reconciled', () => {
    // Clean OCR amount
    const clean = parseOcrAmountWithSafety('$42.50');
    expect(clean.cents).toBe(4250);
    expect(clean.isUncertain).toBe(false);
    expect(clean.confidence).toBeGreaterThanOrEqual(0.95);

    // Ambiguous OCR token "42.5O" (letter O instead of zero) WITHOUT reconciliation -> MUST flag isUncertain = true
    const unreconciled = parseOcrAmountWithSafety('$42.5O');
    expect(unreconciled.cents).toBe(4250);
    expect(unreconciled.isUncertain).toBe(true);
    expect(unreconciled.confidence).toBeLessThan(0.75);

    // Ambiguous OCR token "42.5O" WITH subtotal(4000) + tax(250) = 4250 reconciliation -> proven safe
    const reconciled = parseOcrAmountWithSafety('$42.5O', 4250);
    expect(reconciled.cents).toBe(4250);
    expect(reconciled.isUncertain).toBe(false);
    expect(reconciled.confidence).toBeGreaterThanOrEqual(0.9);
  });

  test('rejects malformed monetary strings safely', () => {
    expect(parseStrictMonetaryString('abc')).toBeNull();
    expect(parseStrictMonetaryString('12.34.56')).toBeNull();
  });

  test('computes monthly dashboard totals and excludes self-transfers from income and spending', () => {
    const summary = computeMonthlyDashboard(
      [
        { kind: 'income', amount_cents: 500000, transaction_date: '2026-11-01' },
        { kind: 'expense', amount_cents: 120000, transaction_date: '2026-11-03' },
        { kind: 'expense', amount_cents: 4500, transaction_date: '2026-11-04' },
        // Moving $1,000 between checking and credit card must NOT count as income or spending
        { kind: 'transfer', amount_cents: 100000, transaction_date: '2026-11-04' },
        // Previous month should be ignored
        { kind: 'expense', amount_cents: 99999, transaction_date: '2026-10-28' },
      ],
      [
        { limit_cents: 250000, month_date: '2026-11-01' },
        { limit_cents: 50000, month_date: '2026-11-01' },
      ],
      '2026-11'
    );

    expect(summary.moneyInCents).toBe(500000);
    expect(summary.moneyOutCents).toBe(124500);
    expect(summary.transfersTotalCents).toBe(100000);
    expect(summary.totalBudgetLimitCents).toBe(300000);
    expect(summary.leftToSpendCents).toBe(300000 - 124500);
    expect(summary.netCashflowCents).toBe(500000 - 124500);
  });
});

describe('Deduplication, Self-Transfer & Categorizer Engine', () => {
  test('normalizes merchant names across POS prefixes and store numbers', () => {
    expect(normalizeMerchantName("TRADER JOE'S #124 - AUSTIN TX")).toBe('trader joe s austin tx');
    expect(normalizeMerchantName('SQ *BLUE BOTTLE COFFEE #0042')).toBe('blue bottle coffee');
  });

  test('detects exact same-day and fuzzy ±2 day duplicate transactions', () => {
    const userId = 'user-1';
    const existingFp = computeDedupeFingerprint(userId, '2026-11-02', 3499, 'Trader Joes #124');
    const existing = [
      {
        id: 'tx-100',
        transaction_date: '2026-11-02',
        amount_cents: 3499,
        normalized_merchant: normalizeMerchantName('Trader Joes #124'),
        dedupe_fingerprint: existingFp,
      },
    ];

    const exact = detectDuplicateTransaction(
      {
        userId,
        transactionDate: '2026-11-02',
        amountCents: 3499,
        merchantName: 'TRADER JOES #999',
      },
      existing
    );
    expect(exact.isDuplicate).toBe(true);
    expect(exact.matchType).toBe('exact_fingerprint');

    const fuzzy = detectDuplicateTransaction(
      {
        userId,
        transactionDate: '2026-11-04', // Posted 2 days later on card statement
        amountCents: 3499,
        merchantName: 'Trader Joes',
      },
      existing
    );
    expect(fuzzy.isDuplicate).toBe(true);
    expect(fuzzy.matchType).toBe('fuzzy_date_merchant');
  });

  test('detects self-transfers across user accounts', () => {
    const match = detectSelfTransfer(
      {
        accountId: 'acc-card',
        transactionDate: '2026-11-05',
        amountCents: 85000,
        kind: 'income',
        merchantOrDescription: 'PAYMENT THANK YOU - AUTOPAY',
      },
      [
        {
          id: 'tx-bank-leg',
          account_id: 'acc-checking',
          transaction_date: '2026-11-04',
          amount_cents: 85000,
          kind: 'expense',
          merchant_name: 'CHASE CREDIT CRD AUTOPAY',
        },
      ],
      [
        { id: 'acc-checking', name: 'Main Checking', last_four: '1234', account_type: 'checking' },
        { id: 'acc-card', name: 'Sapphire Card', last_four: '9876', account_type: 'credit_card' },
      ]
    );

    expect(match.isSelfTransfer).toBe(true);
    expect(match.peerTransactionId).toBe('tx-bank-leg');
    expect(match.targetAccountId).toBe('acc-checking');
  });

  test('prioritizes 1-tap user category rules over keyword heuristics', () => {
    const categories = [
      { id: 'cat-groc', name: 'Groceries', kind: 'expense' as const },
      { id: 'cat-din', name: 'Dining & Coffee', kind: 'expense' as const },
    ];
    const rules = [
      {
        normalized_merchant: normalizeMerchantName('Whole Foods Market'),
        category_id: 'cat-din', // User explicitly overrode Whole Foods to Dining
      },
    ];

    const fromRule = proposeCategoryForMerchant('WHOLE FOODS MARKET #1024', categories, rules);
    expect(fromRule.categoryId).toBe('cat-din');
    expect(fromRule.source).toBe('user_rule');
    expect(fromRule.confidence).toBe(1.0);

    const fromHeuristic = proposeCategoryForMerchant('TRADER JOES #401', categories, rules);
    expect(fromHeuristic.categoryId).toBe('cat-groc');
    expect(fromHeuristic.source).toBe('keyword_heuristic');
  });
});

