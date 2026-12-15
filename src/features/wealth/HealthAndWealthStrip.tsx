import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CalendarDays, ChevronRight, Gauge, Landmark, Lock, X } from 'lucide-react';
import { money } from '../money-tools/ui';
import { isIncomeTx } from '../money-tools/moneyMath';
import { financialHealth, summarizeNetWorth, type NetWorthItem } from './wealthMath';
import type { Category, Transaction } from '../../types';

interface Props {
  transactions: Transaction[];
  categories: Category[];
  netWorthItems: NetWorthItem[];
  cashBalance: number;
  currency: string;
  currencySymbol: string;
  rates: Record<string, number> | null;
  planRank: number;
  onOpenWealth: () => void;
  onOpenPlan: (tab?: 'budgets' | 'calendar' | 'cashflow') => void;
}

const DISMISS_KEY = 'mango.overspendDismissed';

function ScoreMeter({ score }: { score: number }) {
  // Half-circle gauge, 0-100.
  const r = 40;
  const c = Math.PI * r;
  const color = score >= 80 ? '#059669' : score >= 65 ? '#10b981' : score >= 45 ? '#f59e0b' : '#e11d48';
  return (
    <svg viewBox="0 0 100 56" className="w-24 h-14" aria-hidden="true">
      <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="currentColor" strokeOpacity={0.12} strokeWidth={10} strokeLinecap="round" />
      <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} />
      <text x="50" y="48" textAnchor="middle" fontSize="20" fontWeight="800" fill="currentColor">{score}</text>
    </svg>
  );
}

export function HealthAndWealthStrip({ transactions, categories, netWorthItems, cashBalance, currency, currencySymbol, rates, planRank, onOpenWealth, onOpenPlan }: Props) {
  const fmt = (n: number) => money(currencySymbol, n);
  const health = useMemo(
    () => financialHealth({ transactions, categories, netWorthItems, cashBalance }),
    [transactions, categories, netWorthItems, cashBalance],
  );
  const nw = useMemo(() => summarizeNetWorth(netWorthItems, currency, rates), [netWorthItems, currency, rates]);
  const [showFactors, setShowFactors] = useState(false);

  // Pulse the net worth figure when it changes.
  const prev = useRef<number | null>(null);
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (prev.current !== null && Math.round(prev.current) !== Math.round(nw.netWorth)) {
      setPulse(true);
      const id = window.setTimeout(() => setPulse(false), 1200);
      prev.current = nw.netWorth;
      return () => window.clearTimeout(id);
    }
    prev.current = nw.netWorth;
  }, [nw.netWorth]);

  // Overspending: budgeted categories over their limit this month.
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const over = useMemo(() => {
    const spent = new Map<string, number>();
    for (const t of transactions) {
      if (isIncomeTx(t) || (t.date || '').slice(0, 7) !== monthKey) continue;
      spent.set(t.category, (spent.get(t.category) || 0) + Math.abs(Number(t.amount) || 0));
    }
    return categories
      .filter(c => Number(c.budget) > 0 && (spent.get(c.name) || 0) > Number(c.budget))
      .map(c => ({ name: c.name, by: (spent.get(c.name) || 0) - Number(c.budget) }));
  }, [transactions, categories, monthKey]);
  const overKey = `${monthKey}:${over.map(o => o.name).join('|')}`;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY);
    } catch {
      return null;
    }
  });
  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, overKey);
    } catch {
      /* storage unavailable */
    }
    setDismissed(overKey);
  };

  return (
    <div className="space-y-3">
      {over.length > 0 && dismissed !== overKey && (
        <div role="alert" className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-900/20 p-3 sm:p-4 flex items-start gap-3">
          <AlertTriangle size={20} className="text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 text-sm text-rose-800 dark:text-rose-200">
            <p className="font-bold">Over budget this month</p>
            <p className="text-xs mt-0.5">{over.slice(0, 3).map(o => `${o.name} by ${fmt(o.by)}`).join(', ')}{over.length > 3 ? ` and ${over.length - 3} more` : ''}.</p>
          </div>
          <button onClick={() => onOpenPlan('budgets')} className="shrink-0 min-h-[36px] px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold">Adjust</button>
          <button onClick={dismiss} aria-label="Dismiss" className="shrink-0 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-900/40"><X size={16} /></button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <section className="rounded-3xl border border-gray-100 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-4 text-gray-900 dark:text-slate-100">
          <button onClick={() => setShowFactors(s => !s)} aria-expanded={showFactors} className="w-full flex items-center gap-3 text-left">
            <ScoreMeter score={health.score} />
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-slate-400"><Gauge size={12} /> Financial health</span>
              <span className="block text-lg font-bold">{health.grade}</span>
              <span className="block text-[11px] text-gray-500">{showFactors ? 'Hide details' : 'See what counts'}</span>
            </span>
          </button>
          {showFactors && (
            <ul className="mt-3 space-y-2">
              {health.factors.map(f => (
                <li key={f.key}>
                  <div className="flex justify-between text-xs font-semibold"><span>{f.label}</span><span className="tabular-nums">{f.score}/{f.max}</span></div>
                  <div className="h-1.5 mt-1 rounded-full bg-gray-200 dark:bg-slate-700 overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: `${(f.score / f.max) * 100}%` }} /></div>
                  <p className="text-[11px] text-gray-500 mt-0.5">{f.tip}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <button onClick={onOpenWealth} className="text-left rounded-3xl border border-gray-100 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-4 flex items-center gap-3 hover:shadow-md transition-all">
          <span className="w-12 h-12 shrink-0 rounded-2xl bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center"><Landmark size={22} /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">Net worth</span>
            {planRank < 1 ? (
              <span className="flex items-center gap-1 text-sm font-bold text-gray-500"><Lock size={14} /> Solo plan and up</span>
            ) : netWorthItems.length === 0 ? (
              <span className="block text-sm font-bold text-gray-900 dark:text-slate-100">Add assets and debts</span>
            ) : (
              <span className={`block text-xl font-black tabular-nums transition-transform ${pulse ? 'animate-pulse scale-105' : ''} ${nw.netWorth >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{fmt(nw.netWorth)}</span>
            )}
            <span className="block text-[11px] text-gray-500 truncate">Investments, retirement, stock options</span>
          </span>
          <ChevronRight size={18} className="text-gray-400 shrink-0" />
        </button>

        <button onClick={() => onOpenPlan()} className="text-left rounded-3xl border border-gray-100 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 p-4 flex items-center gap-3 hover:shadow-md transition-all">
          <span className="w-12 h-12 shrink-0 rounded-2xl bg-sky-600 text-white flex items-center justify-center"><CalendarDays size={22} /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">Budget and planning</span>
            <span className="block text-sm font-bold text-gray-900 dark:text-slate-100">Budgets, calendar, cash flow</span>
            <span className="block text-[11px] text-gray-500 truncate">Monthly and yearly, zero-based</span>
          </span>
          <ChevronRight size={18} className="text-gray-400 shrink-0" />
        </button>
      </div>
    </div>
  );
}
