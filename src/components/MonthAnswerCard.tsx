// The first thing on the dashboard: one answer for this month.
// "Left this month", "Over budget by", or "Spent this month" when no budget is set.
import React from 'react';
import { Camera, Plus } from 'lucide-react';
import type { MonthAnswer } from '../lib/budget';

interface Props {
  answer: MonthAnswer;
  language: 'en' | 'es';
  format: (amount: number, currency?: string) => string;
  categoryLabel: (name: string) => string;
  freeEntriesLeft: number | null; // null when on a paid plan or trial
  onAdd: () => void;
  onScan: () => void;
  onSetBudget: () => void;
  onUpgrade: () => void;
}

const TEXT = {
  en: {
    left: 'Left this month',
    over: 'Over budget by',
    spent: 'Spent this month',
    of: (spent: string, budget: string) => `${spent} spent of ${budget}`,
    perDay: (v: string) => `${v} a day for the rest of the month`,
    setBudget: 'Set a monthly budget',
    empty: 'Nothing yet this month. Scan a receipt or add a purchase.',
    add: 'Add',
    scan: 'Scan receipt',
    free: (n: number) => `Free plan: ${n} of 9 entries left this month.`,
    upgrade: 'Try Mango free for 7 days',
  },
  es: {
    left: 'Te queda este mes',
    over: 'Pasado del presupuesto por',
    spent: 'Gastado este mes',
    of: (spent: string, budget: string) => `${spent} gastado de ${budget}`,
    perDay: (v: string) => `${v} al día por el resto del mes`,
    setBudget: 'Pon un presupuesto mensual',
    empty: 'Nada aún este mes. Escanea un recibo o agrega una compra.',
    add: 'Agregar',
    scan: 'Escanear recibo',
    free: (n: number) => `Plan gratis: te quedan ${n} de 9 entradas este mes.`,
    upgrade: 'Prueba Mango gratis 7 días',
  },
};

export function MonthAnswerCard({ answer, language, format, categoryLabel, freeEntriesLeft, onAdd, onScan, onSetBudget, onUpgrade }: Props): React.ReactElement {
  const tx = TEXT[language];
  const money = (n: number) => format(n, answer.currency);
  const hasBudget = answer.status !== 'no-budget';
  const label = !hasBudget ? tx.spent : answer.status === 'over' ? tx.over : tx.left;
  const big = !hasBudget ? answer.spent : Math.abs(answer.left);
  const color = answer.status === 'over' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white';
  const top = answer.byCategory.filter((c) => c.spent > 0).slice(0, 3);

  return (
    <section className="rounded-3xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
      <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-5xl font-black tracking-tight tabular-nums ${color}`}>{money(big)}</p>

      {hasBudget ? (
        <div className="mt-3 space-y-2">
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${answer.status === 'over' ? 'bg-rose-500' : 'bg-emerald-500'}`}
              style={{ width: `${Math.min(100, (answer.spent / answer.budget) * 100)}%` }}
            />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            {tx.of(money(answer.spent), money(answer.budget))}
            {answer.status === 'on-track' && <> · {tx.perDay(money(answer.safePerDay))}</>}
          </p>
        </div>
      ) : (
        <button type="button" onClick={onSetBudget} className="mt-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-4 min-h-[44px]">
          {tx.setBudget}
        </button>
      )}

      {top.length > 0 ? (
        <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {top.map((c) => (
            <li key={c.name} className="flex items-center justify-between py-2 text-sm">
              <span className="text-slate-700 dark:text-slate-200">{categoryLabel(c.name)}</span>
              <span className={`tabular-nums font-semibold ${c.over ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}`}>
                {money(c.spent)}
                {c.budget > 0 && <span className="font-normal text-slate-400"> / {money(c.budget)}</span>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{tx.empty}</p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" onClick={onScan} className="min-h-[48px] rounded-2xl bg-emerald-600 text-white font-bold flex items-center justify-center gap-2 active:scale-[0.98]">
          <Camera size={18} /> {tx.scan}
        </button>
        <button type="button" onClick={onAdd} className="min-h-[48px] rounded-2xl border border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-slate-100 flex items-center justify-center gap-2 active:scale-[0.98]">
          <Plus size={18} /> {tx.add}
        </button>
      </div>

      {freeEntriesLeft !== null && (
        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          {tx.free(freeEntriesLeft)}{' '}
          <button type="button" onClick={onUpgrade} className="font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-2">
            {tx.upgrade}
          </button>
        </p>
      )}
    </section>
  );
}
