import { parseStrictMonetaryString, parseOcrAmountWithSafety } from '@/core/money/money';
import { parseReceiptDate } from '@/core/parsers/receiptParser';

export interface ParsedStatementRow {
  externalId: string | null;
  transactionDate: string; // YYYY-MM-DD
  merchantName: string;
  description: string;
  amountCents: number; // absolute value in cents
  kind: 'expense' | 'income' | 'transfer';
  runningBalanceCents: number | null;
  confidence: number;
  isUncertainAmount: boolean;
}

export interface ParsedStatementResult {
  sourceFormat: 'csv' | 'ofx' | 'pdf_text' | 'ocr_statement';
  rows: ParsedStatementRow[];
  openingBalanceCents: number | null;
  closingBalanceCents: number | null;
  isBalanceReconciled: boolean;
}

/**
 * Splits a single CSV line respecting quoted strings (e.g. `"TRADER JOE'S, INC",45.12`)
 * and auto-detects comma vs semicolon delimiters.
 */
function splitCsvLine(line: string, delimiter: ',' | ';'): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Deterministic CSV Statement Parser.
 * Supports:
 *   - Single signed `Amount` column (negative = expense, positive = income)
 *   - Split `Debit` / `Credit` columns
 *   - US comma-delimited and European semicolon-delimited formats
 */
export function parseCsvStatement(rawCsv: string): ParsedStatementResult {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      sourceFormat: 'csv',
      rows: [],
      openingBalanceCents: null,
      closingBalanceCents: null,
      isBalanceReconciled: true,
    };
  }

  const delimiter: ',' | ';' =
    (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0)
      ? ';'
      : ',';

  const headers = splitCsvLine(lines[0], delimiter).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, '')
  );

  const dateIdx = headers.findIndex((h) => h.includes('date') || h.includes('posted'));
  const descIdx = headers.findIndex(
    (h) =>
      h.includes('description') ||
      h.includes('merchant') ||
      h.includes('payee') ||
      h.includes('memo') ||
      h.includes('name')
  );
  const amountIdx = headers.findIndex((h) => h === 'amount' || h.includes('amount'));
  const debitIdx = headers.findIndex((h) => h.includes('debit') || h.includes('withdrawal'));
  const creditIdx = headers.findIndex((h) => h.includes('credit') || h.includes('deposit'));
  const balanceIdx = headers.findIndex((h) => h.includes('balance'));

  const rows: ParsedStatementRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    if (cols.length < 2) continue;

    const rawDate = cols[dateIdx >= 0 ? dateIdx : 0] ?? '';
    const dateParsed = parseReceiptDate(rawDate);
    const description = cols[descIdx >= 0 ? descIdx : 1] ?? 'Statement Item';

    let signedCents: number | null = null;

    if (debitIdx >= 0 && creditIdx >= 0) {
      const debitRaw = cols[debitIdx] ?? '';
      const creditRaw = cols[creditIdx] ?? '';
      const debitVal = parseStrictMonetaryString(debitRaw);
      const creditVal = parseStrictMonetaryString(creditRaw);
      if (debitVal !== null && Math.abs(debitVal) > 0) {
        signedCents = -Math.abs(debitVal);
      } else if (creditVal !== null && Math.abs(creditVal) > 0) {
        signedCents = Math.abs(creditVal);
      }
    } else if (amountIdx >= 0) {
      signedCents = parseStrictMonetaryString(cols[amountIdx] ?? '');
    } else if (cols[2]) {
      signedCents = parseStrictMonetaryString(cols[2]);
    }

    if (signedCents === null || signedCents === 0) continue;

    const runningBalanceCents =
      balanceIdx >= 0 && cols[balanceIdx]
        ? parseStrictMonetaryString(cols[balanceIdx])
        : null;

    rows.push({
      externalId: null,
      transactionDate: dateParsed.date,
      merchantName: description,
      description,
      amountCents: Math.abs(signedCents),
      kind: signedCents < 0 ? 'expense' : 'income',
      runningBalanceCents,
      confidence: 1.0,
      isUncertainAmount: false,
    });
  }

  return {
    sourceFormat: 'csv',
    rows,
    openingBalanceCents: null,
    closingBalanceCents:
      rows.length > 0 ? rows[rows.length - 1].runningBalanceCents : null,
    isBalanceReconciled: true,
  };
}

