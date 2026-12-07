import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CreditCard, AlertTriangle, Calendar, TrendingUp, Sparkles, Trash2,
  ExternalLink, CheckCircle2, ScanSearch, ChevronDown, ChevronUp, BadgeCheck,
  Plus, Mail, Copy, Check
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import {
  buildCancelEmail,
  getCancelGuide,
  monthlyCost,
  type BillingCycle,
  type DetectedSubscription,
  type TrackedSubscription,
} from '../../../lib/subscriptions';
import { localTodayISO, formatTxDate } from '../../../lib/date';
import { getCurrencySymbol } from '../../../config/currency';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type { TrackedSubscription, DetectedSubscription };

interface SubscriptionsDashboardProps {
  subscriptions: TrackedSubscription[];
  detected: DetectedSubscription[];
  isDetecting: boolean;
  onScan: () => void;
  onConfirmCandidate: (candidate: DetectedSubscription) => void;
  onAddManualSubscription: (sub: Omit<TrackedSubscription, 'id' | 'is_active'>) => void;
  onDismissCandidate: (candidate: DetectedSubscription) => void;
  onToggleUnused: (id: string) => void;
  onMarkCancelled: (id: string) => void;
  onRemove: (id: string) => void;
  formatCurrency: (amount: number, currencyCode?: string) => string;
  primaryCurrency?: string;
  theme: {
    primary: string;
    text: string;
    bg: string;
    border: string;
    shadow: string;
  };
  t: any;
}

function confidenceLabel(t: any, confidence: DetectedSubscription['confidence']): string {
  if (confidence === 'high') return t.subscriptions.confidenceHigh;
  if (confidence === 'medium') return t.subscriptions.confidenceMedium;
  return t.subscriptions.confidenceLow;
}

