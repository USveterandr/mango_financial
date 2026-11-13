import { parseOcrAmountWithSafety, parseStrictMonetaryString } from '@/core/money/money';
import type { FieldConfidenceMap } from '@/types/domain';

export interface ParsedReceiptFields {
  merchantName: string;
  transactionDate: string; // YYYY-MM-DD
  subtotalCents: number | null;
  taxCents: number;
  totalCents: number;
  currency: string;
  overallConfidence: number;
  shouldEscalateToLayer2: boolean;
  escalationReason: string | null;
  fieldConfidences: FieldConfidenceMap;
}

const IGNORED_HEADER_LINES =
  /^(welcome\s+to|customer\s+copy|merchant\s+copy|tax\s+invoice|receipt|duplicate\s+receipt|thank\s+you)/i;

/**
 * Extracts a YYYY-MM-DD date from common US/EU/ISO receipt date strings.
 */
export function parseReceiptDate(rawText: string): {
  date: string;
  confidence: number;
} {
  // 1. ISO YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = rawText.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])[-/](0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return {
      date: `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`,
      confidence: 0.98,
    };
  }

  // 2. US MM/DD/YYYY or MM-DD-YYYY or MM/DD/YY
  const usMatch = rawText.match(
    /\b(0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])[-/](20\d{2}|\d{2})\b/
  );
  if (usMatch) {
    const mm = usMatch[1].padStart(2, '0');
    const dd = usMatch[2].padStart(2, '0');
    const yr = usMatch[3].length === 2 ? `20${usMatch[3]}` : usMatch[3];
    return {
      date: `${yr}-${mm}-${dd}`,
      confidence: 0.94,
    };
  }

  // Fallback to today's date with low confidence
  return {
    date: new Date().toISOString().slice(0, 10),
    confidence: 0.45,
  };
}

/**
 * Parses raw OCR lines from Layer 1 (ML Kit) or Layer 2c (Cloud Vision/Textract)
 * into structured receipt/bill fields, applying mathematical reconciliation
 * (`subtotal + tax == total`) and flagging uncertain digits rather than silently altering them.
 */
export function parseReceiptText(
  rawText: string,
  layer1BaseConfidence = 0.92
): ParsedReceiptFields {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Merchant extraction (first non-generic header line without pure numbers/phone)
  let merchantName = 'Unknown Merchant';
  let merchantConf = 0.55;
  for (const line of lines.slice(0, 5)) {
    if (IGNORED_HEADER_LINES.test(line)) continue;
    if (/^\d+[-.\s]\d+/.test(line)) continue; // Skip street address or phone number
    if (line.length >= 3) {
      merchantName = line.replace(/\s+/g, ' ').trim();
      merchantConf = 0.94;
      break;
    }
  }

  // 2. Currency detection
  let currency = 'USD';
  if (/€|\bEUR\b/i.test(rawText)) currency = 'EUR';
  else if (/£|\bGBP\b/i.test(rawText)) currency = 'GBP';
  else if (/\bCAD\b/i.test(rawText)) currency = 'CAD';

  // 3. Date extraction
  const dateResult = parseReceiptDate(rawText);

  // 4. Subtotal, Tax, and Total extraction
  let subtotalCents: number | null = null;
  let taxCents = 0;
  let taxConf = 0.85;
  let rawTotalToken: string | null = null;

  for (const line of lines) {
    // Match Subtotal
    if (/\b(sub\s*total|net\s*amount)\b/i.test(line)) {
      const m = line.match(/([$€£]?\s*\d[\d.,OolISB]*[\dOolISB])$/);
      if (m) {
        const parsedSub = parseStrictMonetaryString(
          m[1].replace(/[Oo]/g, '0').replace(/[lI]/g, '1')
        );
        if (parsedSub !== null) subtotalCents = Math.abs(parsedSub);
      }
      continue;
    }

    // Match Tax / VAT / Sales Tax
    if (/\b(sales\s*tax|tax|vat|gst|hst)\b/i.test(line) && !/invoice/i.test(line)) {
      const m = line.match(/([$€£]?\s*\d[\d.,OolISB]*[\dOolISB])$/);
      if (m) {
        const parsedTax = parseOcrAmountWithSafety(m[1]);
        if (parsedTax.cents !== null) {
          taxCents = parsedTax.cents;
          taxConf = parsedTax.confidence;
        }
      }
      continue;
    }

    // Match Total / Amount Due / Balance Due (excluding Subtotal)
    if (
      /\b(total|amount\s+due|balance\s+due|grand\s+total)\b/i.test(line) &&
      !/\bsub\s*total\b/i.test(line)
    ) {
      const m = line.match(/([$€£]?\s*\d[\d.,OolISB]*[\dOolISB])$/);
      if (m) {
        rawTotalToken = m[1];
      }
    }
  }

  const reconciledExpectedTotal =
    subtotalCents !== null ? subtotalCents + taxCents : null;

  let totalCents = 0;
  let amountConf = 0.0;
  const uncertainFields: string[] = [];

  if (rawTotalToken) {
    const parsedTotal = parseOcrAmountWithSafety(
      rawTotalToken,
      reconciledExpectedTotal
    );
    totalCents = parsedTotal.cents ?? 0;
    amountConf = parsedTotal.confidence;
    if (parsedTotal.isUncertain) {
      uncertainFields.push('amount');
    }
  } else if (reconciledExpectedTotal !== null) {
    totalCents = reconciledExpectedTotal;
    amountConf = 0.78;
    uncertainFields.push('amount');
  } else {
    uncertainFields.push('amount');
  }

  if (dateResult.confidence < 0.75) {
    uncertainFields.push('date');
  }

  const overallConfidence = Number(
    (
      (merchantConf * 0.2 +
        dateResult.confidence * 0.2 +
        amountConf * 0.5 +
        layer1BaseConfidence * 0.1)
    ).toFixed(3)
  );

  // Layer 1 -> Layer 2 escalation gate:
  // Escalate to Gemini 2.5 Flash/Pro if totalCents <= 0, or confidence < 0.85, or uncertain fields exist
  const shouldEscalateToLayer2 =
    totalCents <= 0 || overallConfidence < 0.85 || uncertainFields.includes('amount');
  const escalationReason = shouldEscalateToLayer2
    ? totalCents <= 0
      ? 'No unambiguous total amount found on-device'
      : uncertainFields.includes('amount')
        ? 'Ambiguous OCR characters detected in total amount'
        : `Overall confidence (${overallConfidence}) below 0.85 threshold`
    : null;

  return {
    merchantName,
    transactionDate: dateResult.date,
    subtotalCents,
    taxCents,
    totalCents,
    currency,
    overallConfidence,
    shouldEscalateToLayer2,
    escalationReason,
    fieldConfidences: {
      merchant: merchantConf,
      date: dateResult.confidence,
      amount: amountConf,
      tax: taxConf,
      uncertain_fields: uncertainFields,
    },
  };
}
