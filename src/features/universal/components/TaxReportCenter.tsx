import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { FileText, Download, Calculator, Receipt, TrendingUp, AlertCircle } from 'lucide-react';
import { CpaReport } from './CpaReport';
import { downloadCsv } from '../../../lib/csv';
import { localTodayISO, toDateKey } from '../../../lib/date';

interface TaxReportCenterProps {
  transactions: any[];
  totalIncome: number;
  totalExpenses: number;
  currencySymbol: string;
  onOpenFeature?: (feature: string) => void;
  t?: any;
}

export function TaxReportCenter({
  transactions,
  totalIncome,
  totalExpenses,
  currencySymbol,
  onOpenFeature,
  t,
}: TaxReportCenterProps) {
  const taxData = useMemo(() => {
    const currentYear = String(new Date().getFullYear());
    const ytdTransactions = transactions.filter((t: any) => toDateKey(t.date).startsWith(currentYear));
    
    const ytdIncomeRaw = ytdTransactions
      .filter((t: any) => t.category === 'Income' || t.category === 'Ingresos')
      .reduce((sum: number, t: any) => sum + Math.abs(Number(t.amount) || 0), 0);
    
    const ytdExpensesRaw = ytdTransactions
      .filter((t: any) => t.category !== 'Income' && t.category !== 'Ingresos')
      .reduce((sum: number, t: any) => sum + Math.abs(Number(t.amount) || 0), 0);

    const round2 = (n: number) => Math.round(n * 100) / 100;
    const ytdIncome = round2(ytdIncomeRaw);
    const ytdExpenses = round2(ytdExpensesRaw);
    const netIncome = round2(ytdIncome - ytdExpenses);
    const taxableNet = Math.max(0, netIncome);
    const estimatedTax = round2(taxableNet * 0.25);
    
    const expensesByCategory = ytdTransactions
      .filter((t: any) => t.category !== 'Income' && t.category !== 'Ingresos')
      .reduce((acc: Record<string, number>, t: any) => {
        acc[t.category] = (acc[t.category] || 0) + Math.abs(Number(t.amount) || 0);
        return acc;
      }, {});

    return {
      ytdIncome,
      ytdExpenses,
      estimatedTax,
      netIncome,
      taxableNet,
      expensesByCategory,
      ytdTransactionCount: ytdTransactions.length,
    };
  }, [transactions]);

  const handleExportTaxReport = () => {
    const year = new Date().getFullYear();
    const categoryRows = Object.entries(taxData.expensesByCategory)
      .sort(([, a], [, b]) => (b as number) - (a as number))
      .map(([cat, amt]) => [cat, Math.round((amt as number) * 100) / 100]);
    downloadCsv(`mango-tax-report-${year}-${localTodayISO()}.csv`, [
      [`Mango YTD Tax Summary (${year})`],
      [`Generated on`, localTodayISO()],
      [],
      ['Metric', 'Amount'],
      ['YTD Gross Income', taxData.ytdIncome],
      ['Total Deductible Expenses', taxData.ytdExpenses],
      ['Net Taxable Income', taxData.taxableNet],
      ['Estimated Tax (25% of Net)', taxData.estimatedTax],
      [],
      ['Expense Category', 'YTD Total'],
      ...categoryRows,
    ]);
  };

  const topDeductions = useMemo(() => {
    return Object.entries(taxData.expensesByCategory)
      .sort(([, a], [, b]) => (b as number) - (a as number))
      .slice(0, 5)
      .map(([category, amount]) => ({ category, amount }));
  }, [taxData.expensesByCategory]);

  return (
    <div className="space-y-4 sm:space-y-6 h-full">
      {/* Tax Summary Card */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-500 flex items-center justify-center">
              <FileText size={24} className="text-white" />
            </div>
            <div>
              <h4 className="font-bold text-lg text-blue-900">Tax Report</h4>
              <p className="text-sm text-blue-600">{new Date().getFullYear()} YTD</p>
            </div>
          </div>
          <motion.button
            type="button"
            onClick={handleExportTaxReport}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Download size={16} />
            Export
          </motion.button>
        </div>

        {/* Tax Summary Grid - Responsive for all screens */}
        <div className="w-full mb-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
            {/* Income */}
            <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm hover:z-10 transition-all min-w-0">
              <p className="text-[11px] sm:text-xs text-blue-600 font-semibold uppercase tracking-wider mb-1 truncate">Income</p>
              <p className="text-base sm:text-lg lg:text-xl font-bold text-blue-900 truncate" title={`${currencySymbol}${taxData.ytdIncome.toLocaleString()}`}>{currencySymbol}{taxData.ytdIncome.toLocaleString()}</p>
            </div>
            
            {/* Expenses */}
            <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm hover:z-10 transition-all min-w-0">
              <p className="text-[11px] sm:text-xs text-rose-600 font-semibold uppercase tracking-wider mb-1 truncate">Expenses</p>
              <p className="text-base sm:text-lg lg:text-xl font-bold text-rose-700 truncate" title={`${currencySymbol}${taxData.ytdExpenses.toLocaleString()}`}>{currencySymbol}{taxData.ytdExpenses.toLocaleString()}</p>
            </div>
            
            {/* Est. Tax */}
            <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm hover:z-10 transition-all min-w-0">
              <p className="text-[11px] sm:text-xs text-amber-600 font-semibold uppercase tracking-wider mb-1 truncate">Est. Tax</p>
              <p className="text-base sm:text-lg lg:text-xl font-bold text-amber-700 truncate" title={`${currencySymbol}${taxData.estimatedTax.toLocaleString()}`}>{currencySymbol}{taxData.estimatedTax.toLocaleString()}</p>
            </div>
            
            {/* Net */}
            <div className="bg-white rounded-xl p-3 sm:p-4 shadow-sm hover:z-10 transition-all min-w-0">
              <p className="text-[11px] sm:text-xs text-emerald-600 font-semibold uppercase tracking-wider mb-1 truncate">Net</p>
              <p className="text-base sm:text-lg lg:text-xl font-bold text-emerald-700 truncate" title={`${currencySymbol}${taxData.netIncome.toLocaleString()}`}>{currencySymbol}{taxData.netIncome.toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* Top Deductions */}
        <div className="bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Receipt size={18} className="text-blue-600" />
            <span className="font-semibold text-blue-900 text-sm">Top Deductions</span>
          </div>
          <div className="space-y-2">
            {topDeductions.map((deduction, index) => (
              <div key={index} className="flex items-center justify-between py-1 border-b border-gray-100 last:border-0">
                <span className="text-sm text-blue-700">{deduction.category}</span>
                <span className="text-sm font-bold text-blue-900">{currencySymbol}{deduction.amount.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Tax Tools */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => onOpenFeature?.('taxCalculator')}
          className="flex items-center gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-blue-100 hover:border-blue-300 shadow-xs hover:shadow-md transition-all text-left group w-full cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-blue-400"
          type="button"
        >
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-blue-50 group-hover:bg-blue-100 flex items-center justify-center shrink-0 transition-colors">
            <Calculator size={20} className="text-blue-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-blue-950 text-sm truncate">Tax Calculator</p>
            <p className="text-xs text-blue-600/80 truncate">Estimate quarterly</p>
          </div>
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => onOpenFeature?.('generator1099')}
          className="flex items-center gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-emerald-100 hover:border-emerald-300 shadow-xs hover:shadow-md transition-all text-left group w-full cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-emerald-400"
          type="button"
        >
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 group-hover:bg-emerald-100 flex items-center justify-center shrink-0 transition-colors">
            <TrendingUp size={20} className="text-emerald-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-emerald-950 text-sm truncate">1099 Generator</p>
            <p className="text-xs text-emerald-600/80 truncate">For contractors</p>
          </div>
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => onOpenFeature?.('auditPrep')}
          className="flex items-center gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-amber-100 hover:border-amber-300 shadow-xs hover:shadow-md transition-all text-left group w-full cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-amber-400"
          type="button"
        >
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-amber-50 group-hover:bg-amber-100 flex items-center justify-center shrink-0 transition-colors">
            <AlertCircle size={20} className="text-amber-600 group-hover:scale-110 transition-transform" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-amber-950 text-sm truncate">Audit Prep</p>
            <p className="text-xs text-amber-600/80 truncate">Organize records</p>
          </div>
        </motion.button>
      </div>

      {/* CPA report: CSV + printable summary for the user's accountant */}
      {t?.cpaReport && (
        <CpaReport
          transactions={transactions}
          currencySymbol={currencySymbol}
          t={t}
        />
      )}
    </div>
  );
}
