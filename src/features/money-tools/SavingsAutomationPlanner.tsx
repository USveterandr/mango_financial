import React, { useMemo } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { buildSavingsPlan, averageMonthly } from './moneyMath';
import { MoneyToolProps, useSaved, money, formatMonths, Panel, Stat, Field, NumberInput, Note } from './ui';

const HYSA_CHECKLIST = [
  'Insured (FDIC for banks, NCUA for credit unions)',
  'No monthly fee and no minimum balance to earn the rate',
  'A competitive rate, compared on the bank’s own site today',
  'Free, quick transfers to and from your checking account',
  'Lets you set up automatic recurring deposits',
  'Separate from checking, so the money is out of sight',
];

export function SavingsAutomationPlanner({ transactions, currencySymbol }: MoneyToolProps) {
  const suggestedIncome = useMemo(() => Math.round(averageMonthly(transactions, 'income')), [transactions]);
  const suggestedEssentials = useMemo(() => Math.round(averageMonthly(transactions, 'expenses')), [transactions]);

  const [takeHome, setTakeHome] = useSaved<number>('savingsTakeHome', 0);
  const [current, setCurrent] = useSaved<number>('savingsCurrent', 0);
  const [essentials, setEssentials] = useSaved<number>('savingsEssentials', 0);
  const [rate, setRate] = useSaved<number>('savingsRate', 15);

  const income = takeHome || suggestedIncome;
  const monthlyNeeds = essentials || suggestedEssentials;
  const plan = buildSavingsPlan({ monthlyTakeHome: income, currentSavings: current, monthlyEssentials: monthlyNeeds, saveRatePercent: rate });

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={`Monthly take-home (${currencySymbol})`} hint={suggestedIncome ? `Your recent average is ${money(currencySymbol, suggestedIncome)}` : undefined}>
          <NumberInput value={takeHome} onChange={setTakeHome} placeholder={suggestedIncome ? String(suggestedIncome) : '0'} />
        </Field>
        <Field label={`Saved so far (${currencySymbol})`}>
          <NumberInput value={current} onChange={setCurrent} />
        </Field>
        <Field label={`Monthly essentials (${currencySymbol})`} hint={suggestedEssentials ? `Your recent spending is ${money(currencySymbol, suggestedEssentials)}` : 'Rent, food, bills, transport'}>
          <NumberInput value={essentials} onChange={setEssentials} placeholder={suggestedEssentials ? String(suggestedEssentials) : '0'} />
        </Field>
      </div>

      <Field label={`Save ${rate}% of every paycheck automatically`}>
        <input type="range" min={5} max={30} value={rate} onChange={e => setRate(Number(e.target.value))} className="w-full accent-emerald-600" />
        <div className="flex justify-between text-[11px] text-gray-400"><span>5%</span><span>10 to 20% is a common target</span><span>30%</span></div>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="Each month" value={money(currencySymbol, plan.monthlySavings)} tone="good" />
        <Stat label="Each paycheck (twice a month)" value={money(currencySymbol, plan.perPaycheck)} />
      </div>

      <Panel>
        <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-3">Your savings ladder</p>
        {income <= 0 ? (
          <Note>Enter your monthly take-home to see when you reach each step.</Note>
        ) : (
          <ol className="space-y-3">
            {plan.milestones.map((m, i) => (
              <li key={m.label} className="flex items-start gap-3">
                {m.monthsAway === 0 ? <CheckCircle2 className="text-emerald-600 shrink-0" size={20} /> : <Circle className="text-gray-300 shrink-0" size={20} />}
                <div className="flex-1">
                  <p className="text-sm font-bold">Step {i + 1}: {m.label} · {money(currencySymbol, m.target)}</p>
                  <p className="text-xs text-gray-500">{formatMonths(m.monthsAway)}{m.monthsAway ? ' from now' : ''}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <Panel>
        <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Set it and forget it</p>
        <ol className="list-decimal pl-5 space-y-1 text-sm">
          <li>Open a high-yield savings account just for this money.</li>
          <li>Schedule an automatic transfer of {money(currencySymbol, plan.perPaycheck)} for each payday.</li>
          <li>Leave it alone except for real emergencies.</li>
          <li>When you get a raise, move your rate up by a point or two.</li>
        </ol>
      </Panel>

      <Panel>
        <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Choosing a high-yield savings account</p>
        <ul className="space-y-1 text-sm">
          {HYSA_CHECKLIST.map(c => <li key={c} className="flex gap-2"><CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />{c}</li>)}
        </ul>
      </Panel>
      <Note>Mango doesn't move money for you. These are amounts to set up with your own bank.</Note>
    </div>
  );
}
