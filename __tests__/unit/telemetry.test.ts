import { scrubFinancialPii } from '@/services/telemetry';

describe('Telemetry PII Scrubber (src/services/telemetry.ts)', () => {
  test('redacts amounts, merchants, balances, and raw OCR text from crash events', () => {
    const rawEvent = {
      message: 'Failed to save transaction $142.80 for account 482190141234',
      extra: {
        amount_cents: 14280,
        merchant_name: "TRADER JOE'S #124",
        rawText: 'SUBTOTAL 27.96 TOTAL $30.27',
        safeField: 'ocr_layer_1',
      },
    };

    const scrubbed = scrubFinancialPii(rawEvent);
    expect(scrubbed.message).not.toContain('$142.80');
    expect(scrubbed.message).not.toContain('482190141234');
    expect(scrubbed.extra.amount_cents).toBe('[REDACTED_FINANCIAL_FIELD]');
    expect(scrubbed.extra.merchant_name).toBe('[REDACTED_FINANCIAL_FIELD]');
    expect(scrubbed.extra.rawText).toBe('[REDACTED_FINANCIAL_FIELD]');
    expect(scrubbed.extra.safeField).toBe('ocr_layer_1');
  });
});

