// Payment report card: exports to Excel (.xlsx) and PDF, and the full data
// reset. The heavy libraries load only when a button is pressed.
import type { Category, Transaction } from '../../types';
import { isIncomeTx, monthlyTotals } from '../money-tools/moneyMath';
import { supabase } from '../../lib/supabase-auth';
import { clearLocalNetWorth } from './netWorthStore';

export interface ReportInput {
  transactions: Transaction[];
  categories: Category[];
  currency: string;
  currencySymbol: string;
  /** YYYY-MM-DD, inclusive. */
  start: string;
  end: string;
}

export function buildReport({ transactions, categories, start, end }: ReportInput) {
  const rows = transactions
    .filter(t => {
      const d = (t.date || '').slice(0, 10);
      return d >= start && d <= end;
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  let income = 0;
  let spent = 0;
  const byCat = new Map<string, number>();
  for (const t of rows) {
    const v = Math.abs(Number(t.amount) || 0);
    if (isIncomeTx(t)) income += v;
    else {
      spent += v;
      byCat.set(t.category, (byCat.get(t.category) || 0) + v);
    }
  }
  const categoriesOut = [...byCat.entries()]
    .map(([name, total]) => {
      const budget = Number(categories.find(c => c.name === name)?.budget) || 0;
      return { name, total, share: spent ? total / spent : 0, budget };
    })
    .sort((a, b) => b.total - a.total);
  return { rows, income, spent, net: income - spent, categories: categoriesOut, months: monthlyTotals(transactions, 6) };
}

const fileStamp = () => new Date().toISOString().slice(0, 10);

export async function exportReportXlsx(input: ReportInput): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const r = buildReport(input);
  const bold = { fontWeight: 'bold' as const };
  const money = '#,##0.00';
  const summary = [
    [{ value: 'Mango report card', ...bold }],
    [{ value: 'Period' }, { value: `${input.start} to ${input.end}` }],
    [{ value: 'Currency' }, { value: input.currency }],
    [],
    [{ value: 'Money in', ...bold }, { value: r.income, format: money }],
    [{ value: 'Money out', ...bold }, { value: r.spent, format: money }],
    [{ value: 'Net', ...bold }, { value: r.net, format: money }],
    [],
    [{ value: 'Last 6 months', ...bold }],
    [{ value: 'Month', ...bold }, { value: 'Income', ...bold }, { value: 'Spending', ...bold }, { value: 'Net', ...bold }],
    ...r.months.map(m => [{ value: m.month }, { value: m.income, format: money }, { value: m.expenses, format: money }, { value: m.income - m.expenses, format: money }]),
  ];
  const cats = [
    [{ value: 'Category', ...bold }, { value: 'Spent', ...bold }, { value: 'Share', ...bold }, { value: 'Monthly budget', ...bold }],
    ...r.categories.map(c => [{ value: c.name }, { value: c.total, format: money }, { value: c.share, format: '0%' }, { value: c.budget, format: money }]),
  ];
  const tx = [
    [{ value: 'Date', ...bold }, { value: 'Description', ...bold }, { value: 'Category', ...bold }, { value: 'Type', ...bold }, { value: 'Amount', ...bold }, { value: 'Currency', ...bold }],
    ...r.rows.map(t => [
      { value: (t.date || '').slice(0, 10) },
      { value: t.description || '' },
      { value: t.category || '' },
      { value: isIncomeTx(t) ? 'Income' : 'Expense' },
      { value: (isIncomeTx(t) ? 1 : -1) * Math.abs(Number(t.amount) || 0), format: money },
      { value: t.currency || input.currency },
    ]),
  ];
  await writeXlsxFile(
    [
      { sheet: 'Summary', data: summary as any, columns: [{ width: 22 }, { width: 16 }, { width: 14 }, { width: 14 }] },
      { sheet: 'Categories', data: cats as any, columns: [{ width: 24 }, { width: 14 }, { width: 10 }, { width: 16 }] },
      { sheet: 'Transactions', data: tx as any, columns: [{ width: 12 }, { width: 36 }, { width: 18 }, { width: 10 }, { width: 14 }, { width: 10 }] },
    ],
  ).toFile(`mango-report-${fileStamp()}.xlsx`);
}

export async function exportReportPdf(input: ReportInput): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const r = buildReport(input);
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const fmt = (n: number) => `${n < 0 ? '-' : ''}${input.currencySymbol}${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const W = doc.internal.pageSize.getWidth();
  let y = 56;

  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, W, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('Mango report card', 48, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`${input.start} to ${input.end} · ${input.currency}`, 48, (y += 18));
  doc.setTextColor(0);

  // Totals
  y += 30;
  const boxes: [string, number, [number, number, number]][] = [
    ['Money in', r.income, [5, 150, 105]],
    ['Money out', r.spent, [225, 29, 72]],
    ['Net', r.net, r.net >= 0 ? [5, 150, 105] : [225, 29, 72]],
  ];
  const bw = (W - 96 - 24) / 3;
  boxes.forEach(([label, value, color], i) => {
    const x = 48 + i * (bw + 12);
    doc.setDrawColor(230);
    doc.roundedRect(x, y, bw, 56, 8, 8);
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(label.toUpperCase(), x + 12, y + 20);
    doc.setFontSize(16);
    doc.setTextColor(...color);
    doc.setFont('helvetica', 'bold');
    doc.text(fmt(value), x + 12, y + 42);
    doc.setFont('helvetica', 'normal');
  });
  doc.setTextColor(0);

  // Spending by category, as bars
  y += 90;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Where the money went', 48, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 14;
  const maxCat = Math.max(1, ...r.categories.map(c => c.total));
  for (const c of r.categories.slice(0, 12)) {
    y += 20;
    doc.text(c.name.slice(0, 22), 48, y);
    doc.setFillColor(16, 185, 129);
    doc.rect(190, y - 9, ((W - 190 - 150) * c.total) / maxCat, 10, 'F');
    const over = c.budget > 0 && c.total > c.budget;
    if (over) doc.setTextColor(225, 29, 72);
    doc.text(`${fmt(c.total)} (${Math.round(c.share * 100)}%)`, W - 48, y, { align: 'right' });
    doc.setTextColor(0);
  }

  // 6-month trend
  y += 40;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Last 6 months', 48, y);
  doc.setFontSize(9);
  y += 18;
  const cols = [48, 160, 290, 420];
  ['Month', 'Income', 'Spending', 'Net'].forEach((h, i) => doc.text(h, cols[i], y));
  doc.setFont('helvetica', 'normal');
  for (const m of r.months) {
    y += 16;
    doc.text(m.month, cols[0], y);
    doc.text(fmt(m.income), cols[1], y);
    doc.text(fmt(m.expenses), cols[2], y);
    doc.text(fmt(m.income - m.expenses), cols[3], y);
  }

  doc.setFontSize(8);
  doc.setTextColor(140);
  doc.text(`Made with Mango · ${new Date().toLocaleDateString()}`, 48, doc.internal.pageSize.getHeight() - 32);
  doc.save(`mango-report-${fileStamp()}.pdf`);
}

/**
 * Deletes the person's transactions, budgets/categories, goals, subscriptions
 * and net worth items, on the server and on this device. The account, the
 * plan and business records (invoices, clients, employees) stay.
 */
export async function resetAllData(userId: string): Promise<void> {
  if (supabase) {
    for (const table of ['transactions', 'categories', 'goals', 'subscriptions', 'net_worth_items']) {
      const { error } = await supabase.from(table).delete().eq('user_id', userId);
      // A table that isn't there yet has nothing to delete.
      if (error && !(error.code === '42P01' || error.code === 'PGRST205')) {
        throw new Error(`Could not clear ${table}: ${error.message}`);
      }
    }
  }
  try {
    for (const key of [`transactions_${userId}`, `categories_${userId}`, `subscriptions_${userId}`]) window.localStorage.removeItem(key);
    const prefixes = ['mango.moneyTools.', 'mango.pulse.'];
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && prefixes.some(p => k.startsWith(p))) window.localStorage.removeItem(k);
    }
  } catch {
    /* storage unavailable */
  }
  clearLocalNetWorth(userId);
}
