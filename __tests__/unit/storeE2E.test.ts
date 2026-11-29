import { useMangoStore } from '@/stores/useMangoStore';
import { computeMonthlyDashboard } from '@/core/money/money';
import { parseReceiptText } from '@/core/parsers/receiptParser';
import { TEST_RECEIPT_FIXTURES } from '../fixtures/receiptFixtures';
import { parseCsvStatement } from '@/core/parsers/statementParser';
import {
  detectDuplicateTransaction,
  detectSelfTransfer,
} from '@/core/deduplication/deduplication';

describe('End-to-End Production Store & User Journey Integration', () => {
  beforeEach(() => {
    useMangoStore.getState().deleteAllUserDataAndAccount();
  });

  test('1. Production Store Starts Unauthenticated with Zero Mock Data', () => {
    const state = useMangoStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.transactions).toHaveLength(0);
    expect(state.accounts).toHaveLength(0);
    expect(state.budgets).toHaveLength(0);
    expect(state.profile.monthly_scan_count).toBe(0);
  });

  test('2. Sign-In -> Receipt Scan -> 1-Tap Category Rule Learning -> Balance Update', () => {
    const store = useMangoStore.getState();
    store.signInUser('user@domain.com', 'usr-prod-1');

    const signedInState = useMangoStore.getState();
    expect(signedInState.isAuthenticated).toBe(true);
    expect(signedInState.accounts).toHaveLength(3); // $0.00 default checking, card, cash
    expect(signedInState.transactions).toHaveLength(0);

    const parsed = parseReceiptText(TEST_RECEIPT_FIXTURES.clean_grocery.rawText);
    expect(parsed.totalCents).toBe(3027);

    store.saveMerchantCategoryRule(parsed.merchantName, 'cat-dining');
    expect(
      useMangoStore.getState().merchantRules.some((r) => r.category_id === 'cat-dining')
    ).toBe(true);

    store.addTransaction({
      account_id: 'acc-checking',
      category_id: 'cat-dining',
      document_id: 'doc-receipt-1',
      statement_import_id: null,
      kind: 'expense',
      amount_cents: parsed.totalCents,
      tax_cents: parsed.taxCents,
      currency: 'USD',
      merchant_name: parsed.merchantName,
      description: 'Scanned receipt',
      transaction_date: parsed.transactionDate,
      transfer_peer_tx_id: null,
      transfer_target_account_id: null,
      field_confidences: parsed.fieldConfidences,
      is_reviewed: true,
      external_tx_id: null,
    });

    const checkingBalance =
      useMangoStore.getState().accounts.find((a) => a.id === 'acc-checking')
        ?.current_balance_cents ?? 0;
    expect(checkingBalance).toBe(-3027);
  });

  test('3. Bulk Statement Import -> Skips Duplicates & Excludes Self-Transfers from Spending', () => {
    const store = useMangoStore.getState();
    store.signInUser('user@domain.com', 'usr-prod-1');
    const currentYearMonth = new Date().toISOString().slice(0, 7);

    // First, user scans a receipt from Trader Joe's on the 3rd
    store.addTransaction({
      account_id: 'acc-card',
      category_id: 'cat-groceries',
      document_id: 'doc-1',
      statement_import_id: null,
      kind: 'expense',
      amount_cents: 14280,
      tax_cents: 840,
      currency: 'USD',
      merchant_name: "TRADER JOE'S #124",
      description: 'Scanned receipt',
      transaction_date: `${currentYearMonth}-03`,
      transfer_peer_tx_id: null,
      transfer_target_account_id: null,
      field_confidences: { amount: 0.99 },
      is_reviewed: true,
      external_tx_id: null,
    });

    const stateBefore = useMangoStore.getState();

    const csv = [
      'Transaction Date,Description,Amount',
      `${currentYearMonth}-03,"TRADER JOE'S #124",-142.80`, // Duplicate of scanned receipt!
      `${currentYearMonth}-05,"PAYMENT THANK YOU - AUTOPAY",684.50`, // Self-transfer!
      `${currentYearMonth}-05,"APPLE STORE #R102",-99.00`, // New valid expense
    ].join('\n');

    const parsed = parseCsvStatement(csv);
    expect(parsed.rows).toHaveLength(3);

    const draftRows = parsed.rows.map((r, idx) => {
      const dup = detectDuplicateTransaction(
        {
          userId: stateBefore.profile.id,
          transactionDate: r.transactionDate,
          amountCents: r.amountCents,
          merchantName: r.merchantName,
        },
        stateBefore.transactions
      );
      const transfer = detectSelfTransfer(
        {
          accountId: 'acc-card',
          transactionDate: r.transactionDate,
          amountCents: r.amountCents,
          kind: r.kind,
          merchantOrDescription: r.merchantName,
        },
        stateBefore.transactions,
        stateBefore.accounts
      );

      return {
        rowId: `row-${idx}`,
        transactionDate: r.transactionDate,
        merchantName: r.merchantName,
        description: r.description,
        amountCents: r.amountCents,
        kind: transfer.isSelfTransfer ? ('transfer' as const) : r.kind,
        categoryId: 'cat-shopping',
        confidence: 1.0,
        isUncertainAmount: false,
        isDuplicate: dup.isDuplicate,
        duplicateReason: dup.reason,
        isSelfTransfer: transfer.isSelfTransfer,
        transferTargetAccountId: transfer.targetAccountId,
        selected: !dup.isDuplicate,
      };
    });

    expect(draftRows[0].isDuplicate).toBe(true);
    expect(draftRows[0].selected).toBe(false);
    expect(draftRows[1].isSelfTransfer).toBe(true);
    expect(draftRows[1].kind).toBe('transfer');
    expect(draftRows[2].selected).toBe(true);

    const dashBefore = computeMonthlyDashboard(
      stateBefore.transactions,
      stateBefore.budgets,
      currentYearMonth
    );

    stateBefore.setStatementDrafts('acc-card', draftRows);
    const committedCount = useMangoStore.getState().commitSelectedStatementDrafts();
    expect(committedCount).toBe(2);

    const stateAfter = useMangoStore.getState();
    const dashAfter = computeMonthlyDashboard(
      stateAfter.transactions,
      stateAfter.budgets,
      currentYearMonth
    );

    expect(dashAfter.moneyInCents).toBe(dashBefore.moneyInCents);
    expect(dashAfter.moneyOutCents).toBe(dashBefore.moneyOutCents + 9900);
    expect(dashAfter.transfersTotalCents).toBe(
      dashBefore.transfersTotalCents + 68450
    );
  });

  test('4. Free Tier 10-Scan Monthly Quota Enforcement & server-granted plan', () => {
    const store = useMangoStore.getState();
    store.signInUser('user@domain.com', 'usr-prod-1');

    for (let i = 0; i < 10; i++) {
      expect(useMangoStore.getState().incrementScanCount()).toBe(true);
    }
    expect(useMangoStore.getState().profile.monthly_scan_count).toBe(10);

    // 11th scan on Free Tier must be blocked
    expect(useMangoStore.getState().incrementScanCount()).toBe(false);

    // The app cannot grant itself a plan; only a server-written profile (RevenueCat webhook) can.
    expect((store as unknown as Record<string, unknown>).upgradeToPro).toBeUndefined();
    const p = useMangoStore.getState().profile;
    useMangoStore.setState({
      profile: {
        ...p,
        subscription_tier: 'family',
        subscription_expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      },
    });
    expect(useMangoStore.getState().incrementScanCount()).toBe(true);

    // An expired paid plan (past the grace period) is treated as free again.
    useMangoStore.setState({
      profile: {
        ...useMangoStore.getState().profile,
        subscription_expires_at: new Date(Date.now() - 10 * 86_400_000).toISOString(),
      },
    });
    expect(useMangoStore.getState().incrementScanCount()).toBe(false);
  });

  test('5. In-App Account & Data Deletion Wipes All Financial Records', () => {
    const store = useMangoStore.getState();
    store.signInUser('user@domain.com', 'usr-prod-1');
    expect(useMangoStore.getState().accounts.length).toBeGreaterThan(0);

    store.deleteAllUserDataAndAccount();

    const afterWipe = useMangoStore.getState();
    expect(afterWipe.isAuthenticated).toBe(false);
    expect(afterWipe.transactions).toHaveLength(0);
    expect(afterWipe.accounts).toHaveLength(0);
    expect(afterWipe.budgets).toHaveLength(0);
    expect(afterWipe.merchantRules).toHaveLength(0);
  });
});