/**
 * Deterministic OFX / QFX Statement Parser (SGML & XML 1.x/2.x bank & credit card exports).
 */
export function parseOfxStatement(rawOfx: string): ParsedStatementResult {
  const blocks = rawOfx.split(/<STMTTRN>/i).slice(1);
  const rows: ParsedStatementRow[] = [];

  for (const block of blocks) {
    const endIdx = block.search(/<\/STMTTRN>/i);
    const chunk = endIdx > -1 ? block.slice(0, endIdx) : block;

    const extractTag = (tag: string): string => {
      const regex = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i');
      const m = chunk.match(regex);
      return m ? m[1].trim() : '';
    };

    const dtPosted = extractTag('DTPOSTED'); // YYYYMMDD...
    const trnAmtRaw = extractTag('TRNAMT');
    const name = extractTag('NAME') || extractTag('MEMO') || 'OFX Transaction';
    const memo = extractTag('MEMO') || name;
    const fitId = extractTag('FITID') || null;

    const signedCents = parseStrictMonetaryString(trnAmtRaw);
    if (signedCents === null || signedCents === 0) continue;

    let isoDate = new Date().toISOString().slice(0, 10);
    if (/^\d{8}/.test(dtPosted)) {
      isoDate = `${dtPosted.slice(0, 4)}-${dtPosted.slice(4, 6)}-${dtPosted.slice(6, 8)}`;
    }

    rows.push({
      externalId: fitId,
      transactionDate: isoDate,
      merchantName: name,
      description: memo,
      amountCents: Math.abs(signedCents),
      kind: signedCents < 0 ? 'expense' : 'income',
      runningBalanceCents: null,
      confidence: 1.0,
      isUncertainAmount: false,
    });
  }

  return {
    sourceFormat: 'ofx',
    rows,
    openingBalanceCents: null,
    closingBalanceCents: null,
    isBalanceReconciled: true,
  };
}

/**
 * Inspects a PDF or extracted statement text stream.
 * First attempts built-in PDF text-layer line extraction (cheaper & higher accuracy than OCR)
 * and verifies statement opening/closing balance reconciliation.
 */
export function parseStatementTextLayer(rawText: string): ParsedStatementResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let openingBalanceCents: number | null = null;
  let closingBalanceCents: number | null = null;
  const rows: ParsedStatementRow[] = [];

  for (const line of lines) {
    if (/\b(opening|beginning|previous)\s+balance\b/i.test(line)) {
      const m = line.match(/([-+$€£]?\d[\d,.]*\d)$/);
      if (m) openingBalanceCents = parseStrictMonetaryString(m[1]);
      continue;
    }
    if (/\b(closing|ending|new)\s+balance\b/i.test(line)) {
      const m = line.match(/([-+$€£]?\d[\d,.]*\d)$/);
      if (m) closingBalanceCents = parseStrictMonetaryString(m[1]);
      continue;
    }

    // Match statement transaction line: <Date> <Description> <Signed Amount>
    const rowMatch = line.match(
      /^(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\s+(.+?)\s+([-+]?[$€£]?\d[\d,.OolISB]*[\dOolISB])$/
    );
    if (rowMatch) {
      const dateStr = parseReceiptDate(rowMatch[1]).date;
      const desc = rowMatch[2].trim();
      const rawAmt = rowMatch[3].trim();
      const isNegative = rawAmt.startsWith('-');

      const safety = parseOcrAmountWithSafety(rawAmt);
      if (safety.cents !== null && safety.cents > 0) {
        rows.push({
          externalId: null,
          transactionDate: dateStr,
          merchantName: desc,
          description: desc,
          amountCents: safety.cents,
          kind: isNegative ? 'expense' : 'income',
          runningBalanceCents: null,
          confidence: safety.confidence,
          isUncertainAmount: safety.isUncertain,
        });
      }
    }
  }

  let isBalanceReconciled = true;
  if (openingBalanceCents !== null && closingBalanceCents !== null) {
    const signedDelta = rows.reduce(
      (acc, r) => acc + (r.kind === 'income' ? r.amountCents : -r.amountCents),
      0
    );
    isBalanceReconciled =
      openingBalanceCents + signedDelta === closingBalanceCents;
  }

  return {
    sourceFormat: 'pdf_text',
    rows,
    openingBalanceCents,
    closingBalanceCents,
    isBalanceReconciled,
  };
}
