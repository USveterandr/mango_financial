import React, { useMemo } from 'react';
import { ShieldCheck, FileWarning, Download, ClipboardList } from 'lucide-react';
import { downloadCsv } from '../../../lib/csv';

interface AuditPrepProps {
  transactions: any[];
  categories: any[];
  theme: any;
}

// Amount above which it's wise to keep a receipt.
const RECEIPT_THRESHOLD = 75;
const UNCATEGORIZED = new Set(['', 'other', 'otro', 'uncategorized']);

// Checks worked out from the entries themselves; nothing here is assumed.
export function AuditPrep({ transactions, categories, theme }: AuditPrepProps) {
  const stats = useMemo(() => {
    const total = transactions.length;
    const knownCategories = new Set(categories.map((c: any) => String(c.name).toLowerCase()));
    const uncategorized = transactions.filter(tx => UNCATEGORIZED.has(String(tx.category || '').trim().toLowerCase()));
    const unknownCategory = transactions.filter(tx => {
      const name = String(tx.category || '').trim().toLowerCase();
      return name && !UNCATEGORIZED.has(name) && knownCategories.size > 0 && !knownCategories.has(name);
    });
    const needsReceipt = transactions.filter(tx => Math.abs(Number(tx.amount) || 0) > RECEIPT_THRESHOLD);
    const missingDescription = transactions.filter(tx => !String(tx.description || '').trim());
    const categorizedPercent = total > 0 ? ((total - uncategorized.length) / total) * 100 : 0;
    return { total, uncategorized, unknownCategory, needsReceipt, missingDescription, categorizedPercent };
  }, [transactions, categories]);

  const checklist = [
    {
      label: stats.uncategorized.length === 0
        ? 'Every entry has a category'
        : `${stats.uncategorized.length} entries still in Other or uncategorized`,
      ok: stats.uncategorized.length === 0,
    },
    {
      label: stats.missingDescription.length === 0
        ? 'Every entry has a description'
        : `${stats.missingDescription.length} entries have no description`,
      ok: stats.missingDescription.length === 0,
    },
    {
      label: stats.unknownCategory.length === 0
        ? 'All categories still exist'
        : `${stats.unknownCategory.length} entries use a category you deleted`,
      ok: stats.unknownCategory.length === 0,
    },
    {
      label: `${stats.needsReceipt.length} entries over ${RECEIPT_THRESHOLD}: keep a receipt for each`,
      ok: stats.needsReceipt.length === 0,
    },
  ];

  const downloadAuditList = () => {
    const flagged = (tx: any) => {
      const notes: string[] = [];
      if (UNCATEGORIZED.has(String(tx.category || '').trim().toLowerCase())) notes.push('needs category');
      if (!String(tx.description || '').trim()) notes.push('needs description');
      if (Math.abs(Number(tx.amount) || 0) > RECEIPT_THRESHOLD) notes.push('keep receipt');
      return notes.join('; ');
    };
    const rows = [...transactions]
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .map(tx => [String(tx.date).slice(0, 10), tx.description, tx.category, Number(tx.amount) || 0, flagged(tx)]);
    downloadCsv(`mango-audit-list-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Date', 'Description', 'Category', 'Amount', 'To check'],
      ...rows,
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-800 text-center">
          <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-1">Categorized</p>
          <p className="text-2xl font-black text-emerald-700">{stats.categorizedPercent.toFixed(0)}%</p>
        </div>
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-800 text-center">
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-widest mb-1">Records</p>
          <p className="text-2xl font-black text-blue-700">{stats.total}</p>
        </div>
        <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-100 dark:border-amber-800 text-center">
          <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest mb-1">Need a receipt</p>
          <p className="text-2xl font-black text-amber-700">{stats.needsReceipt.length}</p>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-bold flex items-center gap-2">
          <ClipboardList size={18} className={theme.text} />
          Records Checklist
        </h3>

        {stats.total === 0 ? (
          <div className="py-10 text-center border-2 border-dashed border-gray-100 dark:border-slate-700 rounded-3xl">
            <p className="text-gray-400">Add some entries and this checklist fills in from them.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {checklist.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-3 p-4 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-2xl">
                <span className="text-sm font-medium text-gray-700 dark:text-slate-300">{item.label}</span>
                {item.ok ? (
                  <ShieldCheck className="text-emerald-500 shrink-0" size={20} />
                ) : (
                  <FileWarning className="text-amber-500 shrink-0" size={20} />
                )}
              </div>
            ))}
          </div>
        )}
        <p className="text-xs text-gray-400">
          This checks your Mango records only. It isn't tax advice; an accountant can tell you what else an audit would ask for.
        </p>
      </div>

      <button
        type="button"
        onClick={downloadAuditList}
        disabled={stats.total === 0}
        className={`w-full py-4 text-white font-bold rounded-2xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50 ${theme.primary} ${theme.shadow}`}
      >
        <Download size={18} />
        Download audit list (CSV)
      </button>
    </div>
  );
}
