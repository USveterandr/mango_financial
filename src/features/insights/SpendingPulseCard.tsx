import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ChevronDown, ChevronUp, Loader2, Lock, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { aiGenerate, aiOpenRouter } from '../../lib/api';
import { Markdown } from '../money-tools/Markdown';
import { money } from '../money-tools/ui';
import { buildSpendingPulse, weekKey } from './insightsMath';
import { markPulseSeen, pulseSeenWeek } from './notificationPrefs';
import type { Category, Transaction } from '../../types';

interface SpendingPulseCardProps {
  transactions: Transaction[];
  categories: Category[];
  currencySymbol: string;
  language: 'en' | 'es';
  /** The plan includes AI insights and has some left this month. */
  aiAllowed: boolean;
  onUpgrade: () => void;
  onAiUsed: () => void;
  /** Show the "new this week" dot (the weekly reminder is on in Settings). */
  remindWeekly: boolean;
}

const AI_CACHE_PREFIX = 'mango.pulse.ai.';

const SYSTEM =
  'You are Mango, a friendly personal finance assistant for Millennials and Gen Z. ' +
  'Write a short weekly spending report from the numbers given. Use only those numbers; never invent amounts. ' +
  'Use three short sections with headings: "What stood out", "Where you could save", "One thing to try this week". ' +
  'Bullets, plain words, under 180 words in total.';

function loadCachedAi(week: string): string {
  try {
    return window.localStorage.getItem(AI_CACHE_PREFIX + week) || '';
  } catch {
    return '';
  }
}

