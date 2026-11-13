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
}

// The JSON shape every scan prompt asks for. Shared so all prompts agree.
export const SCAN_JSON_SPEC = `Respond ONLY with one valid JSON object in this exact shape:
{"documentType":"receipt","merchant":"Store name","date":"YYYY-MM-DD","category":"...","subtotal":0.00,"tax":0.00,"tip":0.00,"total":0.00,"entries":[]}

Rules:
- documentType is "receipt" for a store or restaurant receipt, "invoice" for a bill or invoice, "statement" for a bank or card statement with several separate transactions, or "other".
- For a receipt or invoice, "total" MUST be the final amount paid or due, as printed on the TOTAL line: subtotal plus tax, tip and fees, minus discounts. Never use the subtotal as the total. Leave "entries" empty.
- "tax", "tip" and "subtotal" are the printed amounts, or null if not shown.
- For a statement, put each transaction row in "entries" as {"description":"...","amount":0.00,"category":"...","date":"YYYY-MM-DD"} and set "total" to null.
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
  return null;
}

function toEntry(e: any, fallbackDate: string, fallbackCategory: string): ScannedEntry | null {
  const amount = num(e?.amount);
  if (amount === null) return null;
  return {
    description: String(e?.description || e?.merchant || 'Scanned Item'),
    amount: Math.abs(amount),
    category: String(e?.category || fallbackCategory),
    date: String(e?.date || fallbackDate),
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

  const date = String(data.date || today);
  const category = String(data.category || 'Other');
  const entries: ScannedEntry[] = (Array.isArray(data.entries) ? data.entries : [])
    .map((e: any) => toEntry(e, date, category))
    .filter((e: ScannedEntry | null): e is ScannedEntry => !!e && e.amount > 0);

  const type = String(data.documentType || '').toLowerCase();
  if (type === 'statement' && entries.length > 0) return entries;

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
    }];
  }
  return entries;
}
