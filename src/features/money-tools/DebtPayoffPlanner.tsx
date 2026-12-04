import React, { useMemo } from 'react';
import { Plus, Trash2, Trophy } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import { simulatePayoff, HYBRID_QUICK_WIN_LIMIT, type Debt, type PayoffStrategy } from './moneyMath';
import { MoneyToolProps, useSaved, money, formatMonths, Panel, Field, NumberInput, TextInput, Note, EmptyState } from './ui';

const STRATEGIES: { id: PayoffStrategy; name: string; how: string }[] = [
  { id: 'snowball', name: 'Snowball', how: 'Smallest balance first, for fast wins.' },
  { id: 'avalanche', name: 'Avalanche', how: 'Highest interest rate first, for the least interest.' },
  { id: 'hybrid', name: 'Hybrid', how: `Balances under ${HYBRID_QUICK_WIN_LIMIT.toLocaleString()} first, then highest rate.` },
];

const COLORS: Record<PayoffStrategy, string> = { snowball: '#0EA5E9', avalanche: '#059669', hybrid: '#F59E0B' };

const newDebt = (): Debt => ({ id: crypto.randomUUID(), name: '', balance: 0, apr: 0, minPayment: 0 });

export function DebtPayoffPlanner({ currencySymbol }: MoneyToolProps) {
  const [debts, setDebts] = useSaved<Debt[]>('debts', [newDebt()]);
  const [extra, setExtra] = useSaved<number>('debtExtra', 100);

  const valid = debts.filter(d => d.balance > 0 && d.minPayment > 0);
  const results = useMemo(() => STRATEGIES.map(s => simulatePayoff(valid, extra, s.id)), [valid, extra]);
  const best = results.filter(r => r.feasible).sort((a, b) => a.totalInterest - b.totalInterest)[0];
  const worst = results.filter(r => r.feasible).sort((a, b) => b.totalInterest - a.totalInterest)[0];

  const chartData = useMemo(() => {
    const longest = Math.max(0, ...results.map(r => r.balanceByMonth.length));
    const step = Math.max(1, Math.ceil(longest / 36));
    const rows: Record<string, number>[] = [];
    for (let m = 0; m <= longest; m += step) {
      const row: Record<string, number> = { month: m };
      for (const r of results) row[r.strategy] = m === 0 ? valid.reduce((s, d) => s + d.balance, 0) : Math.round(r.balanceByMonth[m - 1] ?? 0);
      rows.push(row);
    }
    return rows;
  }, [results, valid]);

  const update = (id: string, patch: Partial<Debt>) => setDebts(ds => ds.map(d => (d.id === id ? { ...d, ...patch } : d)));

  return (
    <div className="space-y-5">
      <Note>Add each debt with its balance, interest rate and minimum payment. Mango compares three payoff methods using the same monthly budget.</Note>

      <div className="space-y-3">
        {debts.map(d => (
          <Panel key={d.id} className="grid grid-cols-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 items-end">
            <div className="col-span-2 sm:col-span-1">
              <Field label="Debt"><TextInput value={d.name} onChange={name => update(d.id, { name })} placeholder="Visa card" /></Field>
            </div>
            <Field label={`Balance (${currencySymbol})`}><NumberInput value={d.balance} onChange={balance => update(d.id, { balance })} /></Field>
            <Field label="Rate (APR %)"><NumberInput value={d.apr} step={0.01} onChange={apr => update(d.id, { apr })} /></Field>
            <Field label={`Minimum (${currencySymbol})`}><NumberInput value={d.minPayment} onChange={minPayment => update(d.id, { minPayment })} /></Field>
            <button
              aria-label="Remove debt"
              onClick={() => setDebts(ds => (ds.length > 1 ? ds.filter(x => x.id !== d.id) : [newDebt()]))}
              className="p-2 rounded-xl text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 justify-self-end"
            >
              <Trash2 size={18} />
            </button>
          </Panel>
        ))}
        <button onClick={() => setDebts(ds => [...ds, newDebt()])} className="flex items-center gap-2 text-sm font-bold text-emerald-600 hover:text-emerald-700">
          <Plus size={16} /> Add another debt
        </button>
      </div>

      <Field label={`Extra you can pay each month on top of minimums (${currencySymbol})`}>
        <NumberInput value={extra} onChange={setExtra} />
      </Field>

      {!valid.length ? (
        <EmptyState>Enter at least one debt with a balance and a minimum payment to see your plan.</EmptyState>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {STRATEGIES.map((s, i) => {
              const r = results[i];
              const isBest = best && r.strategy === best.strategy;
              return (
                <Panel key={s.id} className={isBest ? 'ring-2 ring-emerald-500' : ''}>
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-bold text-gray-900 dark:text-slate-100">{s.name}</p>
                    {isBest && <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-600"><Trophy size={12} /> Least interest</span>}
                  </div>
                  <p className="text-[11px] text-gray-500 mb-3">{s.how}</p>
                  {r.feasible ? (
                    <div className="space-y-1 text-sm">
                      <p><span className="text-gray-500">Debt-free in </span><span className="font-bold">{formatMonths(r.months)}</span></p>
                      <p><span className="text-gray-500">Interest paid </span><span className="font-bold">{money(currencySymbol, r.totalInterest)}</span></p>
                      <p className="text-[11px] text-gray-500 pt-1">Order: {r.payoffOrder.map(p => p.name || 'Unnamed').join(' → ')}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-rose-600">These payments don't get ahead of the interest. Raise the extra amount.</p>
                  )}
                </Panel>
              );
            })}
          </div>

          {best && worst && worst.totalInterest - best.totalInterest >= 1 && (
            <Note>
              {STRATEGIES.find(s => s.id === best.strategy)!.name} saves you {money(currencySymbol, worst.totalInterest - best.totalInterest)} in interest
              compared with {STRATEGIES.find(s => s.id === worst.strategy)!.name}. Snowball can still be worth it if early wins keep you going.
            </Note>
          )}

          <Panel>
            <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Total balance over time</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} label={{ value: 'Months', position: 'insideBottomRight', offset: -2, fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} width={60} tickFormatter={v => money(currencySymbol, v)} />
                  <Tooltip formatter={(v) => money(currencySymbol, Number(v ?? 0))} labelFormatter={l => `Month ${l}`} />
                  <Legend />
                  {STRATEGIES.map(s => (
                    <Line key={s.id} type="monotone" dataKey={s.id} name={s.name} stroke={COLORS[s.id]} dot={false} strokeWidth={2} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Note>Estimates assume rates and minimums stay the same and no new charges. Your lender's statement is the final word.</Note>
        </>
      )}
    </div>
  );
}
