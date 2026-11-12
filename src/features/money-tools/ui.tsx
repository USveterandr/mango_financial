import React from 'react';
import type { Transaction, Category, Goal } from '../../types';

export interface MoneyToolProps {
  transactions: Transaction[];
  categories: Category[];
  goals: Goal[];
  currencySymbol: string;
  theme: { primary: string; hover: string; text: string; bg: string; hex: string };
}

const STORAGE_PREFIX = 'mango.moneyTools.';

/** Small per-device memory for tool inputs. Never throws: private mode or blocked storage just means nothing is remembered. */
export function loadSaved<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export function useSaved<T>(key: string, fallback: T): [T, (v: T | ((prev: T) => T)) => void] {
  const [value, setValue] = React.useState<T>(() => loadSaved(key, fallback));
  const update = React.useCallback(
    (v: T | ((prev: T) => T)) => {
      setValue(prev => {
        const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
        save(key, next);
        return next;
      });
    },
    [key],
  );
  return [value, update];
}

export const money = (symbol: string, n: number, digits = 0) =>
  `${n < 0 ? '-' : ''}${symbol}${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

export const formatMonths = (m: number | null) => {
  if (m === null) return 'Not reachable at this rate';
  if (m === 0) return 'Done already';
  const years = Math.floor(m / 12);
  const months = m % 12;
  if (!years) return `${months} month${months === 1 ? '' : 's'}`;
  return `${years} yr${years === 1 ? '' : 's'}${months ? ` ${months} mo` : ''}`;
};

export function Panel({ children, className = '' }: { children?: React.ReactNode; className?: string; key?: string | number }) {
  return (
    <div className={`p-4 rounded-2xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800/60 ${className}`}>
      {children}
    </div>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  const color = tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-rose-600' : 'text-gray-900 dark:text-slate-100';
  return (
    <Panel>
      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">{label}</p>
      <p className={`text-lg sm:text-xl font-bold ${color}`}>{value}</p>
    </Panel>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-bold text-gray-600 dark:text-slate-300">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-gray-400">{hint}</span>}
    </label>
  );
}

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500';

export function NumberInput({ value, onChange, min = 0, step = 1, placeholder }: { value: number; onChange: (n: number) => void; min?: number; step?: number; placeholder?: string }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      className={inputClass}
      value={Number.isFinite(value) && value !== 0 ? value : ''}
      placeholder={placeholder ?? '0'}
      min={min}
      step={step}
      onChange={e => onChange(e.target.value === '' ? 0 : Math.max(min, Number(e.target.value)))}
    />
  );
}

export function TextInput({ value, onChange, placeholder }: { value: string; onChange: (s: string) => void; placeholder?: string }) {
  return <input type="text" className={inputClass} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />;
}

export function TextArea({ value, onChange, placeholder, rows = 3 }: { value: string; onChange: (s: string) => void; placeholder?: string; rows?: number }) {
  return <textarea className={inputClass} rows={rows} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />;
}

export function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">{children}</p>;
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="p-6 text-center rounded-2xl border border-dashed border-gray-200 dark:border-slate-700 text-sm text-gray-500 dark:text-slate-400">
      {children}
    </div>
  );
}
