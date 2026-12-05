import React from 'react';
import { Plus } from 'lucide-react';
import { Category } from './App';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface QuickEntryProps {
  t: any;
  theme: any;
  currencySymbol: string;
  description: string;
  setDescription: (s: string) => void;
  amount: string;
  setAmount: (s: string) => void;
  transactionCategory: string;
  setTransactionCategory: (s: string) => void;
  categories: Category[];
  handleAddTransaction: (e: React.FormEvent) => void;
}

export const QuickEntry: React.FC<QuickEntryProps> = ({
  t, theme, currencySymbol, description, setDescription, amount, setAmount,
  transactionCategory, setTransactionCategory, categories, handleAddTransaction
}) => {
  return (
    <div className="bg-slate-950 text-white p-8 rounded-[2.5rem] shadow-2xl border border-slate-800 sticky top-24">
      <h3 className="text-2xl font-black mb-6 flex items-center gap-3">
        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white", theme.primary)}>
          <Plus size={24} />
        </div>
        Quick Entry
      </h3>
      <form onSubmit={handleAddTransaction} className="space-y-5">
        <div className="space-y-1">
          <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Merchant / Info</label>
          <input 
            type="text" 
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Apple Store"
            className="w-full px-5 py-4 rounded-2xl bg-slate-900 border border-slate-800 focus:border-emerald-500 outline-none transition-all text-white placeholder:text-slate-600"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">Amount</label>
          <div className="relative">
            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 font-bold">{currencySymbol}</span>
            <input 
              type="number" 
              inputMode="decimal"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full pl-10 pr-5 py-4 rounded-2xl bg-slate-900 border border-slate-800 focus:border-emerald-500 outline-none transition-all text-white text-xl font-bold tabular-nums"
            />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-black uppercase text-slate-500 tracking-widest ml-1">{t.category}</label>
          <select
            value={transactionCategory}
            onChange={(e) => setTransactionCategory(e.target.value)}
            className="w-full px-5 py-4 rounded-2xl bg-slate-900 border border-slate-800 focus:border-emerald-500 outline-none transition-all text-white appearance-none"
          >
            <option value="">Auto (AI)</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.name}>{(t.categories_list as any)[cat.name] || cat.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" className={cn("w-full py-5 rounded-2xl text-white font-black uppercase tracking-widest text-xs transition-all hover:scale-[1.02] active:scale-95", theme.primary)}>
          Record & Secure
        </button>
      </form>
    </div>
  );
};