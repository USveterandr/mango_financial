import React, { useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Briefcase, Building2, Car, Coins, Landmark, Lock, Pencil, PieChart as PieIcon, Plus, RefreshCw, Trash2, TrendingUp, Wallet, X } from 'lucide-react';
import { getUsdRates, type FxRates } from '../../lib/fxRates';
import { money, Panel, Field, NumberInput, Note, Stat } from '../money-tools/ui';
import {
  ASSET_TYPES,
  LIABILITY_TYPES,
  allocation,
  canConvert,
  convert,
  isoScenarios,
  monteCarloRetirement,
  rsuValue,
  summarizeNetWorth,
  typeLabel,
  type ItemType,
  type NetWorthItem,
} from './wealthMath';
import { deleteNetWorthItem, loadNetWorthItems, saveNetWorthItem } from './netWorthStore';

export type WealthTab = 'netWorth' | 'portfolio' | 'retirement' | 'options';

interface WealthHubProps {
  userId: string;
  currency: string;
  currencySymbol: string;
  /** 0 free, 1 Solo/Early Bird, 2 Family, 3 Startup, 4 Enterprise. */
  planRank: number;
  initialTab?: WealthTab;
  onClose: () => void;
  onUpgrade: (feature: string, plan: string) => void;
  onItemsChange?: (items: NetWorthItem[]) => void;
}

const TABS: { id: WealthTab; label: string; minRank: number; plan: string }[] = [
  { id: 'netWorth', label: 'Net worth', minRank: 1, plan: 'solo' },
  { id: 'portfolio', label: 'Portfolio', minRank: 1, plan: 'solo' },
  { id: 'retirement', label: 'Retirement', minRank: 2, plan: 'family' },
  { id: 'options', label: 'Stock options', minRank: 2, plan: 'family' },
];

const ICONS: Record<string, React.ElementType> = {
  cash: Wallet,
  investment: TrendingUp,
  crypto: Coins,
  property: Building2,
  vehicle: Car,
  other: Briefcase,
};

const PIE_COLORS = ['#059669', '#7c3aed', '#f59e0b', '#0ea5e9', '#e11d48', '#64748b'];

const inputClass =
  'w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500';

