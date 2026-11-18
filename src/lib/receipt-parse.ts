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
  tax?: number;
  currency?: string;
}

// The JSON shape every scan prompt asks for. Shared so all prompts agree.
export const SCAN_JSON_SPEC = `Respond ONLY with one valid JSON object in this exact shape:
{"documentType":"receipt","merchant":"Store or Bank name","date":"YYYY-MM-DD","currency":"USD or DOP","category":"...","subtotal":0.00,"tax":0.00,"tip":0.00,"total":0.00,"entries":[]}

Rules:
- documentType is "receipt" for a store or restaurant receipt, "invoice" for a bill or invoice, "statement" for a bank account statement, credit card statement (including Dominican Republic banks like Banreservas, Banco Popular Dominicano, BHD León, Scotiabank, etc.) with multiple transactions, or "other".
- For bank statements (extract ALL debit and credit transaction rows): put every transaction row in "entries" as:
  {"description":"Vendor or transaction detail","amount":0.00,"category":"Food/Transport/Utilities/Income/Other","date":"YYYY-MM-DD"}
  If the row represents income/deposit, category must be "Income".
  If amounts are in Dominican Pesos (DOP or RD$), convert or state as standard positive decimal numbers (e.g. 1500.50).
- For a single receipt or invoice, "total" MUST be the final amount paid or due. Leave "entries" empty.
- Amounts are plain positive numbers without currency symbols.`;

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const n = parseFloat(v.replace(/[^0-9.\-]/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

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

function toEntry(e: any, fallbackDate: string, fallbackCategory: string, defaultCurrency?: string): ScannedEntry | null {
  const amount = num(e?.amount);
  if (amount === null) return null;
  const curr = e?.currency ? String(e.currency).toUpperCase() : defaultCurrency;
  return {
    description: String(e?.description || e?.merchant || 'Scanned Item'),
    amount: Math.abs(amount),
    category: String(e?.category || fallbackCategory),
    date: String(e?.date || fallbackDate),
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

  const date = String(data.date || today);
  const category = String(data.category || 'Other');
  const entries: ScannedEntry[] = (Array.isArray(data.entries) ? data.entries : [])
    .map((e: any) => toEntry(e, date, category, docCurrency))
    .filter((e: ScannedEntry | null): e is ScannedEntry => !!e && e.amount > 0);

  const type = String(data.documentType || '').toLowerCase();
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
      ...(tax && tax > 0 ? { tax: round2(tax) } : {}),
      ...(docCurrency ? { currency: docCurrency } : {}),
    }];
  }
  return entries;
}
