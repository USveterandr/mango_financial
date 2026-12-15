import React, { useMemo, useState } from 'react';
import { ResponsiveContainer, Sankey, Tooltip } from 'recharts';
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Loader2, Lock, Minus, Plus, X } from 'lucide-react';
import { buildReport, exportReportPdf, exportReportXlsx } from './reports';
import { money, Note, Panel, Stat } from '../money-tools/ui';
import { isIncomeTx } from '../money-tools/moneyMath';
import { cashFlowSankey } from './wealthMath';
import type { Category, Transaction } from '../../types';

export type PlanTab = 'budgets' | 'calendar' | 'cashflow' | 'report';

interface PlanHubProps {
  transactions: Transaction[];
  categories: Category[];
  currency: string;
  currencySymbol: string;
  planRank: number;
  initialTab?: PlanTab;
  onClose: () => void;
  onUpgrade: (feature: string, plan: string) => void;
  onSetBudget: (categoryId: string, monthlyBudget: number) => Promise<void>;
}

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayKey = (date: string) => (date || '').slice(0, 10);

export function PlanHub({ transactions, categories, currency, currencySymbol, planRank, initialTab = 'budgets', onClose, onUpgrade, onSetBudget }: PlanHubProps) {
  const [tab, setTab] = useState<PlanTab>(initialTab);
  const fmt = (n: number, d = 0) => money(currencySymbol, n, d);
  const tabs: { id: PlanTab; label: string; locked: boolean }[] = [
    { id: 'budgets', label: 'Budgets', locked: false },
    { id: 'calendar', label: 'Calendar', locked: false },
    { id: 'cashflow', label: 'Cash flow', locked: planRank < 1 },
    { id: 'report', label: 'Report card', locked: false },
  ];
  const current = tabs.find(t => t.id === tab)!;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Plan"
        className="bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92dvh] overflow-y-auto"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 px-4 pt-2 pb-3 sm:py-4 space-y-3">
          <div className="sm:hidden w-9 h-1 rounded-full bg-gray-300 dark:bg-slate-700 mx-auto" aria-hidden="true" />
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-lg sm:text-xl font-bold text-gray-900 dark:text-slate-100">Budget and planning</h2>
            <button onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
              <X size={20} />
            </button>
          </div>
          <div className="flex gap-1 overflow-x-auto -mx-1 px-1" role="tablist">
            {tabs.map(t => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`shrink-0 min-h-[40px] px-4 rounded-full text-sm font-bold flex items-center gap-1.5 ${tab === t.id ? 'bg-emerald-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'}`}
              >
                {t.locked && <Lock size={12} />}
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="p-4 sm:p-6">
          {current.locked ? (
            <div className="p-8 text-center space-y-3">
              <Lock className="mx-auto text-gray-400" />
              <p className="text-sm text-gray-600 dark:text-slate-300">The cash-flow diagram is part of the Solo plan and up.</p>
              <button onClick={() => onUpgrade('Cash-flow diagram', 'solo')} className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-bold">See plans</button>
            </div>
          ) : tab === 'budgets' ? (
            <BudgetsTab transactions={transactions} categories={categories} fmt={fmt} onSetBudget={onSetBudget} />
          ) : tab === 'report' ? (
            <ReportTab transactions={transactions} categories={categories} currency={currency} currencySymbol={currencySymbol} fmt={fmt} />
          ) : tab === 'calendar' ? (
            <CalendarTab transactions={transactions} fmt={fmt} />
          ) : (
            <CashFlowTab transactions={transactions} fmt={fmt} />
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function BudgetsTab({
  transactions,
  categories,
  fmt,
  onSetBudget,
}: {
  transactions: Transaction[];
  categories: Category[];
  fmt: (n: number, d?: number) => string;
  onSetBudget: (id: string, monthly: number) => Promise<void>;
}) {
  const [view, setView] = useState<'month' | 'year'>('month');
  const [busy, setBusy] = useState<string | null>(null);
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const yearKey = String(now.getFullYear());
  const factor = view === 'month' ? 1 : 12;

  const { spent, income } = useMemo(() => {
    const spent = new Map<string, number>();
    let income = 0;
    for (const t of transactions) {
      const d = dayKey(t.date);
      const inPeriod = view === 'month' ? d.startsWith(monthKey) : d.startsWith(yearKey);
      if (!inPeriod) continue;
      const v = Math.abs(Number(t.amount) || 0);
      if (isIncomeTx(t)) income += v;
      else spent.set(t.category, (spent.get(t.category) || 0) + v);
    }
    return { spent, income };
  }, [transactions, view, monthKey, yearKey]);

  const expenseCats = categories.filter(c => c.name !== 'Income' && c.name !== 'Ingresos');
  const budgeted = expenseCats.reduce((s, c) => s + (Number(c.budget) || 0) * factor, 0);
  const leftToAssign = income - budgeted;

  const adjust = async (c: Category, monthly: number) => {
    setBusy(c.id);
    try {
      await onSetBudget(c.id, Math.max(0, Math.round(monthly)));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex gap-2" role="group" aria-label="Budget period">
        {(['month', 'year'] as const).map(v => (
          <button key={v} onClick={() => setView(v)} className={`min-h-[40px] px-4 rounded-full text-sm font-bold border ${view === v ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent' : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300'}`}>
            {v === 'month' ? 'This month' : `${yearKey} (year)`}
          </button>
        ))}
      </div>

      <div className="grid gap-3 grid-cols-3">
        <Stat label={view === 'month' ? 'Income this month' : 'Income this year'} value={fmt(income)} tone="good" />
        <Stat label="Budgeted" value={fmt(budgeted)} />
        <Stat label="Left to assign" value={fmt(leftToAssign)} tone={Math.abs(leftToAssign) < 1 ? 'good' : leftToAssign < 0 ? 'bad' : undefined} />
      </div>
      <Note>
        Zero-based budgeting gives every dollar of income a job, so "left to assign" reaches zero. Put anything left over into a savings or debt category.
        {view === 'year' && ' Year view shows monthly budgets × 12 against spending so far this year.'}
      </Note>

      <ul className="space-y-2">
        {expenseCats.map(c => {
          const budget = (Number(c.budget) || 0) * factor;
          const s = spent.get(c.name) || 0;
          const pct = budget > 0 ? (s / budget) * 100 : 0;
          const over = budget > 0 && s > budget;
          return (
            <li key={c.id} className="p-3 rounded-2xl bg-gray-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.color || '#10b981' }} />
                <span className="flex-1 min-w-0 text-sm font-semibold text-gray-900 dark:text-slate-100 truncate">{c.name}</span>
                <span className={`text-xs tabular-nums ${over ? 'text-rose-600 font-bold' : 'text-gray-500'}`}>{fmt(s)} / {budget ? fmt(budget) : 'no budget'}</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-gray-200 dark:bg-slate-700 overflow-hidden">
                <div className={`h-full rounded-full ${over ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, pct)}%` }} />
              </div>
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-gray-400 mr-1">Monthly budget {fmt(Number(c.budget) || 0)}</span>
                <button disabled={busy === c.id || !(Number(c.budget) > 0)} onClick={() => adjust(c, (Number(c.budget) || 0) * 0.9)} aria-label={`Lower ${c.name} budget 10%`} className="min-h-[32px] px-2 rounded-lg border border-gray-200 dark:border-slate-700 text-xs font-bold flex items-center gap-0.5 disabled:opacity-40">
                  <Minus size={12} /> 10%
                </button>
                <button disabled={busy === c.id} onClick={() => adjust(c, Math.max((Number(c.budget) || 0) * 1.1, (Number(c.budget) || 0) + 10))} aria-label={`Raise ${c.name} budget 10%`} className="min-h-[32px] px-2 rounded-lg border border-gray-200 dark:border-slate-700 text-xs font-bold flex items-center gap-0.5 disabled:opacity-40">
                  <Plus size={12} /> 10%
                </button>
                {over && view === 'month' && (
                  <button disabled={busy === c.id} onClick={() => adjust(c, s)} className="min-h-[32px] px-2 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 text-xs font-bold disabled:opacity-40">
                    Match spending ({fmt(s)})
                  </button>
                )}
                {leftToAssign > 0 && view === 'month' && (
                  <button disabled={busy === c.id} onClick={() => adjust(c, (Number(c.budget) || 0) + leftToAssign)} className="min-h-[32px] px-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold disabled:opacity-40">
                    Assign the {fmt(leftToAssign)} left here
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------

function CalendarTab({ transactions, fmt }: { transactions: Transaction[]; fmt: (n: number, d?: number) => string }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState<string | null>(null);

  const byDay = useMemo(() => {
    const m = new Map<string, { income: number; spent: number; list: Transaction[] }>();
    for (const t of transactions) {
      const k = dayKey(t.date);
      const row = m.get(k) || { income: 0, spent: 0, list: [] };
      const v = Math.abs(Number(t.amount) || 0);
      if (isIncomeTx(t)) row.income += v;
      else row.spent += v;
      row.list.push(t);
      m.set(k, row);
    }
    return m;
  }, [transactions]);

  const first = cursor;
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1))];
  const today = ymd(new Date());
  const monthTotals = cells.reduce(
    (acc, d) => {
      if (!d) return acc;
      const r = byDay.get(ymd(d));
      if (r) {
        acc.income += r.income;
        acc.spent += r.spent;
      }
      return acc;
    },
    { income: 0, spent: 0 },
  );
  const sel = selected ? byDay.get(selected) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="Previous month" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-slate-800"><ChevronLeft size={18} /></button>
        <p className="flex-1 text-center font-bold text-gray-900 dark:text-slate-100">{cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</p>
        <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="Next month" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-slate-800"><ChevronRight size={18} /></button>
      </div>
      <div className="flex justify-center gap-4 text-xs">
        <span className="text-emerald-600 font-semibold">In {fmt(monthTotals.income)}</span>
        <span className="text-rose-600 font-semibold">Out {fmt(monthTotals.spent)}</span>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
          <span key={d} className="text-[10px] font-bold uppercase text-gray-400 py-1">{d}</span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const k = ymd(d);
          const r = byDay.get(k);
          return (
            <button
              key={k}
              onClick={() => setSelected(k === selected ? null : k)}
              className={`min-h-[56px] rounded-xl p-1 text-left flex flex-col border ${k === selected ? 'border-emerald-500' : 'border-transparent'} ${k === today ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-gray-50 dark:bg-slate-800/60'}`}
              aria-label={`${d.toLocaleDateString()}${r ? `, spent ${fmt(r.spent)}, received ${fmt(r.income)}` : ''}`}
            >
              <span className="text-[11px] font-bold text-gray-600 dark:text-slate-300">{d.getDate()}</span>
              {r && r.spent > 0 && <span className="text-[10px] tabular-nums text-rose-600 leading-tight truncate">-{fmt(r.spent)}</span>}
              {r && r.income > 0 && <span className="text-[10px] tabular-nums text-emerald-600 leading-tight truncate">+{fmt(r.income)}</span>}
            </button>
          );
        })}
      </div>
      {sel && (
        <Panel>
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">{new Date(selected + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <ul className="space-y-1">
            {sel.list.map(t => (
              <li key={t.id} className="flex justify-between gap-3 text-sm">
                <span className="truncate text-gray-700 dark:text-slate-300">{t.description} <span className="text-gray-400">· {t.category}</span></span>
                <span className={`tabular-nums font-semibold ${isIncomeTx(t) ? 'text-emerald-600' : 'text-rose-600'}`}>{isIncomeTx(t) ? '+' : '-'}{fmt(Math.abs(t.amount), 2)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

const SANKEY_COLORS = ['#059669', '#0ea5e9', '#7c3aed', '#f59e0b', '#e11d48', '#14b8a6', '#8b5cf6', '#64748b', '#10b981', '#f97316'];

function SankeyNode(props: any) {
  const { x, y, width, height, index, payload } = props;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} fill={SANKEY_COLORS[index % SANKEY_COLORS.length]} rx={2} />
      <text x={x + width + 6} y={y + height / 2} dominantBaseline="middle" fontSize={11} fill="currentColor">
        {payload.name}
      </text>
    </g>
  );
}

function CashFlowTab({ transactions, fmt }: { transactions: Transaction[]; fmt: (n: number, d?: number) => string }) {
  const [range, setRange] = useState<'month' | 'last' | 'year'>('month');
  const now = new Date();
  const [start, end] =
    range === 'month'
      ? [ymd(new Date(now.getFullYear(), now.getMonth(), 1)), ymd(now)]
      : range === 'last'
        ? [ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)), ymd(new Date(now.getFullYear(), now.getMonth(), 0))]
        : [`${now.getFullYear()}-01-01`, ymd(now)];
  const data = useMemo(() => cashFlowSankey(transactions, start, end), [transactions, start, end]);

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap" role="group" aria-label="Period">
        {([['month', 'This month'], ['last', 'Last month'], ['year', 'This year']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setRange(id)} className={`min-h-[40px] px-4 rounded-full text-sm font-bold border ${range === id ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent' : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300'}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 grid-cols-3">
        <Stat label="Money in" value={fmt(data.income)} tone="good" />
        <Stat label="Money out" value={fmt(data.spent)} tone="bad" />
        <Stat label={data.saved >= 0 ? 'Saved' : 'From savings'} value={fmt(Math.abs(data.saved))} tone={data.saved >= 0 ? 'good' : 'bad'} />
      </div>
      {data.links.length === 0 ? (
        <Note>No income or spending in this period yet.</Note>
      ) : (
        <Panel className="text-gray-700 dark:text-slate-300">
          <div className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <Sankey
                data={data}
                node={<SankeyNode />}
                nodePadding={18}
                nodeWidth={10}
                margin={{ top: 10, bottom: 10, left: 0, right: 110 }}
                link={{ stroke: '#10b981', strokeOpacity: 0.25 }}
                iterations={32}
              >
                <Tooltip formatter={(v: number) => fmt(v)} />
              </Sankey>
            </ResponsiveContainer>
          </div>
        </Panel>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function ReportTab({
  transactions,
  categories,
  currency,
  currencySymbol,
  fmt,
}: {
  transactions: Transaction[];
  categories: Category[];
  currency: string;
  currencySymbol: string;
  fmt: (n: number, d?: number) => string;
}) {
  const now = new Date();
  const [start, setStart] = useState(ymd(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [end, setEnd] = useState(ymd(now));
  const [busy, setBusy] = useState<'xlsx' | 'pdf' | null>(null);
  const [error, setError] = useState('');
  const input = { transactions, categories, currency, currencySymbol, start, end };
  const r = useMemo(() => buildReport(input), [transactions, categories, start, end]); // eslint-disable-line react-hooks/exhaustive-deps
  const maxMonth = Math.max(1, ...r.months.map(m => Math.max(m.income, m.expenses)));

  const run = async (kind: 'xlsx' | 'pdf') => {
    setBusy(kind);
    setError('');
    try {
      if (kind === 'xlsx') await exportReportXlsx(input);
      else await exportReportPdf(input);
    } catch (e) {
      console.error('Report export failed', e);
      setError('The file could not be made. Try again.');
    } finally {
      setBusy(null);
    }
  };

  const inputClass = 'px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-bold text-gray-600 dark:text-slate-300 space-y-1">
          <span className="block">From</span>
          <input type="date" className={inputClass} value={start} max={end} onChange={e => setStart(e.target.value)} />
        </label>
        <label className="text-xs font-bold text-gray-600 dark:text-slate-300 space-y-1">
          <span className="block">To</span>
          <input type="date" className={inputClass} value={end} min={start} onChange={e => setEnd(e.target.value)} />
        </label>
      </div>
      <div className="grid gap-3 grid-cols-3">
        <Stat label="Money in" value={fmt(r.income)} tone="good" />
        <Stat label="Money out" value={fmt(r.spent)} tone="bad" />
        <Stat label="Net" value={fmt(r.net)} tone={r.net >= 0 ? 'good' : 'bad'} />
      </div>
      {r.categories.length > 0 && (
        <Panel>
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Spending by category</p>
          <ul className="space-y-1.5">
            {r.categories.slice(0, 8).map(c => (
              <li key={c.name} className="text-sm">
                <div className="flex justify-between"><span>{c.name}</span><span className="tabular-nums">{fmt(c.total)} · {Math.round(c.share * 100)}%</span></div>
                <div className="h-1.5 mt-1 rounded-full bg-gray-200 dark:bg-slate-700 overflow-hidden"><div className="h-full bg-rose-500" style={{ width: `${c.share * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel>
        <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Last 6 months</p>
        <div className="flex items-end gap-2 h-28" aria-hidden="true">
          {r.months.map(m => (
            <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
              <div className="w-full flex items-end gap-0.5 h-24">
                <div className="flex-1 bg-emerald-500 rounded-t" style={{ height: `${(m.income / maxMonth) * 100}%` }} />
                <div className="flex-1 bg-rose-400 rounded-t" style={{ height: `${(m.expenses / maxMonth) * 100}%` }} />
              </div>
              <span className="text-[10px] text-gray-400">{m.month.slice(5)}</span>
            </div>
          ))}
        </div>
      </Panel>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => run('xlsx')} disabled={busy !== null} className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
          {busy === 'xlsx' ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />} Export to Excel
        </button>
        <button onClick={() => run('pdf')} disabled={busy !== null} className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-bold flex items-center gap-2 disabled:opacity-50">
          {busy === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Export to PDF
        </button>
      </div>
      <Note>The Excel file opens in Google Sheets too. To build slides, open the PDF or the sheet in Google Slides and insert the charts.</Note>
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
