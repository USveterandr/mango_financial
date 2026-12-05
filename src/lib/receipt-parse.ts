// Reads the AI's answer for a scanned document and turns it into transactions.
//
// A store receipt or a single invoice is ONE purchase, so it becomes one
// transaction for the final total (tax, tip and fees included, discounts taken
// off). Only a bank or card statement becomes one transaction per row.

export interface ScannedEntry {
  description: string;
  amount: number;
  category: string;
  date: string;
  paymentMethod?: 'cash' | 'credit' | 'loan';
  tax?: number;
  currency?: string;
}

// The JSON shape every scan prompt asks for. Shared so all prompts agree.
export const SCAN_JSON_SPEC = `Respond ONLY with one valid JSON object in this exact shape:
{"documentType":"receipt","merchant":"Store or Bank name","date":"YYYY-MM-DD","paymentMethod":"cash","currency":"USD or DOP","category":"...","subtotal":0.00,"tax":0.00,"tip":0.00,"total":0.00,"entries":[]}

Rules:
- documentType is "receipt" for a store or restaurant receipt, "invoice" for a bill or invoice, "statement" for a bank account statement, credit card statement (including Dominican Republic banks like Banreservas, Banco Popular Dominicano, BHD León, Scotiabank, etc.) with multiple transactions, or "other".
- "paymentMethod" MUST be one of "cash", "credit", or "loan" (use "credit" for credit/debit card purchases or card statements, "loan" for loan/financing payments, and "cash" for cash or when unclear).
- For bank statements (extract ALL debit and credit transaction rows): put every transaction row in "entries" as:
  {"description":"Vendor or transaction detail","amount":0.00,"category":"Food/Transport/Utilities/Income/Other","date":"YYYY-MM-DD","paymentMethod":"cash | credit | loan"}
  Use each row's own debit (withdrawal) or credit (deposit) amount. Never use the running balance column.
  Skip opening balance, closing balance, balance forward, available balance and total or summary lines. They are not transactions.
  Deposits, transfers in, payroll and interest paid to the account get category "Income". Withdrawals, fees, taxes withheld and other debits get a spending category.
- "currency" is "DOP" when amounts are in Dominican pesos (RD$), and "USD" for US dollars. Never convert amounts between currencies.
- For a single receipt or invoice, "total" MUST be the final amount paid or due. Leave "entries" empty.
- Amounts are plain positive numbers without currency symbols or thousands separators, with a dot for decimals (e.g. 126190.50).`;

