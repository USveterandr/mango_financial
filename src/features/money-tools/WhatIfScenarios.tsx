import React, { useMemo, useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { aiGenerate, aiOpenRouter } from '../../lib/api';
import { categoryMonthlySpend, moneyPicture, runWhatIf } from '../insights/insightsMath';
import { isIncomeTx } from './moneyMath';
import { Markdown } from './Markdown';
import { MoneyToolProps, useSaved, Panel, Field, NumberInput, Note, Stat, money } from './ui';
import { COACH_SYSTEM } from './AiCoach';

const HORIZONS = [6, 12, 24, 60];

interface Saved {
  extraIncome: number;
  newMonthlyCost: number;
  oneTimeCost: number;
  months: number;
  cuts: Record<string, number>;
  startingBalance?: number;
}

export function WhatIfScenarios({ transactions, currencySymbol }: MoneyToolProps) {
  const picture = useMemo(() => moneyPicture(transactions), [transactions]);
  const catSpend = useMemo(() => categoryMonthlySpend(transactions), [transactions]);
  const topCats = useMemo(
    () => Object.entries(catSpend).sort((a, b) => b[1] - a[1]).slice(0, 6),
    [catSpend],
  );
  const trackedBalance = useMemo(
    () => transactions.reduce((s, t) => s + (isIncomeTx(t) ? 1 : -1) * Math.abs(Number(t.amount) || 0), 0),
    [transactions],
  );

  const [v, setV] = useSaved<Saved>('whatIf', { extraIncome: 0, newMonthlyCost: 0, oneTimeCost: 0, months: 12, cuts: {} });
  const [answer, setAnswer] = useSaved<string>('whatIf.answer', '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const startingBalance = v.startingBalance ?? Math.max(0, Math.round(trackedBalance));
  const fmt = (n: number) => money(currencySymbol, n);

  const result = useMemo(
    () =>
      runWhatIf({
        baseIncome: picture.avgIncome,
        baseSpend: picture.avgSpend,
        categoryCuts: v.cuts,
        categorySpend: catSpend,
        extraIncome: v.extraIncome,
        newMonthlyCost: v.newMonthlyCost,
        oneTimeCost: v.oneTimeCost,
        startingBalance,
        months: v.months,
      }),
    [picture, catSpend, v, startingBalance],
  );

  const set = (patch: Partial<Saved>) => setV(prev => ({ ...prev, ...patch }));

  const ask = async () => {
    setLoading(true);
    setError('');
    const cuts = Object.entries(v.cuts).filter(([, p]) => p > 0).map(([n, p]) => `${n} -${p}%`).join(', ') || 'none';
    const prompt = `I'm comparing a financial what-if scenario.
Usual month: income ${fmt(picture.avgIncome)}, spending ${fmt(picture.avgSpend)}, so ${fmt(result.baseMonthlySavings)} left over.
Scenario: spending cuts ${cuts} (saves ${fmt(result.savedFromCuts)}/month), extra income ${fmt(v.extraIncome)}/month, new monthly cost ${fmt(v.newMonthlyCost)}, one-time cost ${fmt(v.oneTimeCost)}.
Result over ${v.months} months starting from ${fmt(startingBalance)}: ${fmt(result.newEndBalance)} instead of ${fmt(result.baseEndBalance)} (${fmt(result.newMonthlySavings)}/month left over instead of ${fmt(result.baseMonthlySavings)}).
In under 200 words: is this scenario realistic, what is the biggest risk, and 3 specific steps to make it happen. Use only these numbers.`;
    try {
      let text = '';
      try {
        text = await aiGenerate(prompt, COACH_SYSTEM);
      } catch {
        text = await aiOpenRouter(prompt, COACH_SYSTEM);
      }
      setAnswer(text);
    } catch (e) {
      console.error('What-if AI failed', e);
      setError('Mango could not answer just now. Try again in a minute.');
    } finally {
      setLoading(false);
    }
  };

  const maxAbs = Math.max(1, ...result.series.map(p => Math.max(Math.abs(p.base), Math.abs(p.scenario))));
  const step = Math.max(1, Math.ceil(result.series.length / 12));

  return (
    <div className="space-y-5">
      <Note>
        See what happens to your money if something changes. Mango starts from your usual month ({fmt(picture.avgIncome)} in, {fmt(picture.avgSpend)} out, averaged over the last 3 full months).
      </Note>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Money you have today" hint="Starts from the balance Mango tracks. Change it if you have more saved elsewhere.">
          <NumberInput value={startingBalance} onChange={n => set({ startingBalance: n })} />
        </Field>
        <Field label="Extra income each month" hint="A raise, a side hustle, a second job">
          <NumberInput value={v.extraIncome} onChange={n => set({ extraIncome: n })} />
        </Field>
        <Field label="New monthly cost" hint="A car payment, a bigger rent, a new subscription">
          <NumberInput value={v.newMonthlyCost} onChange={n => set({ newMonthlyCost: n })} />
        </Field>
        <Field label="One-time cost" hint="A trip, a laptop, a move">
          <NumberInput value={v.oneTimeCost} onChange={n => set({ oneTimeCost: n })} />
        </Field>
      </div>

      {topCats.length > 0 && (
        <Panel>
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-3">Cut back on a category</p>
          <div className="space-y-3">
            {topCats.map(([name, spend]) => {
              const pct = v.cuts[name] || 0;
              return (
                <label key={name} className="block">
                  <span className="flex justify-between text-sm">
                    <span className="text-gray-700 dark:text-slate-300">{name} <span className="text-gray-400">· {fmt(spend)}/mo</span></span>
                    <span className="tabular-nums font-semibold text-emerald-600">{pct ? `-${pct}% (${fmt(spend * pct / 100)})` : 'no change'}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={pct}
                    onChange={e => set({ cuts: { ...v.cuts, [name]: Number(e.target.value) } })}
                    className="w-full accent-emerald-600"
                    aria-label={`Cut ${name} by percent`}
                  />
                </label>
              );
            })}
          </div>
        </Panel>
      )}

      <div className="flex gap-2 flex-wrap" role="group" aria-label="Time horizon">
        {HORIZONS.map(m => (
          <button
            key={m}
            onClick={() => set({ months: m })}
            className={`min-h-[40px] px-4 rounded-full text-sm font-bold border ${v.months === m ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300'}`}
          >
            {m < 12 ? `${m} months` : `${m / 12} year${m === 12 ? '' : 's'}`}
          </button>
        ))}
      </div>

      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Left over now" value={fmt(result.baseMonthlySavings)} tone={result.baseMonthlySavings >= 0 ? 'good' : 'bad'} />
        <Stat label="Left over with change" value={fmt(result.newMonthlySavings)} tone={result.newMonthlySavings >= 0 ? 'good' : 'bad'} />
        <Stat label={`In ${v.months} months, today's way`} value={fmt(result.baseEndBalance)} />
        <Stat label={`In ${v.months} months, with change`} value={fmt(result.newEndBalance)} tone={result.newEndBalance >= result.baseEndBalance ? 'good' : 'bad'} />
      </div>

      <Panel>
        <div className="flex items-center gap-4 text-[11px] text-gray-500 mb-2">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-gray-300 dark:bg-slate-600" /> Today's way</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-emerald-500" /> With the change</span>
        </div>
        <div className="flex items-end gap-1 h-32" aria-hidden="true">
          {result.series.filter((_, i) => i % step === 0 || i === result.series.length - 1).map(p => (
            <div key={p.month} className="flex-1 flex items-end gap-0.5 h-full">
              <div className={`flex-1 rounded-t ${p.base < 0 ? 'bg-rose-300' : 'bg-gray-300 dark:bg-slate-600'}`} style={{ height: `${(Math.abs(p.base) / maxAbs) * 100}%` }} />
              <div className={`flex-1 rounded-t ${p.scenario < 0 ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ height: `${(Math.abs(p.scenario) / maxAbs) * 100}%` }} />
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-500">
          {result.monthlyDifference === 0
            ? 'Move a slider or enter a change to compare.'
            : `That's ${fmt(Math.abs(result.newEndBalance - result.baseEndBalance))} ${result.newEndBalance >= result.baseEndBalance ? 'more' : 'less'} after ${v.months} months. Red bars mean the balance would go below zero.`}
        </p>
      </Panel>

      <div className="space-y-3">
        <button onClick={ask} disabled={loading} className="min-h-[44px] px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          Ask Mango AI about this scenario
        </button>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        {answer && (
          <Panel>
            <div className="text-sm text-gray-800 dark:text-slate-200"><Markdown text={answer} /></div>
          </Panel>
        )}
      </div>
    </div>
  );
}
