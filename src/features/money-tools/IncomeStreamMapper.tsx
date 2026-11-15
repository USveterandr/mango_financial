import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, Copy, Loader2, RotateCcw, Sparkles, Target, Clock, Wallet, TrendingUp, Trophy, ShieldCheck, ListChecks,
} from 'lucide-react';
import { aiGenerate, aiOpenRouter } from '../../lib/shared';
import { averageMonthly } from './moneyMath';
import { MoneyToolProps, useSaved, money, NumberInput, TextArea, Note } from './ui';
import { Markdown } from './Markdown';
import { COACH_SYSTEM } from './AiCoach';

// ---------- plan shape (what the AI is asked to return) ----------

interface Stream {
  name: string;
  type: string;
  why: string;
  difficulty: number;
  cost: number;
  firstIncome: string;
  low: number;
  high: number;
  diversifies: string;
}

interface Phase {
  period: string;
  focus: string;
  actions: string[];
}

interface Plan {
  summary: string;
  streams: Stream[];
  roadmap: Phase[];
  checklist: string[];
  caution: string;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

function findJson(text: string): unknown {
  const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  const tries = [clean];
  const first = clean.indexOf('{');
  const last = clean.lastIndexOf('}');
  if (first !== -1 && last > first) tries.push(clean.slice(first, last + 1));
  for (const t of tries) {
    try {
      return JSON.parse(t);
    } catch {
      /* try the next shape */
    }
  }
  return null;
}

export function parsePlan(text: string): Plan | null {
  const data = findJson(text);
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;

  const streams: Stream[] = (Array.isArray(d.streams) ? d.streams : [])
    .map((raw): Stream | null => {
      if (!raw || typeof raw !== 'object') return null;
      const s = raw as Record<string, unknown>;
      const name = str(s.name);
      if (!name) return null;
      const low = num(s.monthlyLow);
      const high = Math.max(low, num(s.monthlyHigh));
      return {
        name,
        type: str(s.type),
        why: str(s.whyItFits),
        difficulty: Math.min(5, Math.max(1, Math.round(num(s.difficulty)) || 3)),
        cost: Math.max(0, num(s.startupCost)),
        firstIncome: str(s.timeToFirstIncome),
        low,
        high,
        diversifies: str(s.diversifies),
      };
    })
    .filter((s): s is Stream => s !== null);

  if (streams.length === 0) return null;

  const roadmap: Phase[] = (Array.isArray(d.roadmap) ? d.roadmap : [])
    .map((raw): Phase | null => {
      if (!raw || typeof raw !== 'object') return null;
      const p = raw as Record<string, unknown>;
      const period = str(p.period);
      if (!period) return null;
      return { period, focus: str(p.focus), actions: strList(p.actions) };
    })
    .filter((p): p is Phase => p !== null);

  return {
    summary: str(d.summary),
    streams,
    roadmap,
    checklist: strList(d.checklist),
    caution: str(d.caution),
  };
}

function planToText(plan: Plan, symbol: string): string {
  const lines: string[] = ['MY INCOME STREAM PLAN', '', plan.summary, ''];
  plan.streams.forEach((s, i) => {
    lines.push(
      `${i + 1}. ${s.name} (${s.type})`,
      `   Why it fits: ${s.why}`,
      `   Difficulty ${s.difficulty}/5 | Start-up ${money(symbol, s.cost)} | First income: ${s.firstIncome}`,
      `   Estimated ${money(symbol, s.low)}-${money(symbol, s.high)} per month`,
      `   Diversifies: ${s.diversifies}`,
      '',
    );
  });
  if (plan.roadmap.length) {
    lines.push('ROADMAP');
    plan.roadmap.forEach(p => {
      lines.push(`${p.period}: ${p.focus}`);
      p.actions.forEach(a => lines.push(`  - ${a}`));
    });
    lines.push('');
  }
  if (plan.checklist.length) {
    lines.push('CHECKLIST');
    plan.checklist.forEach(c => lines.push(`  [ ] ${c}`));
  }
  return lines.join('\n');
}

// ---------- step data ----------

const CURRENT_OPTIONS = ['Job / salary', 'Commissions', 'Freelance', 'Own business', 'Rental income', 'Dividends', 'No income yet'];
const SKILL_OPTIONS = ['Sales', 'Licensed professional', 'Real estate', 'Tech / coding', 'Writing / creative', 'Management', 'Teaching / coaching', 'Trades / hands-on'];
const CAPITAL_PRESETS = [0, 500, 1000, 5000, 10000];

interface Inputs {
  current: string[];
  currentNotes: string;
  capital: number;
  skills: string[];
  skillNotes: string;
}

const EMPTY_INPUTS: Inputs = { current: [], currentNotes: '', capital: 1000, skills: [], skillNotes: '' };

function buildPrompt(inp: Inputs, symbol: string, avgIncome: number): string {
  const current = [...inp.current, inp.currentNotes.trim()].filter(Boolean).join('; ') || 'none yet';
  const skills = [...inp.skills, inp.skillNotes.trim()].filter(Boolean).join('; ') || 'not given';
  return `Build my income diversification plan. Reply with ONLY valid JSON (no markdown, no code fences) in exactly this shape:
{
  "summary": "2 sentences on my situation and the single best first move",
  "streams": [
    {
      "name": "short stream name",
      "type": "one of: Commissions, Side business, Rental, Dividends, Royalties, Capital gains, Freelance, Digital product, Other",
      "whyItFits": "1-2 sentences tied to my actual skills, licenses and capital",
      "difficulty": 1-5 (number),
      "startupCost": number in ${symbol} (no symbols or commas),
      "timeToFirstIncome": "e.g. 2-4 weeks",
      "monthlyLow": number in ${symbol} per month once running, an estimate,
      "monthlyHigh": number in ${symbol} per month once running, an estimate,
      "diversifies": "one sentence on how it reduces dependence on my current income"
    }
  ],
  "roadmap": [ { "period": "Months 1-2", "focus": "short title", "actions": ["action", "action"] } ],
  "checklist": ["5 short items for reducing dependence on one income source"],
  "caution": "one sentence reminding me these are estimates"
}
Rules: give 5 to 6 streams ranked best first move first. Give 4 to 5 roadmap phases covering 12 months, 2 to 3 short actions each. Keep every string under 220 characters.
Do not invent statistics or cite studies. Dollar ranges are estimates.
My current income: ${current}. Treat this as real income even though no amount is given. Do not say my income is zero.
Capital I can invest to start: ${symbol}${inp.capital}.
My skills, licenses and assets: ${skills}.${avgIncome > 0 ? `\nMy recent average monthly income tracked in Mango: ${symbol}${avgIncome.toFixed(0)}.` : ''}`;
}

// ---------- small UI pieces ----------

interface ChipProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  key?: React.Key;
}

