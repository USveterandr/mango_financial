import React, { useMemo, useState } from 'react';
import { Check, Loader2, Lock, Pencil, Plus, Sparkles, Target, Trash2, X } from 'lucide-react';
import { aiGenerate, aiOpenRouter } from '../../lib/api';
import { money } from '../money-tools/ui';
import { moneyPicture, parseGoalSuggestions, ruleBasedGoals, type GoalSuggestion } from './insightsMath';
import type { Goal, Transaction } from '../../types';

interface SavingsGoalsCardProps {
  goals: Goal[];
  transactions: Transaction[];
  currencySymbol: string;
  language: 'en' | 'es';
  aiAllowed: boolean;
  onUpgrade: () => void;
  onAiUsed: () => void;
  onAddGoal: (goal: { name: string; targetAmount: number; deadline?: string | null }) => Promise<void>;
  onUpdateGoalAmount: (id: string, currentAmount: number) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
}

const SYSTEM =
  'You are Mango, a practical savings coach. Suggest realistic savings goals from the numbers given. ' +
  'Never suggest saving more each month than the person can afford from the numbers. ' +
  'Answer with only a JSON array, no other text: [{"name": string, "targetAmount": number, "monthlyContribution": number, "months": number, "why": string}]. ' +
  'Give exactly 3 goals. Keep "why" to one sentence that uses their numbers.';

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500';

