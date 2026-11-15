import React, { useMemo, useState } from 'react';
import { Sparkles, Loader2, Copy, Check } from 'lucide-react';
import { aiGenerate, aiOpenRouter } from '../../lib/shared';
import { averageMonthly } from './moneyMath';
import { MoneyToolProps, useSaved, Panel, Field, TextInput, TextArea, NumberInput, Note } from './ui';
import { Markdown } from './Markdown';

type FieldDef = { key: string; label: string; kind: 'text' | 'long' | 'number'; placeholder?: string; hint?: string };

export interface CoachConfig {
  id: string;
  intro: string;
  fields: FieldDef[];
  buildPrompt: (v: Record<string, string>, ctx: { symbol: string; avgIncome: number; avgSpend: number }) => string;
}

export const COACH_SYSTEM =
  'You are Mango, a practical personal finance coach. Be specific and use the numbers the person gives you. ' +
  'Use short sections with headings and bullet points. Do not invent statistics or cite studies; when you estimate, say it is an estimate. ' +
  'You are not a licensed financial, tax or legal advisor, so suggest checking big decisions with one.';

export const COACHES: Record<string, CoachConfig> = {
  incomeStreams: {
    id: 'incomeStreams',
    intro: 'Map out new income streams that fit your skills and the money you have to start with.',
    fields: [
      { key: 'streams', label: 'Your income streams today', kind: 'long', placeholder: 'Salary, insurance commissions, one rental unit' },
      { key: 'capital', label: 'Money you could invest to start', kind: 'number' },
      { key: 'skills', label: 'Skills and assets you have', kind: 'long', placeholder: 'Sales, real estate license, React development' },
    ],
    buildPrompt: (v, c) =>
      `Map 5 to 7 distinct new income streams for me, chosen to fit my actual skills, licenses and capital (types can include commissions and referrals, a side business, rental property, dividends, royalties and capital gains).
My current income streams: ${v.streams || 'not given'}. Treat these as my real income even though no dollar amount is given. Do not say my income is $0.
Capital available to start: ${c.symbol}${v.capital || '0'}.
My skills, licenses and assets: ${v.skills || 'not given'}.${c.avgIncome > 0 ? `\nMy recent average monthly income tracked in Mango: ${c.symbol}${c.avgIncome.toFixed(0)}.` : ''}
Start directly with the ranked streams. No disclaimer and no restating my inputs.
For each stream use a short block: what it is and why it fits me, startup difficulty (1-5), startup cost within my capital, time to first income, a rough monthly income range marked as an estimate, and how it diversifies me.
Then give a 12-month build sequence, month by month in one line each, and a 5-item checklist for reducing dependence on one income source. Keep the whole answer under 900 words.`,
  },
  negotiation: {
    id: 'negotiation',
    intro: 'Get a salary negotiation script with numbers to ask for and answers to common pushback.',
    fields: [
      { key: 'role', label: 'Role', kind: 'text', placeholder: 'Contract administrator' },
      { key: 'company', label: 'Company', kind: 'text' },
      { key: 'offer', label: 'Offer or current pay', kind: 'number' },
      { key: 'years', label: 'Years of experience', kind: 'number' },
      { key: 'location', label: 'City or remote', kind: 'text' },
    ],
    buildPrompt: (v, c) =>
      `Write a salary negotiation plan for a ${v.role || 'role'} at ${v.company || 'a company'} (${v.location || 'location not given'}).
Offer or current pay: ${c.symbol}${v.offer || 'not given'}. Experience: ${v.years || 'not given'} years.
Include: how to research the market rate (name the kinds of sources to check, but do not make up figures), a target number, a walk-away number and a first counter, each with reasoning;
three scripts (polite, firm, and one for an existing employer asking for a raise); answers to "the budget is set" that move toward a signing bonus, performance bonus, extra PTO or a review date;
and a 1-hour practice routine.`,
  },
  sideHustle: {
    id: 'sideHustle',
    intro: 'Score side hustle ideas against your time, budget and skills, then get a 30-day launch plan.',
    fields: [
      { key: 'ideas', label: 'Ideas you are considering (optional)', kind: 'long', placeholder: 'Leave blank and Mango will suggest some' },
      { key: 'skills', label: 'Your skills', kind: 'long' },
      { key: 'hours', label: 'Hours a week you can give', kind: 'number' },
      { key: 'budget', label: 'Startup budget', kind: 'number' },
    ],
    buildPrompt: (v, c) =>
      `Help me validate side hustle ideas. ${v.ideas ? `Ideas I'm considering: ${v.ideas}.` : 'Suggest 5 ideas that fit me.'}
My skills: ${v.skills || 'not given'}. Hours available each week: ${v.hours || 'not given'}. Startup budget: ${c.symbol}${v.budget || '0'}.
Score 5 ideas in a table on: time to first dollar, startup cost, weekly hours, market demand (with a cheap test I can run this week to check it), and my skill gap. Give an overall score out of 25.
Recommend one, then give a 30-day launch checklist week by week, and say what to do with the first profits (for example, investing a set amount each month).`,
  },
};

export function AiCoach({ config, transactions, currencySymbol }: MoneyToolProps & { config: CoachConfig }) {
  const [values, setValues] = useSaved<Record<string, string>>(`coach.${config.id}`, {});
  const [answer, setAnswer] = useSaved<string>(`coach.${config.id}.answer`, '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const ctx = useMemo(
    () => ({ symbol: currencySymbol, avgIncome: averageMonthly(transactions, 'income'), avgSpend: averageMonthly(transactions, 'expenses') }),
    [transactions, currencySymbol],
  );

  const run = async () => {
    setLoading(true);
    setError('');
    const prompt = config.buildPrompt(values, ctx);
    try {
      let text = '';
      try {
        text = await aiGenerate(prompt, COACH_SYSTEM);
      } catch {
        text = await aiOpenRouter(prompt, COACH_SYSTEM);
      }
      if (!text) throw new Error('empty');
      setAnswer(text);
    } catch {
      setError("Mango's coach couldn't answer right now. Check that the AI keys are set on the server, then try again.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(answer);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="space-y-5">
      <Note>{config.intro}</Note>
      <div className="grid gap-3 sm:grid-cols-2">
        {config.fields.map(f => (
          <div key={f.key} className={f.kind === 'long' ? 'sm:col-span-2' : ''}>
            <Field label={f.kind === 'number' && /capital|budget|offer/.test(f.key) ? `${f.label} (${currencySymbol})` : f.label} hint={f.hint}>
              {f.kind === 'long' ? (
                <TextArea value={values[f.key] || ''} onChange={s => setValues(v => ({ ...v, [f.key]: s }))} placeholder={f.placeholder} />
              ) : f.kind === 'number' ? (
                <NumberInput value={Number(values[f.key] || 0)} onChange={n => setValues(v => ({ ...v, [f.key]: String(n) }))} />
              ) : (
                <TextInput value={values[f.key] || ''} onChange={s => setValues(v => ({ ...v, [f.key]: s }))} placeholder={f.placeholder} />
              )}
            </Field>
          </div>
        ))}
      </div>

      <button
        onClick={run}
        disabled={loading}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold"
      >
        {loading ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
        {loading ? 'Thinking…' : answer ? 'Run again' : 'Build my plan'}
      </button>
      {error && <p className="text-sm text-rose-600">{error}</p>}

      {answer && (
        <Panel>
          <div className="flex justify-between items-center mb-2">
            <p className="text-xs font-bold text-gray-600 dark:text-slate-300">Your plan</p>
            <button onClick={copy} className="flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-gray-700">
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <Markdown text={answer} />
        </Panel>
      )}
      <Note>AI answers are a starting point, not financial advice. Check numbers before you act on them.</Note>
    </div>
  );
}