export function SubscriptionsDashboard({
  subscriptions,
  detected,
  isDetecting,
  onScan,
  onConfirmCandidate,
  onAddManualSubscription,
  onDismissCandidate,
  onToggleUnused,
  onMarkCancelled,
  onRemove,
  formatCurrency,
  primaryCurrency = 'USD',
  theme,
  t,
}: SubscriptionsDashboardProps) {
  const [openGuideId, setOpenGuideId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualAmount, setManualAmount] = useState('');
  const [manualCurrency, setManualCurrency] = useState<string>(primaryCurrency.toUpperCase());
  const [manualCycle, setManualCycle] = useState<BillingCycle>('monthly');
  const [manualNextDate, setManualNextDate] = useState(() => localTodayISO());

  const activeCurr = primaryCurrency.toUpperCase();
  const activeSubs = subscriptions.filter(s => s.is_active);
  const cancelledSubs = subscriptions.filter(s => !s.is_active);

  const sumByCurrency = (list: TrackedSubscription[]) => {
    const totals: Record<string, number> = {};
    for (const sub of list) {
      const code = (sub.currency || activeCurr).toUpperCase();
      totals[code] = (totals[code] || 0) + monthlyCost(sub.amount, sub.billing_cycle);
    }
    return totals;
  };

  const monthlyByCurr = sumByCurrency(activeSubs);
  const potentialByCurr = sumByCurrency(activeSubs.filter(s => s.is_unused));
  const cancelledByCurr = sumByCurrency(cancelledSubs);

  const monthlyTotal = monthlyByCurr[activeCurr] || 0;
  const otherMonthlyTotals = Object.entries(monthlyByCurr).filter(([c, v]) => c !== activeCurr && v > 0);
  const potentialEntries = Object.entries(potentialByCurr).filter(([, v]) => v > 0);
  const cancelledEntries = Object.entries(cancelledByCurr).filter(([, v]) => v > 0);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(manualAmount);
    if (!manualName.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || !manualNextDate) return;
    onAddManualSubscription({
      name: manualName.trim(),
      amount: parsedAmount,
      currency: manualCurrency.toUpperCase(),
      billing_cycle: manualCycle,
      next_billing_date: manualNextDate,
      category: 'Subscriptions',
    });
    setManualName('');
    setManualAmount('');
    setManualCurrency(activeCurr);
    setManualCycle('monthly');
    setManualNextDate(localTodayISO());
    setShowAddForm(false);
  };

  const handleCopyCancelEmail = async (sub: TrackedSubscription) => {
    const { subject, body } = buildCancelEmail(sub);
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopiedId(sub.id);
      setTimeout(() => setCopiedId(prev => (prev === sub.id ? null : prev)), 2500);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      {/* Honest note: Mango tracks, the merchant cancels. */}
      <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-slate-800 rounded-2xl px-4 py-3">
        {t.subscriptions.cancelHonestNote}
      </p>

      {/* Subscription Intelligence Summary (strictly separated by currency) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
              {t.subscriptions.monthlyTotal} ({activeCurr})
            </p>
            <h2 className="text-3xl font-black text-gray-900 dark:text-white tabular-nums">
              {formatCurrency(monthlyTotal, activeCurr)}
            </h2>
            {otherMonthlyTotals.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {otherMonthlyTotals.map(([code, val]) => (
                  <span key={code} className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                    {code}: {formatCurrency(val, code)}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg", theme.primary, theme.shadow)}>
            <TrendingUp size={24} />
          </div>
        </div>

        {potentialEntries.length > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-rose-50 dark:bg-rose-950/20 p-6 rounded-3xl border border-rose-100 dark:border-rose-900/50 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500 flex items-center justify-center text-white shadow-lg shadow-rose-500/20 shrink-0">
              <AlertTriangle size={24} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-rose-600 dark:text-rose-400 font-bold text-sm">{t.subscriptions.potentialSavings}</p>
              <p className="text-rose-800 dark:text-rose-300 text-xs font-medium leading-tight">
                {t.subscriptions.potentialSavingsHint}{' '}
                {potentialEntries.map(([code, val]) => `${formatCurrency(val, code)}/mo`).join(' · ')}
              </p>
            </div>
          </motion.div>
        )}

        {cancelledEntries.length > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-emerald-50 dark:bg-emerald-950/20 p-6 rounded-3xl border border-emerald-100 dark:border-emerald-900/50 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 shrink-0">
              <CheckCircle2 size={24} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-emerald-700 dark:text-emerald-300 font-bold text-sm">
                {t.subscriptions.savedPerMonth}: {cancelledEntries.map(([code, val]) => formatCurrency(val, code)).join(' · ')}
              </p>
              <p className="text-emerald-800 dark:text-emerald-300 text-xs font-medium leading-tight">
                {t.subscriptions.savedFromCancelled(cancelledEntries.map(([code, val]) => formatCurrency(val, code)).join(' · '))}
              </p>
            </div>
          </motion.div>
        )}
      </div>

      {/* Scan + Add Manual Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-gray-900 dark:text-white">{t.subscriptions.detectedTitle}</h3>
          <p className="text-xs text-gray-500 dark:text-slate-400">{t.subscriptions.detectedHint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm(v => !v)}
            className="min-h-[44px] flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 font-bold text-xs uppercase tracking-widest hover:bg-gray-50 dark:hover:bg-slate-700 transition-all"
          >
            <Plus size={16} />
            {t.subscriptions.addManual || 'Add Subscription'}
          </button>
          <button
            type="button"
            onClick={onScan}
            disabled={isDetecting}
            className={cn("min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 text-white font-bold rounded-xl shadow-lg text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50", theme.primary, theme.shadow)}
          >
            <ScanSearch size={16} />
            {isDetecting ? t.subscriptions.scanning : t.subscriptions.scan}
          </button>
        </div>
      </div>

      {/* Manual Add Subscription Form */}
      {showAddForm && (
        <form onSubmit={handleManualSubmit} className="bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                {t.subscriptions.serviceName || 'Service / Business Name'}
              </label>
              <input
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="e.g. Netflix, Claro, Gym"
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 dark:text-slate-100 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                {t.amount}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs font-bold">
                  {getCurrencySymbol(manualCurrency)}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  required
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 dark:text-slate-100 text-sm tabular-nums outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                Currency
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {Array.from(new Set(['USD', 'DOP', activeCurr])).slice(0, 3).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setManualCurrency(code)}
                    className={cn(
                      "min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border transition-all",
                      manualCurrency === code
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-white dark:bg-slate-900 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700"
                    )}
                  >
                    {code} ({getCurrencySymbol(code)})
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                Cycle
              </label>
              <select
                value={manualCycle}
                onChange={(e) => setManualCycle(e.target.value as BillingCycle)}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 dark:text-slate-100 text-sm outline-none"
              >
                <option value="weekly">{t.subscriptions.weekly}</option>
                <option value="monthly">{t.subscriptions.monthly}</option>
                <option value="yearly">{t.subscriptions.yearly}</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                {t.subscriptions.nextCharge}
              </label>
              <input
                type="date"
                required
                value={manualNextDate}
                onChange={(e) => setManualNextDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 dark:text-slate-100 text-sm outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-gray-500 hover:bg-gray-200 dark:hover:bg-slate-700"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className={cn("min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold text-white shadow-sm", theme.primary)}
            >
              {t.subscriptions.saveSub || 'Save Subscription'}
            </button>
          </div>
        </form>
      )}

      {/* Detected candidates */}
      {detected.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="divide-y divide-gray-50 dark:divide-slate-800">
            {detected.map((candidate) => (
              <div key={candidate.key} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-900/20 dark:text-violet-400 flex items-center justify-center shrink-0">
                    <Sparkles size={20} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-gray-900 dark:text-white truncate">{candidate.name}</h4>
                      {candidate.currency && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {candidate.currency}
                        </span>
                      )}
                      <span className={cn(
                        "text-[9px] font-black uppercase px-1.5 py-0.5 rounded tracking-tighter",
                        candidate.confidence === 'high' ? "text-emerald-700 bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-900/40"
                          : candidate.confidence === 'medium' ? "text-amber-700 bg-amber-100 dark:text-amber-300 dark:bg-amber-900/40"
                          : "text-gray-600 bg-gray-100 dark:text-gray-300 dark:bg-slate-800"
                      )}>
                        {confidenceLabel(t, candidate.confidence)}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400 font-medium">
                      {formatCurrency(candidate.amount, candidate.currency)} · {t.subscriptions[candidate.frequency]} · {t.subscriptions.timesCharged(candidate.occurrences)} · {t.subscriptions.lastCharge}: {formatTxDate(candidate.lastChargeDate)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onConfirmCandidate(candidate)}
                    className={cn("min-h-[44px] px-4 py-2 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all active:scale-95", theme.primary)}
                  >
                    {t.subscriptions.add}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissCandidate(candidate)}
                    className="min-h-[44px] px-4 py-2 font-bold rounded-xl text-xs uppercase tracking-widest text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    {t.subscriptions.dismiss}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {detected.length === 0 && activeSubs.length === 0 && cancelledSubs.length === 0 && (
        <div className="py-10 text-center border-2 border-dashed border-gray-100 dark:border-slate-800 rounded-3xl">
          <p className="text-gray-400 text-sm px-6">{t.subscriptions.noTracked}</p>
        </div>
      )}

      {/* Tracked subscriptions list */}
      {activeSubs.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50 dark:border-slate-800 flex items-center justify-between bg-gray-50/50 dark:bg-slate-800/50">
            <h3 className="font-bold text-gray-900 dark:text-white">{t.subscriptions.title}</h3>
            <span className="text-[10px] font-black uppercase text-gray-400 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-gray-100 dark:border-slate-800">
              {t.subscriptions.activeCount(activeSubs.length)}
            </span>
          </div>

          <div className="divide-y divide-gray-50 dark:divide-slate-800">
            {activeSubs.map((sub) => {
              const guide = getCancelGuide(sub.name);
              const guideOpen = openGuideId === sub.id;
              const subCurr = (sub.currency || activeCurr).toUpperCase();
              const emailDraft = buildCancelEmail({ ...sub, currency: subCurr });
              const mailtoHref = `mailto:?subject=${encodeURIComponent(emailDraft.subject)}&body=${encodeURIComponent(emailDraft.body)}`;

              return (
                <div key={sub.id} className="p-6 group hover:bg-gray-50/50 dark:hover:bg-slate-800/30 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-12 h-12 rounded-2xl flex items-center justify-center relative transition-transform group-hover:scale-110",
                        sub.is_unused ? "bg-rose-100 text-rose-600" : "bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400"
                      )}>
                        <CreditCard size={22} />
                        {sub.is_unused && (
                          <span className="absolute -top-1 -right-1 w-3 h-3 bg-rose-500 rounded-full border-2 border-white dark:border-slate-900" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-gray-900 dark:text-white">{sub.name}</h4>
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {subCurr}
                          </span>
                          {sub.is_unused && (
                            <span className="text-[9px] font-black uppercase text-rose-600 bg-rose-100 px-1.5 py-0.5 rounded tracking-tighter">
                              {t.subscriptions.unused}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-gray-400 font-medium">
                          <span className="flex items-center gap-1">
                            <Calendar size={12} />
                            {t.subscriptions.nextCharge}: {formatTxDate(sub.next_billing_date)}
                          </span>
                          <span className="capitalize px-1.5 py-0.5 bg-gray-100 dark:bg-slate-800 rounded">
                            {t.subscriptions[sub.billing_cycle]}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6">
                      <div className="text-right">
                        <p className="text-lg font-black text-gray-900 dark:text-white tabular-nums">
                          {formatCurrency(sub.amount, subCurr)}
                        </p>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                          {t.subscriptions[sub.billing_cycle]}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(sub.id)}
                        aria-label={t.subscriptions.remove}
                        className="p-2 text-gray-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-all sm:opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 pl-0 sm:pl-16">
                    <button
                      type="button"
                      onClick={() => setOpenGuideId(guideOpen ? null : sub.id)}
                      className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      {t.subscriptions.howToCancel}
                      {guideOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleUnused(sub.id)}
                      className="min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      {sub.is_unused ? t.subscriptions.markUsed : t.subscriptions.markUnused}
                    </button>
                  </div>

                  {guideOpen && (
                    <div className="mt-3 ml-0 sm:ml-16 p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 space-y-3">
                      <p className="text-sm text-blue-900 dark:text-blue-100 leading-relaxed">{guide.instructions}</p>
                      <div className="flex flex-wrap items-center gap-3">
                        {guide.url && (
                          <a
                            href={guide.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            {t.subscriptions.openCancelPage}
                            <ExternalLink size={14} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyCancelEmail(sub)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-700"
                        >
                          {copiedId === sub.id ? <Check size={14} /> : <Copy size={14} />}
                          {copiedId === sub.id ? (t.subscriptions.cancelEmailCopied || 'Copied!') : (t.subscriptions.copyCancelEmail || 'Copy Cancel Email')}
                        </button>
                        <a
                          href={mailtoHref}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-700"
                        >
                          <Mail size={14} />
                          {t.subscriptions.emailSupport || 'Email Support'}
                        </a>
                      </div>
                      <div>
                        <button
                          type="button"
                          onClick={() => onMarkCancelled(sub.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white font-bold rounded-xl text-xs uppercase tracking-widest hover:bg-emerald-700 transition-colors"
                        >
                          <BadgeCheck size={15} />
                          {t.subscriptions.markCancelled}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cancelled subscriptions + savings */}
      {cancelledSubs.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50 dark:border-slate-800 flex items-center justify-between bg-emerald-50/50 dark:bg-emerald-950/20">
            <h3 className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 size={16} />
              {t.subscriptions.cancelledTitle}
            </h3>
            <span className="text-xs font-black text-emerald-700 dark:text-emerald-300">
              {t.subscriptions.savedPerMonth}: {cancelledEntries.map(([code, val]) => formatCurrency(val, code)).join(' · ')}
            </span>
          </div>
          <div className="divide-y divide-gray-50 dark:divide-slate-800">
            {cancelledSubs.map((sub) => {
              const subCurr = (sub.currency || activeCurr).toUpperCase();
              return (
                <div key={sub.id} className="px-6 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <CreditCard size={18} className="text-gray-300 shrink-0" />
                    <p className="font-bold text-gray-500 dark:text-slate-400 line-through truncate">{sub.name}</p>
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                      {subCurr}
                    </span>
                    {sub.cancelled_at && (
                      <span className="text-[11px] text-gray-400 shrink-0">
                        {formatTxDate(sub.cancelled_at)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      +{formatCurrency(monthlyCost(sub.amount, sub.billing_cycle), subCurr)}/mo
                    </p>
                    <button
                      type="button"
                      onClick={() => onRemove(sub.id)}
                      aria-label={t.subscriptions.remove}
                      className="p-2 text-gray-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
