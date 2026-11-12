import React, { useMemo } from 'react';
import { MessageCircle } from 'lucide-react';
import { averageMonthly, bucketTotals, defaultBucket, isIncomeTx, type Bucket } from './moneyMath';
import { MoneyToolProps, useSaved, money, Panel, Field, NumberInput, TextInput, Note } from './ui';

const BUCKETS: { id: Bucket; name: string; share: number; color: string; what: string }[] = [
  { id: 'needs', name: 'Needs', share: 0.5, color: 'bg-sky-500', what: 'Housing, food, bills, transport' },
  { id: 'wants', name: 'Wants', share: 0.3, color: 'bg-amber-500', what: 'Eating out, fun, shopping' },
  { id: 'savings', name: 'Savings & debt', share: 0.2, color: 'bg-emerald-500', what: 'Savings, investing, extra debt payments' },
];

export function LoudBudgetPlanner({ transactions, categories, currencySymbol }: MoneyToolProps) {
  const month = new Date().toISOString().substring(0, 7);
  const suggestedIncome = useMemo(() => Math.round(averageMonthly(transactions, 'income')), [transactions]);
  const [incomeInput, setIncome] = useSaved<number>('loudIncome', 0);
  const [goal, setGoal] = useSaved<string>('loudGoal', '');
  const [trigger, setTrigger] = useSaved<string>('loudTrigger', '');
  const [mapping, setMapping] = useSaved<Record<string, Bucket>>('bucketMap', {});

  const income = incomeInput || suggestedIncome;
  const spentCats = useMemo(() => {
    const names = new Set<string>();
    for (const c of categories) if (c.name !== 'Income' && c.name !== 'Ingresos') names.add(c.name);
    for (const t of transactions) if (!isIncomeTx(t)) names.add(t.category);
    return [...names].sort();
  }, [categories, transactions]);
  const totals = bucketTotals(transactions, mapping, month);

  const goalText = goal.trim() || 'my savings goal';
  const phrases = [
    `I'm sitting this one out. I'm putting every spare dollar toward ${goalText} this month.`,
    `Can we do something free instead? I'm on a budget for ${goalText} and I'd still love to see you.`,
    `I'm doing a no-spend week, but I'm in for a walk or coffee at my place.`,
    `That's over my fun budget for the month. Could we pick a cheaper spot?`,
    `I'm keeping myself honest by saying it out loud: I'm saving for ${goalText}. Ask me how it's going.`,
  ];

  return (
    <div className="space-y-5">
      <Note>A loud budget means saying your money goals out loud instead of making excuses. It takes the shame out of saying no, and people around you start backing you up.</Note>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={`Monthly take-home (${currencySymbol})`} hint={suggestedIncome ? `Recent average ${money(currencySymbol, suggestedIncome)}` : undefined}>
          <NumberInput value={incomeInput} onChange={setIncome} placeholder={suggestedIncome ? String(suggestedIncome) : '0'} />
        </Field>
        <Field label="What you're saving for"><TextInput value={goal} onChange={setGoal} placeholder="an emergency fund" /></Field>
        <Field label="Your biggest spending trigger"><TextInput value={trigger} onChange={setTrigger} placeholder="weekend dinners out" /></Field>
      </div>

      <Panel className="space-y-4">
        <p className="text-xs font-bold text-gray-600 dark:text-slate-300">This month against 50/30/20</p>
        {BUCKETS.map(b => {
          const target = income * b.share;
          const actual = totals[b.id];
          const pct = target > 0 ? Math.min(100, (actual / target) * 100) : 0;
          const over = b.id !== 'savings' && target > 0 && actual > target;
          return (
            <div key={b.id}>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-bold">{b.name} <span className="font-normal text-xs text-gray-500">· {b.what}</span></span>
                <span className={over ? 'text-rose-600 font-bold' : 'text-gray-600'}>{money(currencySymbol, actual)} / {money(currencySymbol, target)}</span>
              </div>
              <div className="h-2 rounded-full bg-gray-200 dark:bg-slate-700 overflow-hidden">
                <div className={`h-full ${over ? 'bg-rose-500' : b.color}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
        {income <= 0 && <Note>Enter your monthly take-home to see your targets.</Note>}
      </Panel>

      {spentCats.length > 0 && (
        <Panel>
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Which bucket is each category?</p>
          <ul className="grid sm:grid-cols-2 gap-2">
            {spentCats.map(cat => {
              const current = mapping[cat] ?? defaultBucket(cat);
              return (
                <li key={cat} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{cat}</span>
                  <select
                    value={current}
                    onChange={e => setMapping(m => ({ ...m, [cat]: e.target.value as Bucket }))}
                    className="px-2 py-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    {BUCKETS.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <Panel>
        <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2 flex items-center gap-2"><MessageCircle size={14} /> Things you can say</p>
        <ul className="space-y-2">
          {phrases.map(p => <li key={p} className="text-sm bg-white dark:bg-slate-900 rounded-xl p-3 border border-gray-100 dark:border-slate-700">“{p}”</li>)}
        </ul>
        {trigger.trim() && (
          <p className="text-sm mt-3">
            <span className="font-bold">For {trigger.trim()}:</span> tell one friend your goal before the weekend, and ask them to check in with you after.
          </p>
        )}
      </Panel>
    </div>
  );
}
