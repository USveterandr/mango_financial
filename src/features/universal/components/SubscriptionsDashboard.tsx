import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CreditCard, AlertTriangle, Calendar, TrendingUp, Sparkles, Trash2, ExternalLink, CheckCircle2, ScanSearch, ChevronDown, ChevronUp, BadgeCheck } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getCancelGuide, monthlyCost, type DetectedSubscription, type TrackedSubscription } from '../../../lib/subscriptions';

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
  onDismissCandidate: (candidate: DetectedSubscription) => void;
  onToggleUnused: (id: string) => void;
  onMarkCancelled: (id: string) => void;
  onRemove: (id: string) => void;
  formatCurrency: (amount: number) => string;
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
  onDismissCandidate,
  onToggleUnused,
  onMarkCancelled,
  onRemove,
  formatCurrency,
  theme,
  t,
}: SubscriptionsDashboardProps) {
  const [openGuideId, setOpenGuideId] = useState<string | null>(null);

  const activeSubs = subscriptions.filter(s => s.is_active);
  const cancelledSubs = subscriptions.filter(s => !s.is_active);

  const monthlyTotal = activeSubs.reduce((acc, sub) => acc + monthlyCost(sub.amount, sub.billing_cycle), 0);

  const potentialSavings = activeSubs
    .filter(s => s.is_unused)
    .reduce((acc, sub) => acc + monthlyCost(sub.amount, sub.billing_cycle), 0);

  const cancelledSavings = cancelledSubs
    .reduce((acc, sub) => acc + monthlyCost(sub.amount, sub.billing_cycle), 0);

  return (
    <div className="space-y-6">
      {/* Honest note: Mango tracks, the merchant cancels. */}
      <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-slate-800 rounded-2xl px-4 py-3">
        {t.subscriptions.cancelHonestNote}
      </p>

      {/* 💳 Subscription Intelligence Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">{t.subscriptions.monthlyTotal}</p>
            <h2 className="text-3xl font-black text-gray-900 dark:text-white">
              {formatCurrency(monthlyTotal)}
            </h2>
          </div>
          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-lg", theme.primary, theme.shadow)}>
            <TrendingUp size={24} />
          </div>
        </div>

        {potentialSavings > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-rose-50 dark:bg-rose-950/20 p-6 rounded-3xl border border-rose-100 dark:border-rose-900/50 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500 flex items-center justify-center text-white shadow-lg shadow-rose-500/20">
              <AlertTriangle size={24} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-rose-600 dark:text-rose-400 font-bold text-sm">{t.subscriptions.potentialSavings}</p>
              <p className="text-rose-800 dark:text-rose-300 text-xs font-medium leading-tight">
                {t.subscriptions.potentialSavingsHint} {formatCurrency(potentialSavings)}/mo.
              </p>
            </div>
          </motion.div>
        )}

        {cancelledSavings > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-emerald-50 dark:bg-emerald-950/20 p-6 rounded-3xl border border-emerald-100 dark:border-emerald-900/50 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
              <CheckCircle2 size={24} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-emerald-700 dark:text-emerald-300 font-bold text-sm">{t.subscriptions.savedPerMonth}: {formatCurrency(cancelledSavings)}</p>
              <p className="text-emerald-800 dark:text-emerald-300 text-xs font-medium leading-tight">
                {t.subscriptions.savedFromCancelled(formatCurrency(cancelledSavings))}
              </p>
            </div>
          </motion.div>
        )}
      </div>

      {/* 🔍 Scan for recurring charges */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-gray-900 dark:text-white">{t.subscriptions.detectedTitle}</h3>
          <p className="text-xs text-gray-500 dark:text-slate-400">{t.subscriptions.detectedHint}</p>
        </div>
        <button
          type="button"
          onClick={onScan}
          disabled={isDetecting}
          className={cn("flex items-center justify-center gap-2 px-4 py-2.5 text-white font-bold rounded-xl shadow-lg text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50", theme.primary, theme.shadow)}
        >
          <ScanSearch size={16} />
          {isDetecting ? t.subscriptions.scanning : t.subscriptions.scan}
        </button>
      </div>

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
                      {formatCurrency(candidate.amount)} · {t.subscriptions[candidate.frequency]} · {t.subscriptions.timesCharged(candidate.occurrences)} · {t.subscriptions.lastCharge}: {new Date(candidate.lastChargeDate).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onConfirmCandidate(candidate)}
                    className={cn("px-4 py-2 text-white font-bold rounded-xl text-xs uppercase tracking-widest transition-all active:scale-95", theme.primary)}
                  >
                    {t.subscriptions.add}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissCandidate(candidate)}
                    className="px-4 py-2 font-bold rounded-xl text-xs uppercase tracking-widest text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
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

      {/* 📋 Tracked subscriptions list */}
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
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-gray-900 dark:text-white">{sub.name}</h4>
                          {sub.is_unused && (
                            <span className="text-[9px] font-black uppercase text-rose-600 bg-rose-100 px-1.5 py-0.5 rounded tracking-tighter">
                              {t.subscriptions.unused}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-gray-400 font-medium">
                          <span className="flex items-center gap-1">
                            <Calendar size={12} />
                            {t.subscriptions.nextCharge}: {new Date(sub.next_billing_date).toLocaleDateString()}
                          </span>
                          <span className="capitalize px-1.5 py-0.5 bg-gray-100 dark:bg-slate-800 rounded">
                            {t.subscriptions[sub.billing_cycle]}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-6">
                      <div className="text-right">
                        <p className="text-lg font-black text-gray-900 dark:text-white">
                          {formatCurrency(sub.amount)}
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
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      {t.subscriptions.howToCancel}
                      {guideOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleUnused(sub.id)}
                      className="px-3 py-1.5 text-xs font-bold rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      {sub.is_unused ? t.subscriptions.markUsed : t.subscriptions.markUnused}
                    </button>
                  </div>

                  {guideOpen && (
                    <div className="mt-3 ml-0 sm:ml-16 p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 space-y-3">
                      <p className="text-sm text-blue-900 dark:text-blue-100 leading-relaxed">{guide.instructions}</p>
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
              {t.subscriptions.savedPerMonth}: {formatCurrency(cancelledSavings)}
            </span>
          </div>
          <div className="divide-y divide-gray-50 dark:divide-slate-800">
            {cancelledSubs.map((sub) => (
              <div key={sub.id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <CreditCard size={18} className="text-gray-300 shrink-0" />
                  <p className="font-bold text-gray-500 dark:text-slate-400 line-through truncate">{sub.name}</p>
                  {sub.cancelled_at && (
                    <span className="text-[11px] text-gray-400 shrink-0">
                      {new Date(sub.cancelled_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <p className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                    +{formatCurrency(monthlyCost(sub.amount, sub.billing_cycle))}/mo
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
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
