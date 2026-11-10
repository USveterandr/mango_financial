import React from 'react';
import { ShieldCheck, FileWarning, Search, ClipboardList } from 'lucide-react';

interface AuditPrepProps {
  transactions: any[];
  categories: any[];
  theme: any;
}

export function AuditPrep({ transactions, categories, theme }: AuditPrepProps) {
  const totalTx = transactions.length;
  // Mocking doc coverage for the UI
  const documentedTxCount = Math.floor(totalTx * 0.85); 
  const coveragePercent = totalTx > 0 ? (documentedTxCount / totalTx) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-800 text-center">
          <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-1">Coverage</p>
          <p className="text-2xl font-black text-emerald-700">{coveragePercent.toFixed(0)}%</p>
        </div>
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-800 text-center">
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-1">Records</p>
          <p className="text-2xl font-black text-blue-700">{totalTx}</p>
        </div>
        <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-800 text-center">
          <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest mb-1">Risk Level</p>
          <p className="text-2xl font-black text-amber-700">Low</p>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold flex items-center gap-2">
          <ClipboardList size={18} className={theme.text} />
          Compliance Checklist
        </h3>
        
        <div className="space-y-2">
          {[
            { label: 'All business categories separated from personal', status: true },
            { label: 'Receipts attached to all transactions over $75', status: true },
            { label: 'Missing documentation for 12 items identified', status: false },
            { label: 'Quarterly estimated taxes logged', status: true },
            { label: 'Vendor W-9 forms collected', status: false },
          ].map((item, i) => (
            <div key={i} className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-2xl">
              <span className="text-sm font-medium text-gray-700 dark:text-slate-300">{item.label}</span>
              {item.status ? (
                <ShieldCheck className="text-emerald-500" size={20} />
              ) : (
                <FileWarning className="text-amber-500" size={20} />
              )}
            </div>
          ))}
        </div>
      </div>

      <button className={`w-full py-4 text-white font-bold rounded-2xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 ${theme.primary} ${theme.shadow}`}>
        <Search size={18} />
        Generate Audit Readiness Report
      </button>
    </div>
  );
}