export function SpendingPulseCard({ transactions, categories, currencySymbol, language, aiAllowed, onUpgrade, onAiUsed, remindWeekly }: SpendingPulseCardProps) {
  const week = weekKey();
  const pulse = useMemo(() => buildSpendingPulse(transactions, categories), [transactions, categories]);
  const [open, setOpen] = useState(false);
  const [aiText, setAiText] = useState(() => loadCachedAi(week));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isNew, setIsNew] = useState(() => remindWeekly && pulseSeenWeek() !== week);

  useEffect(() => {
    setIsNew(remindWeekly && pulseSeenWeek() !== week);
  }, [remindWeekly, week]);

  const fmt = (n: number) => money(currencySymbol, n);
  const dateRange = `${pulse.periodStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${pulse.periodEnd.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  const up = pulse.changePct !== null && pulse.changePct > 0;

  const toggle = () => {
    setOpen(o => !o);
    if (isNew) {
      markPulseSeen(week);
      setIsNew(false);
    }
  };

  const generate = async () => {
    if (!aiAllowed) {
      onUpgrade();
      return;
    }
    setLoading(true);
    setError('');
    const lines = [
      `Period: last 7 days (${dateRange}).`,
      `Spent: ${fmt(pulse.spent)}. Income received: ${fmt(pulse.income)}.`,
      pulse.typicalWeek > 0 ? `Typical week over the 4 weeks before: ${fmt(pulse.typicalWeek)} (${pulse.changePct! >= 0 ? '+' : ''}${pulse.changePct!.toFixed(0)}%).` : 'No earlier weeks to compare with yet.',
      `By category (this week vs typical week): ${pulse.categories.slice(0, 8).map(c => `${c.name} ${fmt(c.spent)} vs ${fmt(c.typical)}`).join('; ') || 'none'}.`,
      `Unusually large purchases: ${pulse.unusual.map(t => `${t.description} ${fmt(Math.abs(t.amount))} (${t.category})`).join('; ') || 'none'}.`,
      `Budgets at 80% or more this month: ${pulse.budgetsAtRisk.map(b => `${b.name} ${b.pct.toFixed(0)}% of ${fmt(b.budget)}`).join('; ') || 'none'}.`,
      language === 'es' ? 'Write the report in Spanish.' : 'Write the report in English.',
    ];
    const prompt = `Here is my spending for the week.\n${lines.join('\n')}`;
    try {
      let text = '';
      try {
        text = await aiGenerate(prompt, SYSTEM);
      } catch {
        text = await aiOpenRouter(prompt, SYSTEM);
      }
      if (!text) throw new Error('empty');
      setAiText(text);
      onAiUsed();
      try {
        window.localStorage.setItem(AI_CACHE_PREFIX + week, text);
      } catch {
        /* storage unavailable */
      }
    } catch (e) {
      console.error('Spending Pulse AI failed', e);
      setError('Mango could not write the report just now. Try again in a minute.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-3xl border border-violet-100 dark:border-violet-900/40 bg-white/70 dark:bg-slate-900/60 backdrop-blur-md shadow-sm overflow-hidden">
      <button onClick={toggle} aria-expanded={open} className="w-full text-left p-4 sm:p-5 flex items-center gap-4">
        <span className="relative w-12 h-12 shrink-0 rounded-2xl bg-violet-600 text-white flex items-center justify-center">
          <Activity size={22} />
          {isNew && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 ring-2 ring-white dark:ring-slate-900" aria-label="New this week" />}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-gray-900 dark:text-slate-100">Spending Pulse</span>
          <span className="block text-xs text-gray-500 dark:text-slate-400 truncate">
            {pulse.transactionCount === 0
              ? 'No spending in the last 7 days yet'
              : `${fmt(pulse.spent)} spent in the last 7 days${pulse.changePct !== null ? `, ${Math.abs(pulse.changePct).toFixed(0)}% ${up ? 'more' : 'less'} than usual` : ''}`}
          </span>
        </span>
        {open ? <ChevronUp size={20} className="text-gray-400 shrink-0" /> : <ChevronDown size={20} className="text-gray-400 shrink-0" />}
      </button>

      {open && (
        <div className="px-4 sm:px-5 pb-5 space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-widest text-gray-400">{dateRange}</p>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-gray-50 dark:bg-slate-800/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Spent</p>
              <p className="text-lg font-bold text-gray-900 dark:text-slate-100 tabular-nums">{fmt(pulse.spent)}</p>
            </div>
            <div className="rounded-2xl bg-gray-50 dark:bg-slate-800/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Usual week</p>
              <p className="text-lg font-bold text-gray-900 dark:text-slate-100 tabular-nums">{pulse.hasHistory ? fmt(pulse.typicalWeek) : '—'}</p>
            </div>
            <div className="rounded-2xl bg-gray-50 dark:bg-slate-800/60 p-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Change</p>
              <p className={`text-lg font-bold tabular-nums flex items-center gap-1 ${pulse.changePct === null ? 'text-gray-900 dark:text-slate-100' : up ? 'text-rose-600' : 'text-emerald-600'}`}>
                {pulse.changePct === null ? '—' : <>{up ? <TrendingUp size={16} /> : <TrendingDown size={16} />}{Math.abs(pulse.changePct).toFixed(0)}%</>}
              </p>
            </div>
          </div>

          {pulse.categories.filter(c => c.change > 0 && c.spent > 0).length > 0 && (
            <div>
              <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-1.5">Up from a usual week</p>
              <ul className="space-y-1">
                {pulse.categories.filter(c => c.change > 0 && c.spent > 0).slice(0, 3).map(c => (
                  <li key={c.name} className="flex justify-between text-sm">
                    <span className="text-gray-700 dark:text-slate-300">{c.name}</span>
                    <span className="tabular-nums text-rose-600 font-semibold">+{fmt(c.change)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {pulse.unusual.length > 0 && (
            <div>
              <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-1.5">Unusually large purchases</p>
              <ul className="space-y-1">
                {pulse.unusual.map(t => (
                  <li key={t.id} className="flex justify-between text-sm gap-3">
                    <span className="text-gray-700 dark:text-slate-300 truncate">{t.description}</span>
                    <span className="tabular-nums font-semibold text-gray-900 dark:text-slate-100">{fmt(Math.abs(t.amount))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {pulse.budgetsAtRisk.length > 0 && (
            <div>
              <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-1.5">Budgets close to the limit this month</p>
              <ul className="space-y-1">
                {pulse.budgetsAtRisk.slice(0, 4).map(b => (
                  <li key={b.name} className="flex justify-between text-sm">
                    <span className="text-gray-700 dark:text-slate-300">{b.name}</span>
                    <span className={`tabular-nums font-semibold ${b.pct >= 100 ? 'text-rose-600' : 'text-amber-600'}`}>{b.pct.toFixed(0)}% of {fmt(b.budget)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-violet-100 dark:border-violet-900/40 bg-violet-50/60 dark:bg-violet-900/10 p-4">
            {aiText ? (
              <div className="text-sm text-gray-800 dark:text-slate-200">
                <Markdown text={aiText} />
                <button onClick={generate} disabled={loading} className="mt-3 text-xs font-bold text-violet-700 dark:text-violet-300 hover:underline disabled:opacity-50">
                  {loading ? 'Writing…' : 'Write it again'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <p className="flex-1 text-sm text-gray-700 dark:text-slate-300">Get this week's AI report: what stood out and where you could save.</p>
                <button
                  onClick={generate}
                  disabled={loading || pulse.transactionCount === 0}
                  className="shrink-0 min-h-[44px] px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : aiAllowed ? <Sparkles size={16} /> : <Lock size={16} />}
                  {aiAllowed ? 'AI report' : 'Upgrade'}
                </button>
              </div>
            )}
            {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
          </div>
        </div>
      )}
    </section>
  );
}
