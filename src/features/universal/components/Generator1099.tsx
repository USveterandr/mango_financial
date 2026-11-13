import React, { useMemo } from 'react';
import { FileText, Download, CheckCircle2 } from 'lucide-react';
import { downloadCsv } from '../../../lib/csv';

interface Generator1099Props {
  transactions: any[];
  currencySymbol: string;
  theme: any;
}

export function Generator1099({ transactions, currencySymbol, theme }: Generator1099Props) {
  const threshold = 600;
  
  const contractorPayments = useMemo(() => {
    const vendors: Record<string, number> = {};
    transactions.forEach(tx => {
      if (tx.category !== 'Income' && tx.category !== 'Ingresos') {
        vendors[tx.description] = (vendors[tx.description] || 0) + Math.abs(tx.amount);
      }
    });
    return Object.entries(vendors)
      .filter(([, amount]) => amount >= threshold)
      .sort(([, a], [, b]) => b - a);
  }, [transactions]);

  // A list to check with an accountant, not a filing: the IRS takes 1099s
  // through FIRE or IRIS, which need payee tax IDs Mango doesn't keep.
  const exportList = () => {
    const year = new Date().getFullYear();
    downloadCsv(`mango-1099-candidates-${year}.csv`, [
      ['Payee (as entered)', 'Total paid', 'Threshold'],
      ...contractorPayments.map(([vendor, total]) => [vendor, Math.round(total * 100) / 100, threshold]),
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-lg">Eligible Vendors</h3>
          <p className="text-sm text-gray-500">Payments exceeding {currencySymbol}{threshold} threshold</p>
        </div>
        <button
          type="button"
          onClick={exportList}
          disabled={contractorPayments.length === 0}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-white font-bold text-sm ${theme.primary} shadow-lg ${theme.shadow} disabled:opacity-50`}
        >
          <Download size={16} />
          Export list (CSV)
        </button>
      </div>

      <div className="space-y-3">
        {contractorPayments.length > 0 ? (
          contractorPayments.map(([vendor, total]) => (
            <div key={vendor} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-gray-100 dark:border-slate-700 flex items-center justify-between group hover:border-emerald-200 transition-all">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-600">
                  <FileText size={20} />
                </div>
                <div>
                  <p className="font-bold text-gray-900 dark:text-slate-100">{vendor}</p>
                  <p className="text-xs text-gray-500">NEC-1099 Potential</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-lg font-black text-gray-900 dark:text-slate-100">{currencySymbol}{total.toLocaleString()}</p>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 uppercase tracking-widest bg-emerald-50 px-2 py-0.5 rounded-full mt-1">
                  <CheckCircle2 size={10} /> Over Limit
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="py-12 text-center border-2 border-dashed border-gray-100 rounded-3xl">
            <p className="text-gray-400">No vendors found above the {currencySymbol}{threshold} threshold.</p>
          </div>
        )}
      </div>
    </div>
  );
}