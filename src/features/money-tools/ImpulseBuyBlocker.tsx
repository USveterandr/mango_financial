import React, { useMemo, useState } from 'react';
import { Hourglass, Plus, Trash2, ShoppingBag, X, Check } from 'lucide-react';
import { findRecurringCharges } from './moneyMath';
import { MoneyToolProps, useSaved, money, Panel, Stat, Field, NumberInput, TextInput, Note, EmptyState } from './ui';

interface WishItem {
  id: string;
  name: string;
  price: number;
  addedAt: string;
  waitDays: number;
  outcome?: 'bought' | 'skipped';
}

type SubVerdict = 'keep' | 'cut';

const DAY = 24 * 60 * 60 * 1000;

const FRICTION_TIPS = [
  'Remove saved cards from shopping sites and apps',
  'Unsubscribe from store emails and turn off shopping notifications',
  'Delete one shopping app from your phone',
  'Use debit or cash for fun money this month',
  'Sleep on any purchase over your limit',
  'Before buying, name what you would give up for it',
];

export function ImpulseBuyBlocker({ transactions, currencySymbol }: MoneyToolProps) {
  const [items, setItems] = useSaved<WishItem[]>('wishlist', []);
  const [verdicts, setVerdicts] = useSaved<Record<string, SubVerdict>>('subVerdicts', {});
  const [tips, setTips] = useSaved<number[]>('frictionTips', []);
  const [name, setName] = useState('');
  const [price, setPrice] = useState(0);
  const [waitDays, setWaitDays] = useState(30);

  const subs = useMemo(() => findRecurringCharges(transactions), [transactions]);
  const subsTotal = subs.reduce((s, r) => s + r.averageAmount, 0);
  const cutTotal = subs.filter(s => verdicts[s.merchant] === 'cut').reduce((s, r) => s + r.averageAmount, 0);
  const skippedTotal = items.filter(i => i.outcome === 'skipped').reduce((s, i) => s + i.price, 0);

  const add = () => {
    if (!name.trim()) return;
    setItems(list => [{ id: crypto.randomUUID(), name: name.trim(), price, addedAt: new Date().toISOString(), waitDays }, ...list]);
    setName('');
    setPrice(0);
  };

  const setOutcome = (id: string, outcome: WishItem['outcome']) => setItems(list => list.map(i => (i.id === id ? { ...i, outcome } : i)));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Saved by waiting" value={money(currencySymbol, skippedTotal)} tone="good" />
        <Stat label="Subscriptions you marked to cut" value={`${money(currencySymbol, cutTotal)}/mo`} tone={cutTotal ? 'good' : undefined} />
      </div>

      <Panel className="space-y-3">
        <p className="text-xs font-bold text-gray-600 dark:text-slate-300">Want something? Put it on the waiting list first.</p>
        <div className="grid grid-cols-2 sm:grid-cols-[2fr_1fr_1fr_auto] gap-2 items-end">
          <div className="col-span-2 sm:col-span-1"><Field label="Item"><TextInput value={name} onChange={setName} placeholder="New headphones" /></Field></div>
          <Field label={`Price (${currencySymbol})`}><NumberInput value={price} onChange={setPrice} /></Field>
          <Field label="Wait">
            <select value={waitDays} onChange={e => setWaitDays(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm">
              {[7, 14, 30, 60].map(d => <option key={d} value={d}>{d} days</option>)}
            </select>
          </Field>
          <button onClick={add} className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold">
            <Plus size={16} /> Add
          </button>
        </div>
      </Panel>

      {items.length === 0 ? (
        <EmptyState>Nothing on your waiting list. The next time you want to buy something you don't need, add it here and wait it out.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {items.map(i => {
            const unlock = new Date(i.addedAt).getTime() + i.waitDays * DAY;
            const daysLeft = Math.ceil((unlock - Date.now()) / DAY);
            return (
              <li key={i.id}>
                <Panel className="flex items-center gap-3">
                  {i.outcome ? <ShoppingBag size={18} className="text-gray-400 shrink-0" /> : <Hourglass size={18} className="text-amber-600 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-bold truncate ${i.outcome ? 'text-gray-400' : ''}`}>{i.name} · {money(currencySymbol, i.price)}</p>
                    <p className="text-xs text-gray-500">
                      {i.outcome === 'bought' ? 'You bought it after waiting.' : i.outcome === 'skipped' ? 'You skipped it. Nice.' : daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left. Still want it?` : 'Wait is over. Do you still want it?'}
                    </p>
                  </div>
                  {!i.outcome && (
                    <>
                      <button onClick={() => setOutcome(i.id, 'skipped')} title="Skip it" aria-label="Skip it" className="p-2 rounded-xl text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"><X size={18} /></button>
                      {daysLeft <= 0 && <button onClick={() => setOutcome(i.id, 'bought')} title="Bought it" aria-label="Bought it" className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700"><Check size={18} /></button>}
                    </>
                  )}
                  <button onClick={() => setItems(list => list.filter(x => x.id !== i.id))} aria-label="Remove" className="p-2 rounded-xl text-gray-400 hover:text-rose-600"><Trash2 size={16} /></button>
                </Panel>
              </li>
            );
          })}
        </ul>
      )}

      <Panel>
        <div className="flex justify-between items-baseline mb-1">
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300">Subscription check</p>
          <p className="text-xs text-gray-500">{money(currencySymbol, subsTotal, 2)}/mo · {money(currencySymbol, subsTotal * 12)}/yr</p>
        </div>
        <Note>Keep the ones that make your day better. Cut the ones you keep forgetting about.</Note>
        {subs.length === 0 ? (
          <p className="text-sm text-gray-500 mt-2">No repeating charges found in your transactions yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {subs.map(s => (
              <li key={s.merchant} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{s.label} · {money(currencySymbol, s.averageAmount, 2)}</span>
                <span className="flex gap-1 shrink-0">
                  {(['keep', 'cut'] as const).map(v => (
                    <button
                      key={v}
                      onClick={() => setVerdicts(prev => ({ ...prev, [s.merchant]: v }))}
                      className={`px-3 py-1 rounded-lg text-xs font-bold capitalize ${verdicts[s.merchant] === v ? (v === 'cut' ? 'bg-rose-600 text-white' : 'bg-emerald-600 text-white') : 'bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700'}`}
                    >
                      {v}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel>
        <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Add friction this month ({tips.length}/{FRICTION_TIPS.length})</p>
        <ul className="space-y-2">
          {FRICTION_TIPS.map((tip, i) => (
            <li key={tip}>
              <label className="flex items-center gap-3 text-sm cursor-pointer">
                <input type="checkbox" className="w-4 h-4 accent-emerald-600" checked={tips.includes(i)} onChange={() => setTips(t => (t.includes(i) ? t.filter(x => x !== i) : [...t, i]))} />
                <span className={tips.includes(i) ? 'line-through text-gray-400' : ''}>{tip}</span>
              </label>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
