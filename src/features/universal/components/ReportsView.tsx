import React, { useMemo } from 'react';
import { BarChart3, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { parseLocalDate } from '../../../lib/date';

interface ReportsViewProps {
  transactions: any[];
  currencySymbol: string;
  t: any;
}

function isIncome(tx: any): boolean {
  return tx.category === 'Income' || tx.category === 'Ingresos';
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

function TrendBadge({ change, t }: { change: number | null; t: any }) {
  if (change === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-400">
        <Minus size={13} /> —
      </span>
    );
  }
  if (Math.abs(change) < 5) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 dark:text-slate-400">
        <Minus size={13} /> {t.reports.flat}
      </span>
    );
  }
  const up = change > 0;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-bold ${up ? 'text-rose-600' : 'text-emerald-600'}`}>
      {up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
      {up ? t.reports.up : t.reports.down} {Math.abs(Math.round(change))}%
    </span>
  );
}

export function ReportsView({ transactions, currencySymbol, t }: ReportsViewProps) {
  const now = new Date();
  const thisYear = now.getFullYear();
  const lastYear = thisYear - 1;

  const yoy = useMemo(() => {
    const byCategory: Record<string, { current: number; previous: number }> = {};
    const monthly: { month: number; current: number; previous: number }[] = [];
    for (let m = 0; m < 12; m++) {
      const current = transactions
        .filter((tx: any) => {
          const d = parseLocalDate(tx.date);
          return d.getFullYear() === thisYear && d.getMonth() === m && !isIncome(tx);
        })
        .reduce((s: number, tx: any) => s + Math.abs(tx.amount), 0);
      const previous = transactions
        .filter((tx: any) => {
          const d = parseLocalDate(tx.date);
          return d.getFullYear() === lastYear && d.getMonth() === m && !isIncome(tx);
        })
        .reduce((s: number, tx: any) => s + Math.abs(tx.amount), 0);
      monthly.push({ month: m, current, previous });
    }

    // Yearly totals by category (expenses only).
    for (const tx of transactions) {
      const d = parseLocalDate(tx.date);
      if (isIncome(tx)) continue;
      const year = d.getFullYear();
      if (year !== thisYear && year !== lastYear) continue;
      const row = byCategory[tx.category] || { current: 0, previous: 0 };
      if (year === thisYear) row.current += Math.abs(tx.amount);
      else row.previous += Math.abs(tx.amount);
      byCategory[tx.category] = row;
    }
    const categories = Object.entries(byCategory)
      .map(([category, totals]) => ({ category, ...totals }))
      .sort((a, b) => b.current + b.previous - (a.current + a.previous));

    const totalCurrent = categories.reduce((s, c) => s + c.current, 0);
    const totalPrevious = categories.reduce((s, c) => s + c.previous, 0);
    const hasLastYear = transactions.some((tx: any) => parseLocalDate(tx.date).getFullYear() === lastYear);

    return { monthly, categories, totalCurrent, totalPrevious, hasLastYear };
  }, [transactions, thisYear, lastYear]);

  const trends = useMemo(() => {
    // Recent 3 months vs the 3 months before that, per category.
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const recentStart = new Date(currentYear, currentMonth - 2, 1);
    const priorStart = new Date(currentYear, currentMonth - 5, 1);
    const priorEnd = new Date(currentYear, currentMonth - 2, 1);

    const sums: Record<string, { recent: number; prior: number }> = {};
    for (const tx of transactions) {
      if (isIncome(tx)) continue;
      const d = parseLocalDate(tx.date);
      const amount = Math.abs(tx.amount);
      const row = sums[tx.category] || { recent: 0, prior: 0 };
      if (d >= recentStart) row.recent += amount;
      else if (d >= priorStart && d < priorEnd) row.prior += amount;
      sums[tx.category] = row;
    }
    return Object.entries(sums)
      .map(([category, totals]) => ({
        category,
        recentAvg: totals.recent / 3,
        priorAvg: totals.prior / 3,
        change: pctChange(totals.recent, totals.prior),
      }))
      .filter((row) => row.recentAvg > 0 || row.priorAvg > 0)
      .sort((a, b) => b.recentAvg - a.recentAvg)
      .slice(0, 8);
  }, [transactions, now.getFullYear(), now.getMonth()]);

  const maxMonthly = Math.max(1, ...yoy.monthly.flatMap((m) => [m.current, m.previous]));
  const hasAnyData = transactions.length > 0;

  if (!hasAnyData) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm p-6">
        <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <BarChart3 size={18} /> {t.reports.title}
        </h3>
        <p className="text-sm text-gray-400 mt-3">{t.reports.noData}</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm p-6 space-y-8">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
          <BarChart3 size={20} /> {t.reports.title}
        </h3>
        <span className="text-xs font-bold text-gray-400">
          {t.reports.thisYear} {thisYear} · {t.reports.lastYear} {lastYear}
        </span>
      </div>

      {/* Year over year — by month */}
      <section className="space-y-3">
        <h4 className="font-bold text-gray-900 dark:text-white">{t.reports.yearOverYear} — {t.reports.byMonth}</h4>
        {!yoy.hasLastYear ? (
          <p className="text-sm text-gray-400">{t.reports.noLastYear}</p>
        ) : (
          <>
            <div className="space-y-2">
              {yoy.monthly.map(({ month, current, previous }) => (
                <div key={month} className="grid grid-cols-[2.5rem_1fr] items-center gap-2">
                  <span className="text-xs font-bold text-gray-400">{MONTH_NAMES[month]}</span>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="h-3 rounded-full bg-emerald-500" style={{ width: `${Math.max((current / maxMonthly) * 100, current > 0 ? 2 : 0)}%` }} />
                      <span className="text-[11px] font-bold text-gray-600 dark:text-slate-300 shrink-0">{currencySymbol}{Math.round(current).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-3 rounded-full bg-gray-300 dark:bg-slate-700" style={{ width: `${Math.max((previous / maxMonthly) * 100, previous > 0 ? 2 : 0)}%` }} />
                      <span className="text-[11px] text-gray-400 shrink-0">{currencySymbol}{Math.round(previous).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-4 text-[11px] font-bold text-gray-400">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" /> {thisYear}</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-gray-300 dark:bg-slate-700 inline-block" /> {lastYear}</span>
            </div>
          </>
        )}
      </section>

      {/* Year over year — by category */}
      <section className="space-y-3">
        <h4 className="font-bold text-gray-900 dark:text-white">{t.reports.yearOverYear} — {t.reports.byCategory}</h4>
        {yoy.categories.length === 0 ? (
          <p className="text-sm text-gray-400">{t.reports.noData}</p>
        ) : (
          <div className="divide-y divide-gray-50 dark:divide-slate-800">
            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 pb-2 text-[10px] font-black uppercase tracking-widest text-gray-400">
              <span>{t.category}</span>
              <span>{thisYear}</span>
              <span>{lastYear}</span>
              <span>{t.reports.change}</span>
            </div>
            {yoy.categories.map((row) => (
              <div key={row.category} className="grid grid-cols-[1fr_auto_auto_auto] gap-3 py-2 items-center">
                <span className="text-sm font-bold text-gray-900 dark:text-white truncate">{row.category}</span>
                <span className="text-sm font-bold text-gray-700 dark:text-slate-200">{currencySymbol}{Math.round(row.current).toLocaleString()}</span>
                <span className="text-sm text-gray-400">{currencySymbol}{Math.round(row.previous).toLocaleString()}</span>
                <TrendBadge change={pctChange(row.current, row.previous)} t={t} />
              </div>
            ))}
            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 pt-2 items-center">
              <span className="text-sm font-black text-gray-900 dark:text-white">{t.total}</span>
              <span className="text-sm font-black text-gray-900 dark:text-white">{currencySymbol}{Math.round(yoy.totalCurrent).toLocaleString()}</span>
              <span className="text-sm font-black text-gray-400">{currencySymbol}{Math.round(yoy.totalPrevious).toLocaleString()}</span>
              <TrendBadge change={pctChange(yoy.totalCurrent, yoy.totalPrevious)} t={t} />
            </div>
          </div>
        )}
      </section>

      {/* Category trends */}
      <section className="space-y-3">
        <h4 className="font-bold text-gray-900 dark:text-white">{t.reports.categoryTrends}</h4>
        <p className="text-xs text-gray-400">{t.reports.trendsHint}</p>
        {trends.length === 0 ? (
          <p className="text-sm text-gray-400">{t.reports.noData}</p>
        ) : (
          <div className="divide-y divide-gray-50 dark:divide-slate-800">
            {trends.map((row) => (
              <div key={row.category} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{row.category}</p>
                  <p className="text-[11px] text-gray-400">
                    {t.reports.recentAvg}: {currencySymbol}{Math.round(row.recentAvg).toLocaleString()} · {t.reports.priorAvg}: {currencySymbol}{Math.round(row.priorAvg).toLocaleString()}
                  </p>
                </div>
                <TrendBadge change={row.change} t={t} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