export function normalizePaymentMethod(value: unknown, fallback: 'cash' | 'credit' | 'loan' = 'cash'): 'cash' | 'credit' | 'loan' {
  const raw = String(value ?? '').toLowerCase().trim();
  if (!raw) return fallback;
  if (/(loan|pr[eé]stamo|financ|mortgage|hipoteca|cuota)/i.test(raw)) return 'loan';
  if (/(credit|cr[eé]dito|card|tarjeta|visa|mastercard|amex|debit|d[eé]bito)/i.test(raw)) return 'credit';
  if (/(cash|efectivo)/i.test(raw)) return 'cash';
  return fallback;
}

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    let t = v.replace(/[^0-9.,\-]/g, '');
    // Dominican and European statements write 1.234,56; US ones write 1,234.56.
    if (t.lastIndexOf(',') > t.lastIndexOf('.') && /,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(/,/g, '');
    const n = parseFloat(t);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// The database only takes real dates, so anything else becomes a YYYY-MM-DD
// date or falls back to the given day. Dominican statements put the day first.
export function normalizeDate(value: unknown, fallback: string, dayFirst = false): string {
  const v = String(value ?? '').trim();
  const iso = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  let y: number, m: number, d: number;
  if (iso) {
    [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else {
    const parts = v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
    if (!parts) return fallback;
    let a = Number(parts[1]), b = Number(parts[2]);
    y = Number(parts[3]); if (y < 100) y += 2000;
    if (a > 12) dayFirst = true; else if (b > 12) dayFirst = false;
    [d, m] = dayFirst ? [a, b] : [b, a];
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return fallback;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// Balance and summary lines on a statement are not money in or out.
const BALANCE_LINE = /^(saldo|balance)\b|\b(saldo (anterior|inicial|final|disponible|actual|al corte)|(opening|closing|previous|new|available|ending|beginning) balance|balance (forward|anterior)|total (de )?(d[eé]bitos|cr[eé]ditos|cargos|abonos|debits|credits))\b/i;
export const isBalanceLine = (description: string) => BALANCE_LINE.test(description.trim());

function findJson(text: string): any {
  const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  const tries: string[] = [clean];
  const obj = clean.match(/\{[\s\S]*\}/);
  if (obj) tries.push(obj[0]);
  const arr = clean.match(/\[[\s\S]*\]/);
  if (arr) tries.push(arr[0]);
  for (const t of tries) {
    try { return JSON.parse(t); } catch { /* try the next shape */ }
  }
  return salvageEntries(clean);
}

// A long statement can still come back cut off mid-answer. Keep every
// transaction row that arrived whole instead of throwing them all away.
function salvageEntries(text: string): any {
  const start = text.search(/"entries"\s*:\s*\[/);
  if (start < 0) return null;
  const rows: any[] = [];
  for (const m of text.slice(start).matchAll(/\{[^{}]*\}/g)) {
    try { rows.push(JSON.parse(m[0])); } catch { /* a cut-off row */ }
  }
  if (rows.length === 0) return null;
  const currency = text.match(/"currency"\s*:\s*"([^"]*)"/);
  return { documentType: 'statement', entries: rows, ...(currency ? { currency: currency[1] } : {}) };
}

function toEntry(
  e: any,
  fallbackDate: string,
  fallbackCategory: string,
  defaultCurrency?: string,
  defaultPaymentMethod: 'cash' | 'credit' | 'loan' = 'cash'
): ScannedEntry | null {
  const amount = num(e?.amount);
  if (amount === null) return null;
  const raw = e?.currency ? String(e.currency).toUpperCase().trim() : undefined;
  const curr = raw === 'RD$' || raw === 'PESOS' ? 'DOP' : (raw === '$' ? 'USD' : (raw || defaultCurrency));
  return {
    description: String(e?.description || e?.merchant || 'Scanned Item'),
    amount: Math.abs(amount),
    category: String(e?.category || fallbackCategory),
    date: normalizeDate(e?.date, fallbackDate, curr === 'DOP'),
    paymentMethod: normalizePaymentMethod(e?.paymentMethod ?? e?.payment_method, defaultPaymentMethod),
    ...(curr ? { currency: curr } : {}),
  };
}

export function parseScanResult(text: string, today = new Date().toISOString().split('T')[0]): ScannedEntry[] {
  const data = findJson(text);
  if (!data) return [];

  // Older answer shape: a bare array of rows.
  if (Array.isArray(data)) {
    return data.map(e => toEntry(e, today, 'Other')).filter((e): e is ScannedEntry => !!e && e.amount > 0);
  }
  if (typeof data !== 'object') return [];

  const rawCurrency = data.currency ? String(data.currency).toUpperCase().trim() : undefined;
  const docCurrency = rawCurrency === 'RD$' || rawCurrency === 'PESOS' ? 'DOP' : (rawCurrency === '$' ? 'USD' : rawCurrency);

  const date = normalizeDate(data.date, today, docCurrency === 'DOP');
  const category = String(data.category || 'Other');
  const type = String(data.documentType || '').toLowerCase();
  const docPaymentMethod = normalizePaymentMethod(
    data.paymentMethod ?? data.payment_method,
    type === 'statement' ? 'credit' : 'cash'
  );
  const entries: ScannedEntry[] = (Array.isArray(data.entries) ? data.entries : [])
    .map((e: any) => toEntry(e, date, category, docCurrency, docPaymentMethod))
    .filter((e: ScannedEntry | null): e is ScannedEntry => !!e && e.amount > 0 && !isBalanceLine(e.description));

  // If there are multiple entries found, treat it as a statement or itemized document even if documentType was mislabeled
  if ((type === 'statement' || entries.length > 1) && entries.length > 0) return entries;

  // One purchase: use the printed total; rebuild it from its parts if it's missing.
  const tax = num(data.tax);
  const tip = num(data.tip);
  const subtotal = num(data.subtotal);
  let total = num(data.total);
  if (total === null || total <= 0) {
    const base = subtotal ?? (entries.length ? entries.reduce((s, e) => s + e.amount, 0) : null);
    if (base !== null) total = base + (tax ?? 0) + (tip ?? 0);
  }
  // A total equal to the subtotal while tax was printed means the tax was left out.
  if (total !== null && subtotal !== null && tax && tax > 0 && Math.abs(total - subtotal) < 0.005) {
    total = subtotal + tax + (tip ?? 0);
  }
  if (total !== null && total > 0) {
    return [{
      description: String(data.merchant || entries[0]?.description || 'Receipt'),
      amount: round2(Math.abs(total)),
      category: data.category ? category : (entries[0]?.category || category),
      date,
      paymentMethod: docPaymentMethod,
      ...(tax && tax > 0 ? { tax: round2(tax) } : {}),
      ...(docCurrency ? { currency: docCurrency } : {}),
    }];
  }
  return entries;
}
