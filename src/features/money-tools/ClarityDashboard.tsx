import React, { useMemo } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { Landmark } from 'lucide-react';
import { isIncomeTx, monthlyTotals, feeTransactions } from './moneyMath';
import { MoneyToolProps, useSaved, money, Panel, Stat, Note, EmptyState } from './ui';
import { parseLocalDate } from '../../lib/date';

const FALLBACK_COLORS = ['#059669', '#0EA5E9', '#F59E0B', '#8B5CF6', '#EF4444', '#14B8A6', '#EC4899', '#64748B'];

const REVIEW_STEPS = [
  'Add or import any missing transactions from this week',
  'Recategorize anything filed in the wrong place',
  'Check the leak list and handle one item',
  'Compare this month’s spending with your budget',
  'Move money toward one goal',
  'Look ahead at bills due next week',
];

const weekKey = (d = new Date()) => {
  const start = new Date(d);
  start.setDate(d.getDate() - d.getDay());
  return start.toISOString().substring(0, 10);
};

export function ClarityDashboard({ transactions, categories, goals, currencySymbol }: MoneyToolProps) {
  const thisMonth = new Date().toISOString().substring(0, 7);
  const [review, setReview] = useSaved<{ week: string; done: number[] }>('weeklyReview', { week: weekKey(), done: [] });
  const done = review.week === weekKey() ? review.done : [];

  const pie = useMemo(() => {
    const byCat = new Map<string, number>();
    for (const t of transactions) {
      if (isIncomeTx(t) || !t.date.startsWith(thisMonth)) continue;
      byCat.set(t.category, (byCat.get(t.category) || 0) + Math.abs(t.amount));
    }
    return [...byCat.entries()]
      .map(([name, value], i) => ({ name, value, color: categories.find(c => c.name === name)?.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length] }))
      .sort((a, b) => b.value - a.value);
  }, [transactions, categories, thisMonth]);

  const trend = useMemo(
    () =>
      monthlyTotals(transactions, 6).map(m => ({
        ...m,
        label: new Date(`${m.month}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short' }),
        net: m.income - m.expenses,
      })),
    [transactions],
  );

  const current = trend[trend.length - 1];
  const fees = useMemo(() => {
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    return feeTransactions(transactions).filter(t => parseLocalDate(t.date).getTime() >= cutoff);
  }, [transactions]);

  // Simple goal forecast: average monthly surplus of the last 3 months goes toward each goal.
  const avgSurplus = trend.slice(-4, -1).reduce((s, m) => s + m.net, 0) / 3;

  if (!transactions.length) {
    return <EmptyState>Add a few transactions and your clarity dashboard fills in.</EmptyState>;
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Income this month" value={money(currencySymbol, current.income)} />
        <Stat label="Spent this month" value={money(currencySymbol, current.expenses)} />
        <Stat label={current.net >= 0 ? 'Surplus' : 'Shortfall'} value={money(currencySymbol, current.net)} tone={current.net >= 0 ? 'good' : 'bad'} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel>
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Where this month’s money went</p>
          {pie.length ? (
            <>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pie} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="90%" paddingAngle={2}>
                      {pie.map(p => <Cell key={p.name} fill={p.color} />)}
                    </Pie>
                    <Tooltip formatter={(v) => money(currencySymbol, Number(v ?? 0))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1">
                {pie.slice(0, 5).map(p => (
                  <li key={p.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />{p.name}</span>
                    <span className="font-bold">{money(currencySymbol, p.value)} · {Math.round((p.value / current.expenses) * 100)}%</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Note>No spending recorded this month yet.</Note>
          )}
        </Panel>

        <Panel>
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Income vs spending, last 6 months</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={60} tickFormatter={v => money(currencySymbol, v)} />
                <Tooltip formatter={(v) => money(currencySymbol, Number(v ?? 0))} />
                <Legend />
                <Area type="monotone" dataKey="income" name="Income" stroke="#059669" fill="#059669" fillOpacity={0.15} strokeWidth={2} />
                <Area type="monotone" dataKey="expenses" name="Spending" stroke="#F97316" fill="#F97316" fillOpacity={0.15} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {goals.length > 0 && (
        <Panel>
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-3">Goals forecast</p>
          <ul className="space-y-3">
            {goals.map(g => {
              const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
              const left = Math.max(0, g.targetAmount - g.currentAmount);
              const months = left === 0 ? 0 : avgSurplus > 0 ? Math.ceil(left / avgSurplus) : null;
              return (
                <li key={g.id}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-bold">{g.name}</span>
                    <span className="text-gray-500">
                      {money(currencySymbol, g.currentAmount)} of {money(currencySymbol, g.targetAmount)}
                      {months === 0 ? ' · reached' : months ? ` · about ${months} mo at your recent surplus` : ' · needs a monthly surplus'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-200 dark:bg-slate-700 overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      {fees.length > 0 && (
        <Panel className="flex gap-3 border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800">
          <Landmark className="text-amber-600 shrink-0" size={20} />
          <div className="text-sm">
            <p className="font-bold text-amber-900 dark:text-amber-200">
              {fees.length} fee{fees.length === 1 ? '' : 's'} in the last 90 days, {money(currencySymbol, fees.reduce((s, t) => s + Math.abs(t.amount), 0), 2)} in total
            </p>
            <p className="text-xs text-amber-800 dark:text-amber-300 mt-1">{fees.slice(0, 3).map(f => f.description).join(', ')}</p>
          </div>
        </Panel>
      )}

      <Panel>
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300">Weekly 15-minute money review</p>
          <span className="text-xs text-gray-500">{done.length}/{REVIEW_STEPS.length}</span>
        </div>
        <ul className="space-y-2">
          {REVIEW_STEPS.map((step, i) => (
            <li key={step}>
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-emerald-600"
                  checked={done.includes(i)}
                  onChange={() =>
                    setReview({ week: weekKey(), done: done.includes(i) ? done.filter(x => x !== i) : [...done, i] })
                  }
                />
                <span className={done.includes(i) ? 'line-through text-gray-400' : ''}>{step}</span>
              </label>
            </li>
          ))}
        </ul>
        <Note>The checklist resets every Sunday.</Note>
      </Panel>
    </div>
  );
}