export function WealthHub({ userId, currency, currencySymbol, planRank, initialTab = 'netWorth', onClose, onUpgrade, onItemsChange }: WealthHubProps) {
  const [tab, setTab] = useState<WealthTab>(initialTab);
  const [items, setItems] = useState<NetWorthItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [fx, setFx] = useState<FxRates | null>(null);
  const main = (currency || 'USD').toUpperCase();
  const fmt = (n: number) => money(currencySymbol, n);

  useEffect(() => {
    let alive = true;
    loadNetWorthItems(userId).then(list => {
      if (!alive) return;
      setItems(list);
      setLoading(false);
    });
    getUsdRates().then(r => alive && setFx(r));
    return () => {
      alive = false;
    };
  }, [userId]);

  useEffect(() => {
    onItemsChange?.(items);
  }, [items, onItemsChange]);

  const current = TABS.find(t => t.id === tab)!;
  const locked = planRank < current.minRank;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Wealth"
        className="bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92dvh] overflow-y-auto"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 px-4 pt-2 pb-3 sm:py-4 space-y-3">
          <div className="sm:hidden w-9 h-1 rounded-full bg-gray-300 dark:bg-slate-700 mx-auto" aria-hidden="true" />
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-lg sm:text-xl font-bold text-gray-900 dark:text-slate-100">Wealth</h2>
            <button onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
              <X size={20} />
            </button>
          </div>
          <div className="flex gap-1 overflow-x-auto -mx-1 px-1" role="tablist">
            {TABS.map(t => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`shrink-0 min-h-[40px] px-4 rounded-full text-sm font-bold flex items-center gap-1.5 ${tab === t.id ? 'bg-emerald-600 text-white' : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300'}`}
              >
                {planRank < t.minRank && <Lock size={12} />}
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {locked ? (
            <div className="p-8 text-center space-y-3">
              <Lock className="mx-auto text-gray-400" />
              <p className="text-sm text-gray-600 dark:text-slate-300">
                {current.label} is part of the {current.plan === 'solo' ? 'Solo' : 'Family'} plan and up.
              </p>
              <button onClick={() => onUpgrade(current.label, current.plan)} className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold">
                See plans
              </button>
            </div>
          ) : loading ? (
            <p className="text-sm text-gray-500">Loading…</p>
          ) : tab === 'netWorth' ? (
            <NetWorthTab userId={userId} items={items} setItems={setItems} main={main} fmt={fmt} fx={fx} onRefreshFx={() => getUsdRates(true).then(setFx)} />
          ) : tab === 'portfolio' ? (
            <PortfolioTab items={items} main={main} fmt={fmt} fx={fx} onAdd={() => setTab('netWorth')} />
          ) : tab === 'retirement' ? (
            <RetirementTab items={items} main={main} fmt={fmt} fx={fx} />
          ) : (
            <OptionsTab fmt={fmt} />
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function NetWorthTab({
  userId,
  items,
  setItems,
  main,
  fmt,
  fx,
  onRefreshFx,
}: {
  userId: string;
  items: NetWorthItem[];
  setItems: React.Dispatch<React.SetStateAction<NetWorthItem[]>>;
  main: string;
  fmt: (n: number) => string;
  fx: FxRates | null;
  onRefreshFx: () => void;
}) {
  const empty = (): NetWorthItem => ({ id: crypto.randomUUID(), kind: 'asset', type: 'cash', name: '', value: 0, currency: main });
  const [draft, setDraft] = useState<NetWorthItem | null>(null);
  const [error, setError] = useState('');
  const summary = useMemo(() => summarizeNetWorth(items, main, fx?.rates ?? null), [items, main, fx]);

  const save = async () => {
    if (!draft || !draft.name.trim()) return;
    const item = { ...draft, name: draft.name.trim(), currency: draft.currency.toUpperCase() || main };
    const next = items.some(i => i.id === item.id) ? items.map(i => (i.id === item.id ? item : i)) : [...items, item];
    setItems(next);
    setDraft(null);
    try {
      await saveNetWorthItem(userId, item, items);
      setError('');
    } catch (e) {
      console.error('Saving net worth item failed', e);
      setError('Saved on this device, but not to your account yet. Check your connection.');
    }
  };

  const remove = async (id: string) => {
    const next = items.filter(i => i.id !== id);
    setItems(next);
    try {
      await deleteNetWorthItem(userId, id, items);
    } catch (e) {
      console.error('Deleting net worth item failed', e);
    }
  };

  const groups: { title: string; kind: 'asset' | 'liability' }[] = [
    { title: 'Assets', kind: 'asset' },
    { title: 'Debts', kind: 'liability' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 grid-cols-3">
        <Stat label="Net worth" value={fmt(summary.netWorth)} tone={summary.netWorth >= 0 ? 'good' : 'bad'} />
        <Stat label="Assets" value={fmt(summary.assets)} />
        <Stat label="Debts" value={fmt(summary.liabilities)} />
      </div>
      <div className="flex items-center gap-2 text-[11px] text-gray-500">
        <span className="flex-1">
          {fx ? `Other currencies converted to ${main} at rates from ${new Date(fx.fetchedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.` : 'Live exchange rates could not load.'}
          {summary.unconverted.length > 0 && ` Items in ${summary.unconverted.join(', ')} are left out of the totals until a rate loads.`}
        </span>
        <button onClick={onRefreshFx} aria-label="Refresh exchange rates" className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-slate-800">
          <RefreshCw size={14} />
        </button>
      </div>

      {error && <p className="text-xs text-amber-600">{error}</p>}

      {groups.map(g => {
        const list = items.filter(i => i.kind === g.kind);
        return (
          <div key={g.kind} className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-700 dark:text-slate-200">{g.title}</h3>
              <button
                onClick={() => setDraft({ ...empty(), kind: g.kind, type: g.kind === 'asset' ? 'cash' : 'credit_card' })}
                className="min-h-[36px] px-3 rounded-lg text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 flex items-center gap-1"
              >
                <Plus size={14} /> Add {g.kind === 'asset' ? 'asset' : 'debt'}
              </button>
            </div>
            {list.length === 0 ? (
              <p className="text-xs text-gray-400">
                {g.kind === 'asset' ? 'Add bank balances, investments, crypto, a home or a car.' : 'Add credit cards, loans or a mortgage.'}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {list.map(i => {
                  const Icon = ICONS[i.type] || (g.kind === 'asset' ? Briefcase : Landmark);
                  const converted = canConvert(i.currency, main, fx?.rates ?? null) ? convert(i.value, i.currency, main, fx?.rates ?? null) : null;
                  return (
                    <li key={i.id} className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-slate-800/60">
                      <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${g.kind === 'asset' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/30'}`}>
                        <Icon size={18} />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-gray-900 dark:text-slate-100 truncate">{i.name}</span>
                        <span className="block text-[11px] text-gray-500">
                          {typeLabel(i.type)}
                          {i.symbol ? ` · ${i.quantity ?? ''} ${i.symbol}` : ''}
                          {i.rate ? ` · ${i.rate}% APR` : ''}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className={`block text-sm font-bold tabular-nums ${g.kind === 'asset' ? 'text-gray-900 dark:text-slate-100' : 'text-rose-600'}`}>{converted === null ? `${i.value.toLocaleString()} ${i.currency}` : fmt(converted)}</span>
                        {i.currency !== main && converted !== null && <span className="block text-[10px] text-gray-400 tabular-nums">{i.value.toLocaleString()} {i.currency}</span>}
                      </span>
                      <button onClick={() => setDraft(i)} aria-label={`Edit ${i.name}`} className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-700">
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => remove(i.id)} aria-label={`Delete ${i.name}`} className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-gray-400 hover:text-rose-600">
                        <Trash2 size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}

      {draft && (
        <Panel className="space-y-3">
          <p className="text-sm font-bold text-gray-800 dark:text-slate-100">{items.some(i => i.id === draft.id) ? 'Edit' : 'Add'} {draft.kind === 'asset' ? 'asset' : 'debt'}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <input className={inputClass} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder={draft.kind === 'asset' ? 'Chase checking, Bitcoin, Home' : 'Visa card, Car loan'} />
            </Field>
            <Field label="Type">
              <select className={inputClass} value={draft.type} onChange={e => setDraft({ ...draft, type: e.target.value as ItemType })}>
                {(draft.kind === 'asset' ? ASSET_TYPES : LIABILITY_TYPES).map(t => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </Field>
            {(draft.type === 'investment' || draft.type === 'crypto') && (
              <>
                <Field label={draft.type === 'crypto' ? 'Coin (e.g. BTC)' : 'Ticker (e.g. VTI)'}>
                  <input className={inputClass} value={draft.symbol || ''} onChange={e => setDraft({ ...draft, symbol: e.target.value.toUpperCase() })} />
                </Field>
                <Field label="How many you own" hint="Mango never needs your wallet or brokerage login.">
                  <input className={inputClass} type="number" inputMode="decimal" min={0} value={draft.quantity ?? ''} onChange={e => setDraft({ ...draft, quantity: e.target.value === '' ? undefined : Number(e.target.value) })} />
                </Field>
              </>
            )}
            <Field label={draft.kind === 'asset' ? 'Current value' : 'Amount owed'} hint={draft.type === 'property' || draft.type === 'vehicle' ? 'Use a recent estimate, such as Zillow or Kelley Blue Book.' : undefined}>
              <NumberInput value={draft.value} onChange={n => setDraft({ ...draft, value: n })} step={0.01} />
            </Field>
            <Field label="Currency">
              <input className={inputClass} value={draft.currency} maxLength={3} onChange={e => setDraft({ ...draft, currency: e.target.value.toUpperCase() })} />
            </Field>
            {draft.kind === 'liability' && (
              <Field label="Interest rate (% a year)">
                <NumberInput value={draft.rate ?? 0} onChange={n => setDraft({ ...draft, rate: n || undefined })} step={0.01} />
              </Field>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={() => setDraft(null)} className="flex-1 min-h-[44px] rounded-xl bg-gray-100 dark:bg-slate-800 text-sm font-semibold">Cancel</button>
            <button onClick={save} disabled={!draft.name.trim()} className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-50">Save</button>
          </div>
        </Panel>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function PortfolioTab({ items, main, fmt, fx, onAdd }: { items: NetWorthItem[]; main: string; fmt: (n: number) => string; fx: FxRates | null; onAdd: () => void }) {
  const alloc = useMemo(() => allocation(items, main, fx?.rates ?? null), [items, main, fx]);
  const holdings = items.filter(i => i.kind === 'asset' && (i.type === 'investment' || i.type === 'crypto'));
  const invested = holdings.filter(h => canConvert(h.currency, main, fx?.rates ?? null)).reduce((s, h) => s + convert(h.value, h.currency, main, fx?.rates ?? null), 0);

  if (!alloc.total) {
    return (
      <div className="p-6 text-center space-y-3">
        <PieIcon className="mx-auto text-gray-400" />
        <p className="text-sm text-gray-600 dark:text-slate-300">Add your accounts and holdings in Net worth to see your portfolio and asset allocation.</p>
        <button onClick={onAdd} className="min-h-[44px] px-5 rounded-xl bg-emerald-600 text-white text-sm font-bold">Add assets</button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 grid-cols-2">
        <Stat label="Total assets" value={fmt(alloc.total)} />
        <Stat label="Invested (stocks, funds, crypto)" value={fmt(invested)} />
      </div>
      <Panel>
        <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Asset allocation</p>
        <div className="grid sm:grid-cols-2 gap-4 items-center">
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={alloc.slices} dataKey="value" nameKey="label" innerRadius={48} outerRadius={80} paddingAngle={2}>
                  {alloc.slices.map((s, i) => (
                    <Cell key={s.type} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="space-y-1.5">
            {alloc.slices.map((s, i) => (
              <li key={s.type} className="flex items-center gap-2 text-sm">
                <span className="w-3 h-3 rounded-sm" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                <span className="flex-1 text-gray-700 dark:text-slate-300">{s.label}</span>
                <span className="tabular-nums text-gray-500">{s.pct.toFixed(0)}%</span>
                <span className="tabular-nums font-semibold w-24 text-right">{fmt(s.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      </Panel>
      {holdings.length > 0 && (
        <Panel>
          <p className="text-xs font-bold text-gray-600 dark:text-slate-300 mb-2">Holdings</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] text-gray-400 text-left">
                <th className="font-bold py-1">Holding</th>
                <th className="font-bold py-1 text-right">Quantity</th>
                <th className="font-bold py-1 text-right">Value</th>
                <th className="font-bold py-1 text-right">Share</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map(h => {
                const v = convert(h.value, h.currency, main, fx?.rates ?? null);
                return (
                  <tr key={h.id} className="border-t border-gray-100 dark:border-slate-700">
                    <td className="py-2">{h.symbol || h.name}<span className="block text-[11px] text-gray-400">{h.name}</span></td>
                    <td className="py-2 text-right tabular-nums">{h.quantity ?? '—'}</td>
                    <td className="py-2 text-right tabular-nums">{fmt(v)}</td>
                    <td className="py-2 text-right tabular-nums">{invested ? ((v / invested) * 100).toFixed(0) : 0}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Note>Update values when you check your accounts. Automatic syncing with banks and exchanges is not connected yet.</Note>
        </Panel>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function RetirementTab({ items, main, fmt, fx }: { items: NetWorthItem[]; main: string; fmt: (n: number) => string; fx: FxRates | null }) {
  const invested = useMemo(
    () => items.filter(i => i.kind === 'asset' && (i.type === 'investment' || i.type === 'crypto' || i.type === 'cash') && canConvert(i.currency, main, fx?.rates ?? null)).reduce((s, i) => s + convert(i.value, i.currency, main, fx?.rates ?? null), 0),
    [items, main, fx],
  );
  const [v, setV] = useState({
    currentAge: 30,
    retireAge: 65,
    endAge: 95,
    savings: Math.round(invested),
    monthlyContribution: 500,
    yearlySpendInRetirement: 40000,
    meanReturn: 7,
    volatility: 15,
    inflation: 3,
  });
  const result = useMemo(() => monteCarloRetirement({ ...v, runs: 1000 }), [v]);
  const set = (k: keyof typeof v) => (n: number) => setV(prev => ({ ...prev, [k]: n }));
  const pct = Math.round(result.successRate * 100);

  return (
    <div className="space-y-5">
      <Note>Runs 1,000 possible market paths to see how often your money lasts. All amounts are in today's money. This is an estimate, not advice.</Note>
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
        <Field label="Your age"><NumberInput value={v.currentAge} onChange={set('currentAge')} /></Field>
        <Field label="Retire at"><NumberInput value={v.retireAge} onChange={set('retireAge')} /></Field>
        <Field label="Plan until age"><NumberInput value={v.endAge} onChange={set('endAge')} /></Field>
        <Field label="Saved today"><NumberInput value={v.savings} onChange={set('savings')} /></Field>
        <Field label="Added each month"><NumberInput value={v.monthlyContribution} onChange={set('monthlyContribution')} /></Field>
        <Field label="Yearly spending in retirement"><NumberInput value={v.yearlySpendInRetirement} onChange={set('yearlySpendInRetirement')} /></Field>
        <Field label="Average return %"><NumberInput value={v.meanReturn} onChange={set('meanReturn')} step={0.5} /></Field>
        <Field label="Ups and downs (volatility) %"><NumberInput value={v.volatility} onChange={set('volatility')} step={0.5} /></Field>
        <Field label="Inflation %"><NumberInput value={v.inflation} onChange={set('inflation')} step={0.5} /></Field>
      </div>
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        <Stat label="Chance money lasts" value={`${pct}%`} tone={pct >= 80 ? 'good' : pct < 50 ? 'bad' : undefined} />
        <Stat label="At retirement (typical)" value={fmt(result.medianAtRetirement)} />
        <Stat label="Bad markets (10%)" value={fmt(result.p10AtRetirement)} />
        <Stat label="Good markets (90%)" value={fmt(result.p90AtRetirement)} />
      </div>
      <Panel>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={result.bands}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="age" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={n => `${Math.round(n / 1000)}k`} width={44} />
              <Tooltip formatter={(n: number) => fmt(n)} labelFormatter={a => `Age ${a}`} />
              <Area type="monotone" dataKey="p90" name="Good markets" stroke="#10b981" fill="#10b981" fillOpacity={0.12} />
              <Area type="monotone" dataKey="p50" name="Typical" stroke="#059669" fill="#059669" fillOpacity={0.25} />
              <Area type="monotone" dataKey="p10" name="Bad markets" stroke="#e11d48" fill="#e11d48" fillOpacity={0.1} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------

function OptionsTab({ fmt }: { fmt: (n: number) => string }) {
  const [rsu, setRsu] = useState({ shares: 100, sharePrice: 50, taxRate: 32 });
  const [iso, setIso] = useState({ shares: 1000, strikePrice: 5, currentPrice: 20, salePrice: 30, ordinaryRate: 32, longTermRate: 15, amtRate: 26 });
  const r = rsuValue(rsu);
  const s = isoScenarios(iso);
  const setR = (k: keyof typeof rsu) => (n: number) => setRsu(p => ({ ...p, [k]: n }));
  const setI = (k: keyof typeof iso) => (n: number) => setIso(p => ({ ...p, [k]: n }));

  return (
    <div className="space-y-6">
      <Note>Rough estimates to compare choices. Stock option taxes depend on your full situation, so check big decisions with a tax professional.</Note>
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-gray-800 dark:text-slate-100">RSUs at vesting</h3>
        <div className="grid gap-3 grid-cols-3">
          <Field label="Shares vesting"><NumberInput value={rsu.shares} onChange={setR('shares')} /></Field>
          <Field label="Share price"><NumberInput value={rsu.sharePrice} onChange={setR('sharePrice')} step={0.01} /></Field>
          <Field label="Tax rate %"><NumberInput value={rsu.taxRate} onChange={setR('taxRate')} /></Field>
        </div>
        <div className="grid gap-3 grid-cols-3">
          <Stat label="Value at vest" value={fmt(r.gross)} />
          <Stat label="Tax (income)" value={fmt(r.tax)} tone="bad" />
          <Stat label="You keep" value={fmt(r.net)} tone="good" />
        </div>
      </section>
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-gray-800 dark:text-slate-100">ISOs: exercise and sell</h3>
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
          <Field label="Options"><NumberInput value={iso.shares} onChange={setI('shares')} /></Field>
          <Field label="Strike price"><NumberInput value={iso.strikePrice} onChange={setI('strikePrice')} step={0.01} /></Field>
          <Field label="Price when you exercise"><NumberInput value={iso.currentPrice} onChange={setI('currentPrice')} step={0.01} /></Field>
          <Field label="Price when you sell"><NumberInput value={iso.salePrice} onChange={setI('salePrice')} step={0.01} /></Field>
          <Field label="Income tax %"><NumberInput value={iso.ordinaryRate} onChange={setI('ordinaryRate')} /></Field>
          <Field label="Long-term gains %"><NumberInput value={iso.longTermRate} onChange={setI('longTermRate')} /></Field>
          <Field label="AMT rate %"><NumberInput value={iso.amtRate} onChange={setI('amtRate')} /></Field>
        </div>
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
          <Stat label="Cash to exercise" value={fmt(s.cost)} />
          <Stat label="AMT income (bargain)" value={fmt(s.bargain)} />
          <Stat label="Possible AMT" value={fmt(s.possibleAmt)} tone="bad" />
          <Stat label="Sale proceeds" value={fmt(s.proceeds)} />
          <Stat label="Keep: hold 1 yr+ (qualifying)" value={fmt(s.qualifying.net)} tone="good" />
          <Stat label="Keep: sell same year" value={fmt(s.disqualifying.net)} />
        </div>
        <Note>A qualifying sale means holding the shares over 1 year after exercise and 2 years after the grant. AMT paid can often be credited back in later years.</Note>
      </section>
    </div>
  );
}
