import { parseReceiptText } from '@/core/parsers/receiptParser';
import { TEST_RECEIPT_FIXTURES } from '../fixtures/receiptFixtures';
import {
  parseCsvStatement,
  parseOfxStatement,
  parseStatementTextLayer,
} from '@/core/parsers/statementParser';
import { detectRecurringBills } from '@/core/parsers/recurringDetector';
import { normalizeMerchantName } from '@/core/deduplication/deduplication';

describe('Receipt & Bill Parser Fixtures (src/core/parsers/receiptParser.ts)', () => {
  test('parses clean Trader Joes grocery receipt with subtotal + tax == total reconciliation', () => {
    const res = parseReceiptText(TEST_RECEIPT_FIXTURES.clean_grocery.rawText);
    expect(res.merchantName).toBe("TRADER JOE'S #124");
    expect(res.transactionDate).toBe('2026-11-05');
    expect(res.subtotalCents).toBe(2796);
    expect(res.taxCents).toBe(231);
    expect(res.totalCents).toBe(3027);
    expect(res.currency).toBe('USD');
    expect(res.shouldEscalateToLayer2).toBe(false);
    expect(res.fieldConfidences.uncertain_fields).toEqual([]);
  });

  test('parses Con Edison utility bill fixture accurately', () => {
    const res = parseReceiptText(TEST_RECEIPT_FIXTURES.utility_bill.rawText);
    expect(res.merchantName).toBe('CON EDISON ELECTRIC');
    expect(res.transactionDate).toBe('2026-11-04');
    expect(res.subtotalCents).toBe(10240);
    expect(res.taxCents).toBe(912);
    expect(res.totalCents).toBe(11152);
    expect(res.shouldEscalateToLayer2).toBe(false);
  });

  test('flags ambiguous OCR total digit ("$19.3O") as uncertain when unreconciled', () => {
    const res = parseReceiptText(
      TEST_RECEIPT_FIXTURES.noisy_ocr_ambiguous.rawText
    );
    expect(res.merchantName).toBe('BLUE BOTTLE COFFEE');
    expect(res.totalCents).toBe(1930);
    expect(res.fieldConfidences.uncertain_fields).toContain('amount');
    expect(res.shouldEscalateToLayer2).toBe(true);
  });
});

describe('Bank & Credit Card Statement Parsers (CSV, OFX/QFX, PDF Text Layer)', () => {
  test('parses US comma-delimited CSV bank statements', () => {
    const csv = [
      'Transaction Date,Description,Amount,Running Balance',
      '2026-11-01,"ACME CORP PAYROLL",4850.00,9050.00',
      '2026-11-03,"TRADER JOE\'S #124",-142.80,8907.20',
      '2026-11-04,"PAYMENT THANK YOU - AUTOPAY",-684.50,8222.70',
    ].join('\n');

    const parsed = parseCsvStatement(csv);
    expect(parsed.sourceFormat).toBe('csv');
    expect(parsed.rows).toHaveLength(3);
    expect(parsed.rows[0]).toMatchObject({
      transactionDate: '2026-11-01',
      merchantName: 'ACME CORP PAYROLL',
      amountCents: 485000,
      kind: 'income',
    });
    expect(parsed.rows[1]).toMatchObject({
      transactionDate: '2026-11-03',
      merchantName: "TRADER JOE'S #124",
      amountCents: 14280,
      kind: 'expense',
    });
    expect(parsed.closingBalanceCents).toBe(822270);
  });

  test('parses European semicolon-delimited CSV with comma decimals', () => {
    const euCsv = [
      'Date;Merchant;Amount',
      '2026-11-02;CARREFOUR MARKET;-64,90',
      '2026-11-03;SALARY DEPOSIT;3.200,00',
    ].join('\n');

    const parsed = parseCsvStatement(euCsv);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0].amountCents).toBe(6490);
    expect(parsed.rows[0].kind).toBe('expense');
    expect(parsed.rows[1].amountCents).toBe(320000);
    expect(parsed.rows[1].kind).toBe('income');
  });

  test('parses OFX / QFX bank statement blocks deterministically', () => {
    const sampleOfx = `
      <OFX>
        <BANKMSGSRSV1>
          <STMTTRNRS>
            <STMTRS>
              <BANKTRANLIST>
                <STMTTRN>
                  <TRNTYPE>DEBIT
                  <DTPOSTED>20261103120000
                  <TRNAMT>-54.25
                  <FITID>202611030001
                  <NAME>WHOLE FOODS MARKET
                  <MEMO>GROCERY PURCHASE
                </STMTTRN>
                <STMTTRN>
                  <TRNTYPE>CREDIT
                  <DTPOSTED>20261104120000
                  <TRNAMT>1250.00
                  <FITID>202611040002
                  <NAME>STRIPE TRANSFER
                </STMTTRN>
              </BANKTRANLIST>
            </STMTRS>
          </STMTTRNRS>
        </BANKMSGSRSV1>
      </OFX>
    `;

    const parsed = parseOfxStatement(sampleOfx);
    expect(parsed.sourceFormat).toBe('ofx');
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]).toMatchObject({
      externalId: '202611030001',
      transactionDate: '2026-11-03',
      merchantName: 'WHOLE FOODS MARKET',
      amountCents: 5425,
      kind: 'expense',
    });
    expect(parsed.rows[1]).toMatchObject({
      externalId: '202611040002',
      transactionDate: '2026-11-04',
      merchantName: 'STRIPE TRANSFER',
      amountCents: 125000,
      kind: 'income',
    });
  });

  test('parses PDF built-in text layer and verifies opening/closing balance reconciliation', () => {
    const pdfText = [
      'Opening Balance 1000.00',
      '2026-11-01 WHOLE FOODS MARKET -120.00',
      '2026-11-02 SHELL OIL 1244 -45.50',
      '2026-11-03 PAYROLL DIRECT DEP +500.00',
      'Closing Balance 1334.50',
    ].join('\n');

    const parsed = parseStatementTextLayer(pdfText);
    expect(parsed.rows).toHaveLength(3);
    expect(parsed.openingBalanceCents).toBe(100000);
    expect(parsed.closingBalanceCents).toBe(133450);
    expect(parsed.isBalanceReconciled).toBe(true);
  });
});

describe('Recurring Bills Detector (src/core/parsers/recurringDetector.ts)', () => {
  test('identifies monthly recurring subscriptions and predicts next due date', () => {
    const history = [
      {
        merchant_name: 'NETFLIX.COM',
        normalized_merchant: normalizeMerchantName('NETFLIX.COM'),
        amount_cents: 2299,
        transaction_date: '2026-09-04',
        kind: 'expense' as const,
        category_id: 'cat-subscriptions',
      },
      {
        merchant_name: 'NETFLIX.COM',
        normalized_merchant: normalizeMerchantName('NETFLIX.COM'),
        amount_cents: 2299,
        transaction_date: '2026-10-04',
        kind: 'expense' as const,
        category_id: 'cat-subscriptions',
      },
      {
        merchant_name: 'NETFLIX.COM',
        normalized_merchant: normalizeMerchantName('NETFLIX.COM'),
        amount_cents: 2299,
        transaction_date: '2026-11-04',
        kind: 'expense' as const,
        category_id: 'cat-subscriptions',
      },
    ];

    const recurring = detectRecurringBills(history);
    expect(recurring).toHaveLength(1);
    expect(recurring[0]).toMatchObject({
      displayMerchant: 'NETFLIX.COM',
      cadence: 'monthly',
      expectedAmountCents: 2299,
      amountVarianceCents: 0,
      occurrencesCount: 3,
    });
  });
});