function addMonths(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function SavingsGoalsCard({
  goals,
  transactions,
  currencySymbol,
  language,
  aiAllowed,
  onUpgrade,
  onAiUsed,
  onAddGoal,
  onUpdateGoalAmount,
  onDeleteGoal,
}: SavingsGoalsCardProps) {
  const picture = useMemo(() => moneyPicture(transactions), [transactions]);
  const [suggestions, setSuggestions] = useState<GoalSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const fmt = (n: number) => money(currencySymbol, n);

  const suggest = async () => {
    if (!aiAllowed) {
      onUpgrade();
      return;
    }
    setLoading(true);
    setNote('');
    const fallback = ruleBasedGoals(picture);
    if (picture.avgIncome <= 0 && picture.avgSpend <= 0) {
      setNote('Add a month of income and spending first, so Mango has numbers to plan from.');
      setLoading(false);
      return;
    }
    const prompt = [
      `My average monthly income over the last 3 full months: ${fmt(picture.avgIncome)}.`,
      `My average monthly spending: ${fmt(picture.avgSpend)}.`,
      `Left over each month on average: ${fmt(picture.avgSurplus)}.`,
      `Goals I already have: ${goals.map(g => `${g.name} (${fmt(g.currentAmount)} of ${fmt(g.targetAmount)})`).join('; ') || 'none'}.`,
      `Amounts are in ${currencySymbol}. Write names and reasons in ${language === 'es' ? 'Spanish' : 'English'}.`,
    ].join('\n');
    try {
      let text = '';
      try {
        text = await aiGenerate(prompt, SYSTEM);
      } catch {
        text = await aiOpenRouter(prompt, SYSTEM);
      }
      const parsed = parseGoalSuggestions(text);
      onAiUsed();
      if (parsed.length) {
        setSuggestions(parsed);
      } else {
        setSuggestions(fallback);
        setNote('These are based on your averages.');
      }
    } catch (e) {
      console.error('AI goal suggestions failed', e);
      setSuggestions(fallback);
      setNote('AI is busy right now, so these are based on your averages.');
    } finally {
      setLoading(false);
    }
  };

  const acceptSuggestion = async (s: GoalSuggestion) => {
    setBusy(true);
    try {
      await onAddGoal({ name: s.name, targetAmount: s.targetAmount, deadline: addMonths(s.months) });
      setSuggestions(prev => prev.filter(x => x !== s));
    } finally {
      setBusy(false);
    }
  };

  const saveNew = async () => {
    const target = Number(newTarget);
    if (!newName.trim() || !(target > 0)) return;
    setBusy(true);
    try {
      await onAddGoal({ name: newName.trim(), targetAmount: target, deadline: newDeadline || null });
      setNewName('');
      setNewTarget('');
      setNewDeadline('');
      setAdding(false);
    } finally {
      setBusy(false);
    }
  };

  const saveAmount = async (id: string) => {
    const n = Number(editAmount);
    if (!Number.isFinite(n) || n < 0) return;
    setBusy(true);
    try {
      await onUpdateGoalAmount(id, n);
      setEditingId(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-3xl border border-emerald-100 dark:border-emerald-900/40 bg-white/70 dark:bg-slate-900/60 backdrop-blur-md shadow-sm p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-3">
        <span className="w-12 h-12 shrink-0 rounded-2xl bg-emerald-600 text-white flex items-center justify-center"><Target size={22} /></span>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-gray-900 dark:text-slate-100">Savings goals</h3>
          <p className="text-xs text-gray-500 dark:text-slate-400 truncate">
            {picture.avgIncome > 0 ? `About ${fmt(Math.max(0, picture.avgSurplus))} left over in a usual month` : 'Set a goal, or let Mango suggest one'}
          </p>
        </div>
        <button
          onClick={() => setAdding(a => !a)}
          aria-label={adding ? 'Cancel new goal' : 'Add a goal'}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-600 dark:text-slate-300"
        >
          {adding ? <X size={20} /> : <Plus size={20} />}
        </button>
      </div>

      {adding && (
        <div className="grid gap-2 sm:grid-cols-[1fr_8rem_10rem_auto] items-end">
          <input className={inputClass} placeholder="Goal name, e.g. New laptop" value={newName} onChange={e => setNewName(e.target.value)} aria-label="Goal name" />
          <input className={inputClass} type="number" inputMode="decimal" min={0} placeholder="Target" value={newTarget} onChange={e => setNewTarget(e.target.value)} aria-label="Target amount" />
          <input className={inputClass} type="date" value={newDeadline} onChange={e => setNewDeadline(e.target.value)} aria-label="Target date (optional)" />
          <button onClick={saveNew} disabled={busy || !newName.trim() || !(Number(newTarget) > 0)} className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-50">
            Save
          </button>
        </div>
      )}

      {goals.length > 0 ? (
        <ul className="space-y-3">
          {goals.map(g => {
            const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
            return (
              <li key={g.id} className="rounded-2xl bg-gray-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center gap-2">
                  <p className="flex-1 min-w-0 font-semibold text-sm text-gray-900 dark:text-slate-100 truncate">{g.name}</p>
                  {editingId === g.id ? (
                    <>
                      <input
                        className={`${inputClass} w-28`}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        value={editAmount}
                        onChange={e => setEditAmount(e.target.value)}
                        aria-label={`Amount saved for ${g.name}`}
                        autoFocus
                      />
                      <button onClick={() => saveAmount(g.id)} disabled={busy} aria-label="Save amount" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20">
                        <Check size={18} />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-xs tabular-nums text-gray-600 dark:text-slate-300">{fmt(g.currentAmount)} / {fmt(g.targetAmount)}</span>
                      <button onClick={() => { setEditingId(g.id); setEditAmount(String(g.currentAmount || '')); }} aria-label={`Update amount saved for ${g.name}`} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700">
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => onDeleteGoal(g.id)} aria-label={`Delete ${g.name}`} className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20">
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                </div>
                <div className="mt-2 h-2 rounded-full bg-gray-200 dark:bg-slate-700 overflow-hidden" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`${g.name} progress`}>
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                </div>
                {g.deadline && <p className="mt-1 text-[11px] text-gray-400">By {new Date(g.deadline + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</p>}
              </li>
            );
          })}
        </ul>
      ) : (
        !adding && <p className="text-sm text-gray-500 dark:text-slate-400">No goals yet.</p>
      )}

      <div className="rounded-2xl border border-violet-100 dark:border-violet-900/40 bg-violet-50/60 dark:bg-violet-900/10 p-4 space-y-3">
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sm text-gray-700 dark:text-slate-300">Let Mango AI suggest goals that fit your income and spending.</p>
          <button onClick={suggest} disabled={loading} className="shrink-0 min-h-[44px] px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50">
            {loading ? <Loader2 size={16} className="animate-spin" /> : aiAllowed ? <Sparkles size={16} /> : <Lock size={16} />}
            {aiAllowed ? 'Suggest' : 'Upgrade'}
          </button>
        </div>
        {note && <p className="text-xs text-gray-500 dark:text-slate-400">{note}</p>}
        {suggestions.length > 0 && (
          <ul className="space-y-2">
            {suggestions.map(s => (
              <li key={s.name} className="rounded-xl bg-white dark:bg-slate-900 p-3 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm text-gray-900 dark:text-slate-100">{s.name} · {fmt(s.targetAmount)}</p>
                  <p className="text-xs text-gray-500 dark:text-slate-400">{fmt(s.monthlyContribution)} a month for {s.months} month{s.months === 1 ? '' : 's'}. {s.why}</p>
                </div>
                <button onClick={() => acceptSuggestion(s)} disabled={busy} className="shrink-0 min-h-[40px] px-3 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-50 dark:hover:bg-emerald-900/20 disabled:opacity-50">
                  Add goal
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