function Chip({ label, selected, onClick }: ChipProps): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`px-3.5 py-2 rounded-full text-sm font-semibold border transition-colors cursor-pointer ${
        selected
          ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
          : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 hover:border-emerald-400'
      }`}
    >
      {selected && <Check size={14} className="inline -mt-0.5 mr-1" />}
      {label}
    </button>
  );
}

function Stepper({ step }: { step: 1 | 2 | 3 }): React.ReactElement {
  const items = ['Today', 'Your edge', 'Your plan'];
  return (
    <ol className="flex items-center justify-between gap-2" aria-label="Progress">
      {items.map((label, i) => {
        const n = i + 1;
        const done = step > n;
        const active = step === n;
        return (
          <li key={label} className="flex-1 flex items-center gap-2" aria-current={active ? 'step' : undefined}>
            <span
              className={`w-7 h-7 shrink-0 rounded-full grid place-items-center text-xs font-bold ${
                done || active ? 'bg-emerald-600 text-white' : 'bg-gray-200 dark:bg-slate-700 text-gray-500 dark:text-slate-400'
              }`}
            >
              {done ? <Check size={14} /> : n}
            </span>
            <span className={`text-xs font-bold ${active ? 'text-gray-900 dark:text-white' : 'text-gray-400'}`}>{label}</span>
            {n < 3 && <span className={`flex-1 h-0.5 rounded ${done ? 'bg-emerald-600' : 'bg-gray-200 dark:bg-slate-700'}`} />}
          </li>
        );
      })}
    </ol>
  );
}

function DifficultyDots({ level }: { level: number }): React.ReactElement {
  return (
    <span className="inline-flex gap-1 align-middle" role="img" aria-label={`Difficulty ${level} out of 5`}>
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} className={`w-2 h-2 rounded-full ${i <= level ? 'bg-emerald-600' : 'bg-gray-200 dark:bg-slate-700'}`} />
      ))}
    </span>
  );
}

