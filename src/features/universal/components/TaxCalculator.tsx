import React, { useState } from 'react';
import { Calculator, AlertCircle } from 'lucide-react';

interface TaxCalculatorProps {
  totalIncome: number;
  totalExpenses: number;
  currencySymbol: string;
  theme: any;
}

export function TaxCalculator({ totalIncome, totalExpenses, currencySymbol, theme }: TaxCalculatorProps) {
  const [taxRate, setTaxRate] = useState(25);
  const taxableIncome = Math.max(0, totalIncome - totalExpenses);
  const estimatedLiability = taxableIncome * (taxRate / 100);

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-2xl border border-blue-100 dark:border-blue-800 flex gap-3">
        <AlertCircle className="text-blue-600 shrink-0" size={20} />
        <p className="text-sm text-blue-800 dark:text-blue-200">
          This is a rough estimate based on your Year-to-Date net income. It does not account for specific deductions, credits, or filing status.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Gross Income</p>
          <p className="text-xl font-bold text-gray-900 dark:text-slate-100">{currencySymbol}{totalIncome.toLocaleString()}</p>
        </div>
        <div className="p-4 bg-gray-50 dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Taxable Net</p>
          <p className="text-xl font-bold text-gray-900 dark:text-slate-100">{currencySymbol}{taxableIncome.toLocaleString()}</p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <label className="text-sm font-bold text-gray-700 dark:text-slate-300">Expected Tax Rate</label>
          <span className="px-3 py-1 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg font-bold">{taxRate}%</span>
        </div>
        <input 
          type="range" 
          min="0" 
          max="50" 
          value={taxRate} 
          onChange={(e) => setTaxRate(parseInt(e.target.value))}
          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
        />
      </div>

      <div className={`p-6 rounded-3xl ${theme.bg} border-2 ${theme.border} text-center`}>
        <div className="w-12 h-12 rounded-full bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center mx-auto mb-3">
          <Calculator className={theme.text} size={24} />
        </div>
        <h3 className="text-sm font-bold text-gray-500 dark:text-slate-400 uppercase tracking-widest">Estimated Liability</h3>
        <p className={`text-4xl font-black ${theme.text} tracking-tight mt-1`}>
          {currencySymbol}{estimatedLiability.toLocaleString(undefined, { maximumFractionDigits: 0 })}
        </p>
      </div>

      <div className="space-y-3">
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Quarterly Payment Schedule</h4>
        {[1, 2, 3, 4].map(q => (
          <div key={q} className="flex justify-between items-center p-3 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-xl">
            <span className="text-sm font-medium">Q{q} Estimated Payment</span>
            <span className="text-sm font-bold">{currencySymbol}{(estimatedLiability / 4).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}