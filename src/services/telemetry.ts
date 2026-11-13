const FINANCIAL_PII_KEYS = new Set([
  'amount',
  'amount_cents',
  'amountInput',
  'tax',
  'tax_cents',
  'merchant',
  'merchant_name',
  'normalized_merchant',
  'description',
  'rawText',
  'raw_extracted_json',
  'account_number',
  'last_four',
  'initial_balance_cents',
  'current_balance_cents',
]);

/**
 * Recursively scrubs monetary amounts, merchant names, account digits, and raw OCR text
 * from any telemetry or crash payload before it leaves the device.
 */
export function scrubFinancialPii<T>(input: T): T {
  if (input === null || input === undefined) {
    return input;
  }

  if (typeof input === 'string') {
    // Redact dollar/euro amounts and 4+ digit sequences inside error strings
    return input
      .replace(/[$€£]\s*\d[\d,.]*/g, '[REDACTED_AMOUNT]')
      .replace(/\b\d{4,16}\b/g, '[REDACTED_DIGITS]') as unknown as T;
  }

  if (Array.isArray(input)) {
    return input.map((item) => scrubFinancialPii(item)) as unknown as T;
  }

  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (FINANCIAL_PII_KEYS.has(k)) {
        out[k] = '[REDACTED_FINANCIAL_FIELD]';
      } else {
        out[k] = scrubFinancialPii(v);
      }
    }
    return out as T;
  }

  return input;
}

/**
 * Initializes Sentry crash reporting with strict `beforeSend` and `beforeBreadcrumb`
 * PII scrubbing so no analytics or crash SDK ever sees amounts or merchant names.
 */
export function initPrivacySafeSentry(): void {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sentry = require('@sentry/react-native');
    Sentry.init({
      dsn,
      sendDefaultPii: false,
      beforeSend(event: Record<string, unknown>) {
        return scrubFinancialPii(event);
      },
      beforeBreadcrumb(breadcrumb: Record<string, unknown>) {
        return scrubFinancialPii(breadcrumb);
      },
    });
  } catch {
    // Safe no-op if native Sentry module is not linked in test runner
  }
}

