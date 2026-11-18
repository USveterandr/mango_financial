import React, { useMemo, useState } from 'react';
import { FileText, Download, Printer } from 'lucide-react';
import { downloadCsv } from '../../../lib/csv';
import { downloadCpaReportPDF } from '../../../lib/pdf-generator';

interface CpaReportProps {
  transactions: any[];
  currencySymbol: string;
  /** 25% of income is set aside in the Tax Vault. */
  taxReserveRate?: number;
  t: any;
}

const THRESHOLD_1099 = 600;

function toISODate(d: Date): string {
  return d.toISOString().split('T')[0];
}

function isIncome(tx: any): boolean {
  return tx.category === 'Income' || tx.category === 'Ingresos';
}

export function CpaReport({ transactions, currencySymbol, taxReserveRate = 0.25, t }: CpaReportProps) {
  const now = new Date();
  const [startDate, setStartDate] = useState(() => toISODate(new Date(now.getFullYear(), 0, 1)));
  const [endDate, setEndDate] = useState(() => toISODate(now));

  const report = useMemo(() => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    const inRange = transactions.filter((tx: any) => {
      const d = new Date(tx.date);
      return d >= start && d <= end;
    });

    const income = inRange.filter(isIncome).reduce((s: number, tx: any) => s + Math.abs(tx.amount), 0);
    const expenses = inRange.filter((tx: any) => !isIncome(tx)).reduce((s: number, tx: any) => s + Math.abs(tx.amount), 0);

    const categoryMap: Record<string, number> = {};
    const payeeMap: Record<string, number> = {};
    for (const tx of inRange) {
      if (isIncome(tx)) continue;
      const amount = Math.abs(tx.amount);
      categoryMap[tx.category] = (categoryMap[tx.category] || 0) + amount;
      payeeMap[tx.description] = (payeeMap[tx.description] || 0) + amount;
    }
    const categoryTotals: { category: string; total: number }[] = Object.entries(categoryMap)
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    // Same rule as the 1099 generator: one payee paid $600+ in the period.
    const payees: { payee: string; total: number }[] = Object.entries(payeeMap)
      .map(([payee, total]) => ({ payee, total }))
      .filter((row) => row.total >= THRESHOLD_1099)
      .sort((a, b) => b.total - a.total);

    return {
      inRange,
      income,
      expenses,
      net: income - expenses,
      taxReserve: income * taxReserveRate,
      categoryTotals,
      payees,
    };
  }, [transactions, startDate, endDate, taxReserveRate]);

  const fileBase = `mango-cpa-report-${startDate}-to-${endDate}`;

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      [t.cpaReport.title],
      [`${t.cpaReport.period}: ${startDate} — ${endDate}`],
      [`${t.cpaReport.generatedOn}: ${toISODate(now)}`],
      [],
      [t.cpaReport.csvTransactions],
      ['Date', 'Description', 'Category', 'Amount'],
      ...report.inRange
        .slice()
        .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .map((tx: any) => [tx.date.split('T')[0], tx.description, tx.category, isIncome(tx) ? Math.abs(tx.amount) : -Math.abs(tx.amount)]),
      [],
      [t.cpaReport.csvCategoryTotals],
      ['Category', 'Total'],
      ...report.categoryTotals.map((row) => [row.category, Math.round(row.total * 100) / 100]),
      [],
      [t.cpaReport.csvTaxReserve],
      [t.cpaReport.income, Math.round(report.income * 100) / 100],
      [t.cpaReport.taxReserveNote, Math.round(report.taxReserve * 100) / 100],
      [],
      [t.cpaReport.csv1099],
      [t.cpaReport.thresholdNote(`${currencySymbol}${THRESHOLD_1099}`)],
      ['Payee', 'Total paid'],
      ...report.payees.map((row) => [row.payee, Math.round(row.total * 100) / 100]),
    ];
    downloadCsv(`${fileBase}.csv`, rows);
  };

  const exportPdf = async () => {
    await downloadCpaReportPDF(
      {
        periodStart: startDate,
        periodEnd: endDate,
        generatedOn: toISODate(now),
        currencySymbol,
        totalIncome: report.income,
        totalExpenses: report.expenses,
        net: report.net,
        taxReserve: report.taxReserve,
        categoryTotals: report.categoryTotals,
        payees1099: report.payees,
        transactionCount: report.inRange.length,
        labels: {
          title: t.cpaReport.title,
          period: t.cpaReport.period,
          generatedOn: t.cpaReport.generatedOn,
          income: t.cpaReport.income,
          expenses: t.cpaReport.expenses,
          net: t.cpaReport.net,
          taxReserve: t.cpaReport.csvTaxReserve,
          categoryTotals: t.cpaReport.csvCategoryTotals,
          payees1099: t.cpaReport.csv1099,
          thresholdNote: t.cpaReport.thresholdNote(`${currencySymbol}${THRESHOLD_1099}`),
          notTaxAdvice: t.cpaReport.notTaxAdvice,
        },
      },
      `${fileBase}.pdf`,
    );
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm p-6 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 flex items-center justify-center shrink-0">
          <FileText size={20} />
        </div>
        <div>
          <h3 className="font-bold text-gray-900 dark:text-white">{t.cpaReport.title}</h3>
          <p className="text-sm text-gray-500 dark:text-slate-400 leading-relaxed">{t.cpaReport.body}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-widest">{t.cpaReport.from}</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-slate-100"
          />
        </label>
        <label className="block">
          <span className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-widest">{t.cpaReport.to}</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-gray-900 dark:text-slate-100"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={exportCsv}
          disabled={report.inRange.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors disabled:opacity-50"
        >
          <Download size={16} />
          {t.cpaReport.downloadCsv}
        </button>
        <button
          type="button"
          onClick={exportPdf}
          disabled={report.inRange.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 bg-gray-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl font-bold text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          <Printer size={16} />
          {t.cpaReport.downloadPdf}
        </button>
      </div>

      {report.inRange.length === 0 ? (
        <p className="text-sm text-gray-400">{t.cpaReport.noTransactions}</p>
      ) : (
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="bg-gray-50 dark:bg-slate-800 rounded-2xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{t.cpaReport.income}</p>
            <p className="font-black text-emerald-600">{currencySymbol}{report.income.toLocaleString()}</p>
          </div>
          <div className="bg-gray-50 dark:bg-slate-800 rounded-2xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{t.cpaReport.expenses}</p>
            <p className="font-black text-rose-600">{currencySymbol}{report.expenses.toLocaleString()}</p>
          </div>
          <div className="bg-gray-50 dark:bg-slate-800 rounded-2xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{t.cpaReport.net}</p>
            <p className="font-black text-gray-900 dark:text-white">{currencySymbol}{report.net.toLocaleString()}</p>
          </div>
        </div>
      )}

      <p className="text-[11px] text-gray-400 leading-relaxed">
        {t.cpaReport.notTaxAdvice} {t.cpaReport.shareLinkSoon}
      </p>
    </div>
  );
}