function Fact({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }): React.ReactElement {
  return (
    <div className="rounded-xl bg-gray-50 dark:bg-slate-800/60 p-2.5">
      <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-gray-400">
        <Icon size={11} /> {label}
      </p>
      <p className="text-sm font-bold text-gray-900 dark:text-slate-100 mt-0.5">{value || '—'}</p>
    </div>
  );
}

// ---------- the tool ----------

export function IncomeStreamMapper({ transactions, currencySymbol }: MoneyToolProps): React.ReactElement {
  const [inputs, setInputs] = useSaved<Inputs>('mapper.inputs', EMPTY_INPUTS);
  const [plan, setPlan] = useSaved<Plan | null>('mapper.plan', null);
  const [rawFallback, setRawFallback] = useState('');
  const [step, setStep] = useState<1 | 2 | 3>(() => (plan ? 3 : 1));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const avgIncome = useMemo(() => averageMonthly(transactions, 'income'), [transactions]);

  const toggle = (key: 'current' | 'skills', value: string): void => {
    setInputs(prev => {
      const list = prev[key];
      let next = list.includes(value) ? list.filter(v => v !== value) : [...list, value];
      if (key === 'current') {
        // "No income yet" cannot sit beside real income sources.
        next = value === 'No income yet' ? (next.includes(value) ? [value] : []) : next.filter(v => v !== 'No income yet');
      }
      return { ...prev, [key]: next };
    });
  };

  const hasSkills = inputs.skills.length > 0 || inputs.skillNotes.trim().length > 0;

  const build = async (): Promise<void> => {
    setStep(3);
    setLoading(true);
    setError('');
    setRawFallback('');
    setDone({});
    const prompt = buildPrompt(inputs, currencySymbol, avgIncome);
    try {
      let text = '';
      try {
        text = await aiGenerate(prompt, COACH_SYSTEM);
      } catch {
        text = await aiOpenRouter(prompt, COACH_SYSTEM);
      }
      if (!text) throw new Error('empty');
      const parsed = parsePlan(text);
      if (parsed) {
        setPlan(parsed);
      } else {
        setPlan(null);
        setRawFallback(text);
      }
    } catch {
      setError("Mango's coach couldn't answer right now. Check that the AI keys are set on the server, then try again.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async (): Promise<void> => {
    if (!plan) return;
    try {
      await navigator.clipboard.writeText(planToText(plan, currencySymbol));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  const startOver = (): void => {
    setPlan(null);
    setRawFallback('');
    setError('');
    setStep(1);
  };

  // ----- step 1 -----
  if (step === 1) {
    return (
      <div className="space-y-6">
        <Stepper step={1} />
        <div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">Where does your money come from today?</h3>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">Pick everything that applies. This shows Mango where you are starting from.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {CURRENT_OPTIONS.map(o => (
            <Chip key={o} label={o} selected={inputs.current.includes(o)} onClick={() => toggle('current', o)} />
          ))}
        </div>
        <div className="space-y-1">
          <label className="text-xs font-bold text-gray-600 dark:text-slate-300" htmlFor="mapper-notes">Anything to add? (optional)</label>
          <TextArea
            value={inputs.currentNotes}
            onChange={s => setInputs(p => ({ ...p, currentNotes: s }))}
            placeholder="For example: life and health insurance commissions"
            rows={2}
          />
        </div>
        <button
          type="button"
          onClick={() => setStep(2)}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
        >
          Next <ArrowRight size={18} />
        </button>
      </div>
    );
  }

  // ----- step 2 -----
  if (step === 2) {
    return (
      <div className="space-y-6">
        <Stepper step={2} />
        <div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">What do you have to build with?</h3>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">Money you could start with, and what you are good at.</p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300">Money you could invest to start</p>
          <div className="flex flex-wrap gap-2">
            {CAPITAL_PRESETS.map(v => (
              <Chip
                key={v}
                label={v === 0 ? 'Nothing yet' : money(currencySymbol, v) + (v === 10000 ? '+' : '')}
                selected={inputs.capital === v}
                onClick={() => setInputs(p => ({ ...p, capital: v }))}
              />
            ))}
          </div>
          <div className="max-w-45">
            <NumberInput value={inputs.capital} onChange={n => setInputs(p => ({ ...p, capital: n }))} placeholder="Or type an amount" />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300">Your skills and strengths</p>
          <div className="flex flex-wrap gap-2">
            {SKILL_OPTIONS.map(o => (
              <Chip key={o} label={o} selected={inputs.skills.includes(o)} onClick={() => toggle('skills', o)} />
            ))}
          </div>
          <TextArea
            value={inputs.skillNotes}
            onChange={s => setInputs(p => ({ ...p, skillNotes: s }))}
            placeholder="Add details: licenses, states, degrees, tools you use"
            rows={2}
          />
          {!hasSkills && <p className="text-[11px] text-amber-600">Pick at least one skill, or describe yours.</p>}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="px-4 py-3 rounded-2xl border border-gray-200 dark:border-slate-700 font-bold text-gray-700 dark:text-slate-200 flex items-center gap-2"
          >
            <ArrowLeft size={18} /> Back
          </button>
          <button
            type="button"
            onClick={build}
            disabled={!hasSkills}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold"
          >
            <Sparkles size={18} /> Build my plan
          </button>
        </div>
      </div>
    );
  }

  // ----- step 3: loading -----
  if (loading) {
    return (
      <div className="space-y-6">
        <Stepper step={3} />
        <div className="py-12 flex flex-col items-center text-center gap-3" role="status" aria-live="polite">
          <Loader2 className="animate-spin text-emerald-600" size={36} />
          <p className="font-bold text-gray-900 dark:text-white">Mapping your income streams…</p>
          <p className="text-sm text-gray-500 dark:text-slate-400 max-w-xs">Matching your skills and {money(currencySymbol, inputs.capital)} starting budget to realistic options. This takes about 20 seconds.</p>
        </div>
      </div>
    );
  }

  // ----- step 3: error / fallback -----
  if (error || (!plan && !rawFallback)) {
    return (
      <div className="space-y-6">
        <Stepper step={3} />
        <div className="p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/50 text-sm text-rose-700 dark:text-rose-300">
          {error || 'No plan yet. Go back and build one.'}
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={() => setStep(2)} className="px-4 py-3 rounded-2xl border border-gray-200 dark:border-slate-700 font-bold flex items-center gap-2 text-gray-700 dark:text-slate-200">
            <ArrowLeft size={18} /> Edit answers
          </button>
          <button type="button" onClick={build} className="flex-1 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">Try again</button>
        </div>
      </div>
    );
  }

  if (!plan) {
    // The AI answered in prose instead of the expected format: still show it, cleanly.
    return (
      <div className="space-y-5">
        <Stepper step={3} />
        <div className="p-4 rounded-2xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800/60">
          <Markdown text={rawFallback} />
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={() => setStep(2)} className="px-4 py-3 rounded-2xl border border-gray-200 dark:border-slate-700 font-bold flex items-center gap-2 text-gray-700 dark:text-slate-200">
            <ArrowLeft size={18} /> Edit answers
          </button>
          <button type="button" onClick={build} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
            <RotateCcw size={16} /> Rebuild plan
          </button>
        </div>
      </div>
    );
  }

  // ----- step 3: the plan -----
  const top = plan.streams[0] ?? { name: 'First Stream' };
  const totalLow = plan.streams.reduce((a, s) => a + s.low, 0);
  const totalHigh = plan.streams.reduce((a, s) => a + s.high, 0);

  return (
    <div className="space-y-6">
      <Stepper step={3} />

      <section className="rounded-3xl p-5 sm:p-6 text-white bg-linear-to-br from-emerald-800 to-emerald-950 shadow-lg">
        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-200">Your income plan</p>
        <h3 className="text-xl sm:text-2xl font-bold mt-1">{plan.streams.length} streams mapped for you</h3>
        {plan.summary && <p className="text-sm text-emerald-50/90 mt-2 leading-relaxed">{plan.summary}</p>}
        <div className="grid grid-cols-3 gap-2 mt-4">
          <div className="rounded-xl bg-white/10 p-3">
            <p className="text-[10px] uppercase tracking-widest text-emerald-200">First move</p>
            <p className="text-sm font-bold mt-0.5 leading-tight">{top.name}</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3">
            <p className="text-[10px] uppercase tracking-widest text-emerald-200">Start with</p>
            <p className="text-sm font-bold mt-0.5">{money(currencySymbol, inputs.capital)}</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3">
            <p className="text-[10px] uppercase tracking-widest text-emerald-200">Est. upside</p>
            <p className="text-sm font-bold mt-0.5 leading-tight">{money(currencySymbol, totalLow)}–{money(currencySymbol, totalHigh)}/mo</p>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2"><TrendingUp size={16} className="text-emerald-600" /> Ranked streams</h4>
        {plan.streams.map((s, i) => {
          const fits = s.cost <= inputs.capital;
          return (
            <article
              key={`${s.name}-${i}`}
              className={`rounded-2xl border p-4 bg-white dark:bg-slate-900 ${i === 0 ? 'border-emerald-400 ring-1 ring-emerald-400/40' : 'border-gray-100 dark:border-slate-700'}`}
            >
              <div className="flex items-start gap-3">
                <span className={`w-8 h-8 shrink-0 rounded-full grid place-items-center text-sm font-bold ${i === 0 ? 'bg-emerald-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'}`}>
                  {i === 0 ? <Trophy size={15} /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h5 className="font-bold text-gray-900 dark:text-white">{s.name}</h5>
                    {s.type && <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400">{s.type}</span>}
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${fits ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'}`}>
                      {fits ? 'Fits your budget' : 'Needs more capital'}
                    </span>
                  </div>
                  {s.why && <p className="text-sm text-gray-600 dark:text-slate-300 mt-1.5 leading-relaxed">{s.why}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
                <Fact icon={Wallet} label="Start-up" value={money(currencySymbol, s.cost)} />
                <Fact icon={Clock} label="First income" value={s.firstIncome} />
                <Fact icon={TrendingUp} label="Est. monthly" value={`${money(currencySymbol, s.low)}–${money(currencySymbol, s.high)}`} />
                <div className="rounded-xl bg-gray-50 dark:bg-slate-800/60 p-2.5">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-gray-400"><Target size={11} /> Difficulty</p>
                  <p className="mt-1.5"><DifficultyDots level={s.difficulty} /></p>
                </div>
              </div>
              {s.diversifies && (
                <p className="text-xs text-gray-500 dark:text-slate-400 mt-3 flex gap-1.5">
                  <ShieldCheck size={14} className="shrink-0 text-emerald-600 mt-px" /> {s.diversifies}
                </p>
              )}
            </article>
          );
        })}
      </section>

      {plan.roadmap.length > 0 && (
        <section className="space-y-3">
          <h4 className="text-sm font-bold text-gray-900 dark:text-white">12-month roadmap</h4>
          <ol className="relative border-l-2 border-emerald-200 dark:border-emerald-900 ml-3 space-y-5">
            {plan.roadmap.map((p, i) => (
              <li key={`${p.period}-${i}`} className="pl-5 relative">
                <span className="absolute -left-2.25 top-1 w-4 h-4 rounded-full bg-emerald-600 ring-4 ring-white dark:ring-slate-900" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">{p.period}</p>
                {p.focus && <p className="font-bold text-gray-900 dark:text-white">{p.focus}</p>}
                <ul className="mt-1 space-y-1">
                  {p.actions.map((a, ai) => (
                    <li key={ai} className="text-sm text-gray-600 dark:text-slate-300 flex gap-2"><span className="text-emerald-600">•</span>{a}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      )}

      {plan.checklist.length > 0 && (
        <section className="rounded-2xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800/60 p-4 space-y-2">
          <h4 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2"><ListChecks size={16} className="text-emerald-600" /> Reduce your reliance on one income</h4>
          {plan.checklist.map((c, i) => (
            <label key={i} className="flex items-start gap-3 text-sm text-gray-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(done[i])}
                onChange={() => setDone(d => ({ ...d, [i]: !d[i] }))}
                className="mt-0.5 w-4 h-4 accent-emerald-600"
              />
              <span className={done[i] ? 'line-through text-gray-400' : ''}>{c}</span>
            </label>
          ))}
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={copy} className="flex-1 min-w-35 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-gray-200 dark:border-slate-700 font-bold text-gray-700 dark:text-slate-200">
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy plan'}
        </button>
        <button type="button" onClick={() => setStep(2)} className="flex-1 min-w-35 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-gray-200 dark:border-slate-700 font-bold text-gray-700 dark:text-slate-200">
          <ArrowLeft size={16} /> Edit answers
        </button>
        <button type="button" onClick={build} className="flex-1 min-w-35 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
          <RotateCcw size={16} /> Rebuild
        </button>
      </div>
      <button type="button" onClick={startOver} className="w-full text-xs font-bold text-gray-400 hover:text-gray-600">Start over</button>

      <Note>{plan.caution || 'Dollar ranges are estimates, not promises.'} AI answers are a starting point, not financial advice. Check licensing, tax and legal rules before you act.</Note>
    </div>
  );
}

export default IncomeStreamMapper;
