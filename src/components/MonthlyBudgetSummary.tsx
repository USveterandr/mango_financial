import React, { useState, useRef } from 'react';
import React, { useState, useRef, useMemo } from 'react';
import { motion } from 'motion/react';
import { Calendar, PiggyBank, Download } from 'lucide-react';
import { Calendar, PiggyBank, Download, Share } from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const CustomTooltip = ({ active, payload, label, monthlySummaries, formatCurrency }: any) => {
  if (active && payload && payload.length) {
    const currentData = payload[0].payload;
    const [year, month] = currentData.month.split('-');
    const prevYearMonth = `${parseInt(year) - 1}-${month}`;
    const prevYearData = monthlySummaries.find((s: any) => s.month === prevYearMonth);

    const renderComparison = (current: number, previous: number | undefined) => {
      if (previous === undefined || previous === 0) return null;
      const diff = ((current - previous) / previous) * 100;
      const isIncrease = diff > 0;
      return (
        <div className="text-[10px] flex items-center gap-1 font-bold">
          <span className={isIncrease ? "text-emerald-500" : "text-rose-500"}>
            {isIncrease ? '↑' : '↓'} {Math.abs(diff).toFixed(1)}%
          </span>
          <span className="text-gray-400 font-normal">vs last year</span>
        </div>
      );
    };

    return (
      <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-gray-100 dark:border-slate-800 shadow-xl transition-all">
        <p className="text-xs font-black text-gray-900 dark:text-slate-100 mb-2 uppercase tracking-tighter">{label}</p>
        <div className="space-y-3">
          {payload.map((entry: any, index: number) => (
            <div key={index} className="space-y-0.5">
              <div className="flex items-center justify-between gap-6">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.fill }} />
                  <span className="text-[11px] text-gray-500 dark:text-slate-400 font-bold uppercase tracking-tight">{entry.name}</span>
                </div>
                <span className="text-xs font-black text-gray-900 dark:text-slate-100">
                  {formatCurrency(entry.value)}
                </span>
              </div>
              {entry.dataKey === 'income' && renderComparison(currentData.income, prevYearData?.income)}
              {entry.dataKey === 'expenses' && renderComparison(currentData.expenses, prevYearData?.expenses)}
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

interface MonthlySummary {
  month: string;
  income: number;
  expenses: number;
}

interface MonthlyBudgetSummaryProps {
  monthlySummaries: MonthlySummary[];
  theme: {
    primary: string;
    hover: string;
    shadow: string;
    border: string;
    bg: string;
    text: string;
    hex: string;
    icon: any;
  };
  t: any;
  formatCurrency: (amount: number | string) => string;
}

export const MonthlyBudgetSummary: React.FC<MonthlyBudgetSummaryProps> = ({ 
  monthlySummaries, 
  theme, 
  t,
  formatCurrency
}) => {
  const [viewType, setViewType] = useState<'monthly' | 'quarterly'>('monthly');
  const [isExporting, setIsExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    
    setIsExporting(true);
    // Small delay to allow the UI to re-render without the action buttons
    await new Promise(resolve => setTimeout(resolve, 100));

    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2, // Higher scale for better PDF quality
        useCORS: true,
        logging: false,
        backgroundColor: document.documentElement.classList.contains('dark') ? '#0f172a' : '#ffffff'
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [canvas.width, canvas.height]
      });
      
      pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
      pdf.save(`budget-report-${viewType}-${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error('Failed to generate PDF:', error);
    } finally {
      setIsExporting(false);
    }
  };

  if (!monthlySummaries || monthlySummaries.length === 0) return null;

  const displayData = viewType === 'monthly' 
    ? monthlySummaries 
    : Object.values(monthlySummaries.reduce((acc, curr) => {
        const [year, month] = curr.month.split('-');
        const quarter = Math.ceil(parseInt(month) / 3);
        const qKey = `${year}-Q${quarter}`;
        if (!acc[qKey]) acc[qKey] = { month: qKey, income: 0, expenses: 0 };
        acc[qKey].income += curr.income;
        acc[qKey].expenses += curr.expenses;
        return acc;
      }, {} as Record<string, MonthlySummary>));

  const relevantTransactions = useMemo(() => {
    const monthsInView = new Set(monthlySummaries.map(s => s.month));
    return allTransactions
      .filter(tx => monthsInView.has(tx.date.substring(0, 7)))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [allTransactions, monthlySummaries]);

  const chartData = [...displayData].reverse().map(m => {
    if (m.month.includes('Q')) {
      const [year, q] = m.month.split('-');
      return { ...m, name: `${q} ${year}`, savings: m.income - m.expenses };
    }
    const [year, month] = m.month.split('-');
    const monthName = new Date(parseInt(year), parseInt(month) - 1).toLocaleString('default', { month: 'short' });
    return {
      ...m,
      name: `${monthName} ${year}`,
      savings: m.income - m.expenses
    };
  });

  return (
    <div className="space-y-6" ref={reportRef}>
    <div className="space-y-6">
      <div ref={summaryRef} className="space-y-6">
      {isExporting && (
        <div className="mb-8 p-8 bg-white dark:bg-slate-900 border-b-2 border-gray-100 dark:border-slate-800 flex items-center justify-between rounded-t-3xl">
          <div className="flex items-center gap-4">
            <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg", theme.primary)}>
              <span className="text-white font-black text-2xl">B</span>
            </div>
            <div>
              <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tighter">BudgetWise AI</h1>
              <p className="text-sm font-bold text-emerald-600 uppercase tracking-widest">Financial Summary Report</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tighter">
              {viewType === 'monthly' ? 'Monthly' : 'Quarterly'} Analysis
            </p>
            <p className="text-sm font-medium text-gray-400">Generated on {new Date().toLocaleDateString()}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Calendar size={20} className="text-emerald-600" />
          <h3 className="font-bold text-lg">Budget Summary</h3>
        </div>

        {!isExporting && (
          <div className="flex items-center gap-3">
            <div className="flex bg-gray-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
          <div className="flex items-center gap-2">
            <div className="flex bg-gray-100 dark:bg-slate-800 p-1 rounded-xl w-fit mr-2">
              {(['monthly', 'quarterly'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setViewType(type)}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-xs font-bold transition-all uppercase tracking-wider",
                    viewType === type 
                      ? "bg-white dark:bg-slate-700 shadow-sm text-gray-900 dark:text-white" 
                      : "text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200"
                  )}
                >
                  {type}
                </button>
              ))}
            </div>

            <button
              onClick={handleExportPDF}
              className={cn(
                "p-2 rounded-xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:text-emerald-600 transition-all shadow-sm active:scale-95"
              )}
              title="Download Report"
              className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:text-emerald-600 transition-all shadow-sm active:scale-95"
              title="Download PDF"
            >
              <Download size={18} />
            </button>

            <button
              onClick={handleSharePDF}
              className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 text-gray-500 dark:text-slate-400 hover:text-emerald-600 transition-all shadow-sm active:scale-95"
              title="Share Report"
            >
              <Share size={18} />
            </button>
          </div>
        )}
      </div>
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm transition-all"
      >
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart 
              data={chartData}
              margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94A3B8', fontSize: 12 }}
                dy={10}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: '#94A3B8', fontSize: 12 }}
                tickFormatter={(val) => `$${val}`}
              />
              <Tooltip 
              cursor={{ fill: '#F8FAFC' }}
              content={
                <CustomTooltip 
                  monthlySummaries={monthlySummaries} 
                  formatCurrency={formatCurrency} 
                />
              }
              />
              <Legend 
                verticalAlign="top" 
                align="right" 
                iconType="circle"
                wrapperStyle={{ paddingBottom: '20px', fontSize: '12px', fontWeight: 500 }}
              />
              <Bar dataKey="income" name="Income" fill={theme.hex} radius={[4, 4, 0, 0]} barSize={20} />
              <Bar dataKey="expenses" name="Expenses" fill="#F43F5E" radius={[4, 4, 0, 0]} barSize={20} />
              <Bar dataKey="savings" name="Savings" radius={[4, 4, 0, 0]} barSize={20}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.income - entry.expenses >= 0 ? '#3B82F6' : '#E2E8F0'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {displayData.map(summary => {
          const diff = summary.income - summary.expenses;
          let displayName = "";
          
          if (summary.month.includes('Q')) {
            const [year, q] = summary.month.split('-');
            displayName = `${q} ${year}`;
          } else {
            const [year, month] = summary.month.split('-');
            const monthName = new Date(parseInt(year), parseInt(month) - 1).toLocaleString('default', { month: 'long' });
            displayName = `${monthName} ${year}`;
          }
          
          return (
            <motion.div 
              key={summary.month}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm space-y-3 transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-gray-900 dark:text-slate-100">{displayName}</span>
                <PiggyBank size={16} className={cn(diff >= 0 ? "text-emerald-500" : "text-rose-500")} />
              </div>
              
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500 dark:text-slate-400">{t.income}</span>
                  <span className="text-emerald-600 font-medium">+{formatCurrency(summary.income)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-gray-500 dark:text-slate-400">{t.monthlyExpenses}</span>
                  <span className="text-rose-600 font-medium">-{formatCurrency(summary.expenses)}</span>
                </div>
                <div className="pt-2 border-t border-gray-50 dark:border-slate-800 flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t.totalBalance}</span>
                  <span className={cn(
                    "font-bold",
                    diff >= 0 ? "text-emerald-600" : "text-rose-600"
                  )}>
                    {diff >= 0 ? '+' : ''}{formatCurrency(diff)}
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
      </div>

      {/* Hidden Transaction List for PDF Export (Page 2) */}
      {isExporting && (
        <div id="export-tx-list" className="p-10 bg-white dark:bg-slate-900 rounded-3xl min-w-[1000px]">
          <h2 className="text-2xl font-black mb-6 text-gray-900 dark:text-white uppercase tracking-tighter border-b-2 border-emerald-500 pb-2 w-fit">Detailed Ledger</h2>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 dark:border-slate-800">
                <th className="py-4 px-2 text-[10px] font-black text-gray-400 uppercase tracking-widest">Date</th>
                <th className="py-4 px-2 text-[10px] font-black text-gray-400 uppercase tracking-widest">Description</th>
                <th className="py-4 px-2 text-[10px] font-black text-gray-400 uppercase tracking-widest">Category</th>
                <th className="py-4 px-2 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {relevantTransactions.map(tx => (
                <tr key={tx.id} className="border-b border-gray-50 dark:border-slate-800/50">
                  <td className="py-4 px-2 text-sm font-medium text-gray-500">
                    {new Date(tx.date).toLocaleDateString()}
                  </td>
                  <td className="py-4 px-2 text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">
                    {tx.description}
                  </td>
                  <td className="py-4 px-2">
                    <span className="px-2 py-1 bg-gray-100 dark:bg-slate-800 text-[10px] font-bold rounded-lg text-gray-500 uppercase tracking-wider">
                      {tx.category}
                    </span>
                  </td>
                  <td className={cn(
                    "py-4 px-2 text-sm font-black text-right",
                    tx.category === 'Income' || tx.category === 'Ingresos' ? "text-emerald-600" : "text-gray-900 dark:text-white"
                  )}>
                    {tx.category === 'Income' || tx.category === 'Ingresos' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};