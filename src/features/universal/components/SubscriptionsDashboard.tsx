import React from 'react';
import { motion } from 'motion/react';
import { CreditCard, AlertTriangle, Calendar, TrendingUp, Sparkles, Trash2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Subscription {
  id: string;
  name: string;
  amount: number;
  billing_cycle: 'weekly' | 'monthly' | 'yearly';
  next_billing_date: string;
  category: string;
  is_active: boolean;
  is_unused?: boolean;
}

interface SubscriptionsDashboardProps {
  subscriptions: Subscription[];
  formatCurrency: (amount: number) => string;
  theme: {
    primary: string;
    text: string;
    bg: string;
    border: string;
    shadow: string;
  };
  t: any;
}

export function SubscriptionsDashboard({ subscriptions, formatCurrency, theme, t }: SubscriptionsDashboardProps) {
  const activeSubs = subscriptions.filter(s => s.is_active);
  
  const monthlyTotal = activeSubs.reduce((acc, sub) => {
    if (sub.billing_cycle === 'weekly') return acc + (sub.amount * 4);
    if (sub.billing_cycle === 'yearly') return acc + (sub.amount / 12);
    return acc + sub.amount;
  }, 0);

  const potentialSavings = activeSubs
    .filter(s => s.is_unused)
    .reduce((acc, sub) => acc + sub.amount, 0);

  return (
    <div className="space-y-6">
      {/* 💳 Subscription Intelligence Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Total Monthly Bill</p>
            <h2 className="text-3xl font-black text-gray-900 dark:text-white">
              {formatCurrency(monthlyTotal)}
            </h2>
          </div>
          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg", theme.primary, theme.shadow)}>
            <TrendingUp size={24} />
          </div>
        </div>

        {potentialSavings > 0 && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-rose-50 dark:bg-rose-950/20 p-6 rounded-3xl border border-rose-100 dark:border-rose-900/50 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500 flex items-center justify-center text-white shadow-lg shadow-rose-500/20">
              <AlertTriangle size={24} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-rose-600 dark:text-rose-400 font-bold text-sm">Potential Savings Found!</p>
              <p className="text-rose-800 dark:text-rose-300 text-xs font-medium leading-tight">
                Cancel <span className="font-black">{activeSubs.filter(s => s.is_unused).length} unused</span> services to save {formatCurrency(potentialSavings)}/mo.
              </p>
            </div>
          </motion.div>
        )}
      </div>

      {/* 📋 Detected Subscriptions List */}
      <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-50 dark:border-slate-800 flex items-center justify-between bg-gray-50/50 dark:bg-slate-800/50">
          <h3 className="font-bold text-gray-900 dark:text-white">Recurring Charges</h3>
          <span className="text-[10px] font-black uppercase text-gray-400 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-gray-100 dark:border-slate-800">
            {activeSubs.length} Active
          </span>
        </div>

        <div className="divide-y divide-gray-50 dark:divide-slate-800">
          {activeSubs.map((sub) => (
            <div key={sub.id} className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group hover:bg-gray-50/50 dark:hover:bg-slate-800/30 transition-colors">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-12 h-12 rounded-2xl flex items-center justify-center relative transition-transform group-hover:scale-110",
                  sub.is_unused ? "bg-rose-100 text-rose-600" : "bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400"
                )}>
                  <CreditCard size={22} />
                  {sub.is_unused && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 rounded-full border-2 border-white dark:border-slate-900" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-gray-900 dark:text-white">{sub.name}</h4>
                    {sub.is_unused && (
                      <span className="text-[9px] font-black uppercase text-rose-600 bg-rose-100 px-1.5 py-0.5 rounded tracking-tighter">
                        Unused
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-gray-400 font-medium">
                    <span className="flex items-center gap-1">
                      <Calendar size={12} />
                      Next: {new Date(sub.next_billing_date).toLocaleDateString()}
                    </span>
                    <span className="capitalize px-1.5 py-0.5 bg-gray-100 dark:bg-slate-800 rounded">
                      {sub.billing_cycle}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-6">
                <div className="text-right">
                  <p className="text-lg font-black text-gray-900 dark:text-white">
                    {formatCurrency(sub.amount)}
                  </p>
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                    {sub.billing_cycle}
                  </p>
                </div>
                <button 
                  onClick={() => alert('Cancel feature triggered')}
                  className="p-2 text-gray-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-all sm:opacity-0 group-hover:opacity-100"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 🧙‍♂️ AI Upsell Section */}
      <div className="bg-violet-50 dark:bg-violet-950/20 p-6 rounded-3xl border border-violet-100 dark:border-violet-900/50 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-violet-900 dark:text-violet-100 font-bold flex items-center gap-2">
            <Sparkles size={16} />
            Smart Negotiation
          </p>
          <p className="text-violet-700 dark:text-violet-300 text-sm">
            AI can lower your internet and insurance bills. Users save an average of $240/year.
          </p>
        </div>
        <button className={cn("px-6 py-3 text-white font-black rounded-xl shadow-lg transition-all active:scale-95 text-xs uppercase tracking-widest", theme.primary, theme.shadow)}>
          Negotiate Bills
        </button>
      </div>
    </div>
  );
}