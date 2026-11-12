import React, { useMemo } from 'react';
import { Repeat, Coffee, AlertTriangle, TrendingUp, Copy, Landmark, Check } from 'lucide-react';
import { detectLeaks, type LeakKind } from './moneyMath';
import { MoneyToolProps, useSaved, money, Panel, Stat, Note, EmptyState } from './ui';

const ICONS: Record<LeakKind, React.ElementType> = {
  subscription: Repeat,
  'small-purchases': Coffee,
  'over-budget': AlertTriangle,
  'rising-category': TrendingUp,
  duplicate: Copy,
  fee: Landmark,
};

const ACTION: Record<LeakKind, string> = {
  subscription: 'Cancel it, downgrade it, or keep it on purpose.',
  'small-purchases': 'Set a weekly cap for this category.',
  'over-budget': 'Hold spending here for the rest of the month.',
  'rising-category': 'Look at what changed and decide if it should stay.',
  duplicate: 'Check your statement and ask the merchant for a refund if it is a mistake.',
  fee: 'Call the bank or card and ask for the fee to be waived.',
};

export function ExpenseLeakDetector({ transactions, categories, currencySymbol }: MoneyToolProps) {
  const leaks = useMemo(() => detectLeaks(transactions, categories), [transactions, categories]);
  const [handled, setHandled] = useSaved<string[]>('handledLeaks', []);

  const keyOf = (l: (typeof leaks)[number]) => `${l.kind}:${l.title}`;
  const open = leaks.filter(l => !handled.includes(keyOf(l)));
  const monthly = open.reduce((s, l) => s + l.monthlyImpact, 0);

  if (!transactions.length) {
    return <EmptyState>Add or import a few weeks of transactions and Mango will look for leaks.</EmptyState>;
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Leaks found" value={String(open.length)} />
        <Stat label="Possible monthly savings" value={money(currencySymbol, monthly)} tone={monthly > 0 ? 'good' : undefined} />
      </div>

      {!open.length ? (
        <EmptyState>No leaks stand out right now. Mango checks again each time you open this.</EmptyState>
      ) : (
        <ol className="space-y-3">
          {open.map((l, i) => {
            const Icon = ICONS[l.kind];
            return (
              <li key={keyOf(l)}>
                <Panel className="flex gap-3">
                  <div className="shrink-0 w-9 h-9 rounded-xl bg-white dark:bg-slate-900 flex items-center justify-center text-amber-600">
                    <Icon size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-sm text-gray-900 dark:text-slate-100 truncate">{i + 1}. {l.title}</p>
                      <p className="font-bold text-sm text-rose-600 shrink-0">{money(currencySymbol, l.monthlyImpact)}/mo</p>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{l.detail}</p>
                    <p className="text-xs text-gray-700 dark:text-slate-300 mt-1">{ACTION[l.kind]}</p>
                  </div>
                  <button
                    onClick={() => setHandled(h => [...h, keyOf(l)])}
                    aria-label="Mark as handled"
                    title="Mark as handled"
                    className="self-center p-2 rounded-xl text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                  >
                    <Check size={18} />
                  </button>
                </Panel>
              </li>
            );
          })}
        </ol>
      )}

      {handled.length > 0 && (
        <button onClick={() => setHandled([])} className="text-xs font-bold text-gray-500 hover:text-gray-700">
          Show {handled.length} handled item{handled.length === 1 ? '' : 's'} again
        </button>
      )}
      <Note>Leaks are ranked by how much they cost you each month. Mango spots them from your own transactions, so the better your records, the better the list.</Note>
    </div>
  );
}
