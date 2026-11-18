import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  BadgeCheck,
  CalendarCheck,
  Check,
  Flame,
  Landmark,
  Lock,
  PiggyBank,
  ShieldCheck,
  Snowflake,
  TrendingUp,
  Trophy,
  Wallet,
} from 'lucide-react';
import {
  applyPayCycleFreeze,
  computeChallenges,
  computeStreaks,
  currentQuarterKey,
  ensureQuarterBaseline,
  evaluateBadges,
  loadGamificationState,
  type BadgeId,
  type ChallengeId,
} from '../../../lib/gamification';
import type { Category, Transaction } from '../../../lib/shared';

interface GamificationPanelProps {
  transactions: Transaction[];
  categories: Category[];
  taxVaultData: { incomeAccumulated: number; taxSetAside: number; spendableBalance: number };
  freedomNumber: number;
  monthlyBurnRate: number;
  totalBalance: number;
  totalIncome: number;
  totalExpenses: number;
  currencySymbol?: string;
  userId?: string | null;
  t?: any;
}

const BADGE_ICONS: Record<BadgeId, React.ReactNode> = {
  'first-budget': <Wallet size={20} />,
  'first-income': <TrendingUp size={20} />,
  'vault-starter': <Landmark size={20} />,
  'tax-reserve-3': <ShieldCheck size={20} />,
  'steady-logger': <CalendarCheck size={20} />,
  'first-500': <PiggyBank size={20} />,
  'debt-free': <BadgeCheck size={20} />,
  'freedom-6': <Award size={20} />,
  'freedom-12': <Trophy size={20} />,
};

const CHALLENGE_ICONS: Record<ChallengeId, React.ReactNode> = {
  'no-leak-30': <CalendarCheck size={18} />,
  'raise-freedom-1': <TrendingUp size={18} />,
  'first-500': <PiggyBank size={18} />,
};

function formatMonthKey(key: string): string {
  const d = new Date(`${key}-01T00:00:00`);
  if (Number.isNaN(d.getTime())) return key;
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export function GamificationPanel({
  transactions,
  categories,
  taxVaultData,
  freedomNumber,
  totalBalance,
  totalIncome,
  totalExpenses,
  currencySymbol = '$',
  userId = null,
  t = {},
}: GamificationPanelProps) {
  const g = t?.gamification ?? {};
  const [freezeTick, setFreezeTick] = useState(0);
  // Baseline for the "raise your Freedom Number by 1 this quarter"
  // challenge: the first Freedom Number observed this quarter, persisted.
  const [quarterBaseline] = useState(() =>
    ensureQuarterBaseline(userId, currentQuarterKey(), freedomNumber),
  );

  const freezeMonth = useMemo(
    () => loadGamificationState(userId).freezeMonth,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId, freezeTick],
  );

  const streaks = useMemo(
    () => computeStreaks(transactions, freezeMonth),
    [transactions, freezeMonth],
  );

  const badges = useMemo(
    () =>
      evaluateBadges({
        transactions,
        categories,
        freedomNumber,
        taxReserveStreak: streaks.taxReserve.streak,
        weeklyStreak: streaks.weeklyLog,
        totalBalance,
        totalIncome,
        totalExpenses,
        taxSetAside: taxVaultData.taxSetAside,
      }),
    [transactions, categories, freedomNumber, streaks, totalBalance, totalIncome, totalExpenses, taxVaultData.taxSetAside],
  );

  const challenges = useMemo(
    () =>
      computeChallenges({
        transactions,
        freedomNumber,
        totalIncome,
        totalExpenses,
        quarterBaseline,
      }),
    [transactions, freedomNumber, totalIncome, totalExpenses, quarterBaseline],
  );

  const txt = (key: string, fallback: string): string =>
    typeof g[key] === 'string' ? g[key] : fallback;
  const fn = (key: string, fallback: (...args: number[]) => string, ...args: number[]): string =>
    typeof g[key] === 'function' ? g[key](...args) : fallback(...args);

  const badgeName = (id: BadgeId): string =>
    txt(
      `badge${id.replace(/(^|-)(\w)/g, (_m, _p1, c: string) => c.toUpperCase())}`,
      id,
    );
  const badgeDesc = (id: BadgeId): string =>
    txt(
      `badge${id.replace(/(^|-)(\w)/g, (_m, _p1, c: string) => c.toUpperCase())}Desc`,
      '',
    );

  const challengeName = (id: ChallengeId): string =>
    txt(
      `challenge${id.replace(/(^|-)(\w)/g, (_m, _p1, c: string) => c.toUpperCase())}`,
      id,
    );
  const challengeDesc = (id: ChallengeId): string =>
    txt(
      `challenge${id.replace(/(^|-)(\w)/g, (_m, _p1, c: string) => c.toUpperCase())}Desc`,
      '',
    );
  const challengeUnit = (id: ChallengeId): string => {
    if (id === 'no-leak-30') return txt('challengeDays', 'days');
    if (id === 'raise-freedom-1') return txt('challengeMonths', 'months');
    return '';
  };

  // Tax Vault fill: the share of net savings (income minus expenses)
  // that is protected in the vault for taxes. It grows as the reserve
  // grows and shrinks when spending eats into savings — real data only.
  const netSavings = Math.max(0, totalIncome - totalExpenses);
  const vaultFillPct =
    netSavings > 0
      ? Math.min(100, Math.round((taxVaultData.taxSetAside / netSavings) * 100))
      : 0;

  const payCycle = streaks.payCycle;
  const freezeUsedText =
    payCycle.freezeUsed && freezeMonth
      ? typeof g.freezeUsed === 'function'
        ? g.freezeUsed(formatMonthKey(freezeMonth))
        : `Freeze used for ${formatMonthKey(freezeMonth)}`
      : payCycle.freezeAvailable
        ? txt('freezeAvailable', 'Freeze available — it forgives one missed month')
        : txt('freezeSpent', 'Freeze already used');

  const handleUseFreeze = () => {
    if (!payCycle.gapMonth) return;
    if (applyPayCycleFreeze(userId, payCycle.gapMonth)) {
      setFreezeTick((n) => n + 1);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 border border-gray-100 dark:border-slate-800 shadow-sm space-y-6"
    >
      <div className="flex items-center gap-2">
        <Trophy size={20} className="text-amber-500" />
        <h3 className="font-bold text-lg text-gray-900 dark:text-white">
          {txt('title', 'Your progress')}
        </h3>
      </div>

      {/* Streaks */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-gray-700 dark:text-gray-200">
          {txt('streaksTitle', 'Streaks')}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 sm:p-4 rounded-xl bg-orange-50 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-900/30">
            <div className="flex items-center gap-2 mb-1">
              <Flame size={16} className="text-orange-500" />
              <p className="text-xs font-bold text-gray-700 dark:text-gray-200">
                {txt('payCycleStreak', 'Pay-cycle check-in')}
              </p>
            </div>
            <p className="text-2xl font-black text-gray-900 dark:text-white">
              {payCycle.streak}{' '}
              <span className="text-sm font-bold text-gray-500">
                {payCycle.streak === 1 ? txt('month', 'month') : txt('months', 'months')}
              </span>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {txt('payCycleStreakDesc', 'Months in a row with income logged')}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 flex items-center gap-1">
              <Snowflake size={12} className="text-sky-500" />
              {freezeUsedText}
            </p>
            {payCycle.freezeAvailable && payCycle.gapMonth && (
              <button
                onClick={handleUseFreeze}
                className="mt-2 px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 transition-colors"
              >
                {txt('useFreeze', 'Use freeze')}
              </button>
            )}
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/30">
            <div className="flex items-center gap-2 mb-1">
              <ShieldCheck size={16} className="text-blue-500" />
              <p className="text-xs font-bold text-gray-700 dark:text-gray-200">
                {txt('taxReserveStreak', 'Tax-reserve streak')}
              </p>
            </div>
            <p className="text-2xl font-black text-gray-900 dark:text-white">
              {streaks.taxReserve.streak}{' '}
              <span className="text-sm font-bold text-gray-500">
                {streaks.taxReserve.streak === 1 ? txt('month', 'month') : txt('months', 'months')}
              </span>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {txt(
                'taxReserveStreakDesc',
                'Months in a row feeding the Tax Vault — 25% of each payment is set aside automatically',
              )}
            </p>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/30">
            <div className="flex items-center gap-2 mb-1">
              <CalendarCheck size={16} className="text-emerald-500" />
              <p className="text-xs font-bold text-gray-700 dark:text-gray-200">
                {txt('weeklyStreak', 'Weekly check-in')}
              </p>
            </div>
            <p className="text-2xl font-black text-gray-900 dark:text-white">
              {streaks.weeklyLog}{' '}
              <span className="text-sm font-bold text-gray-500">
                {streaks.weeklyLog === 1 ? txt('week', 'week') : txt('weeks', 'weeks')}
              </span>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {txt('weeklyStreakDesc', 'Weeks in a row with expenses logged')}
            </p>
          </div>
        </div>
      </div>

      {/* Tax Vault — filling vault */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-gray-700 dark:text-gray-200">
          {txt('vaultTitle', 'Tax Vault')}
        </h4>
        <div className="flex gap-4 items-stretch p-3 sm:p-4 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-900/30">
          <div className="relative w-14 sm:w-16 shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-indigo-100 dark:border-indigo-900/40 overflow-hidden">
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${vaultFillPct}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-amber-500 to-amber-300"
            />
            <div className="absolute inset-0 flex items-end justify-center pb-1">
              <span className="text-[10px] sm:text-xs font-black text-gray-900 dark:text-white bg-white/70 dark:bg-slate-900/70 rounded px-1">
                {vaultFillPct}%
              </span>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-lg sm:text-xl font-black text-gray-900 dark:text-white numeric-value">
              {currencySymbol}
              {taxVaultData.taxSetAside.toLocaleString()}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {txt('vaultReserved', 'Reserved for taxes')}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              {netSavings > 0
                ? fn('vaultProtected', (pct: number) => `${pct}% of your net savings is protected for taxes`, vaultFillPct)
                : txt('vaultEmpty', 'No net savings yet — the vault fills as income grows.')}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {txt('vaultSpendable', 'Left to spend')}: {currencySymbol}
              {Math.max(0, taxVaultData.spendableBalance).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Badges */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-gray-700 dark:text-gray-200">
          {txt('badgesTitle', 'Badges')}
        </h4>
        <div className="grid grid-cols-3 gap-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`p-3 rounded-xl border text-center ${
                badge.earned
                  ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-900/40'
                  : 'bg-gray-50 dark:bg-slate-800/50 border-gray-100 dark:border-slate-800 opacity-60'
              }`}
              title={badgeDesc(badge.id)}
            >
              <div
                className={`w-10 h-10 mx-auto rounded-full flex items-center justify-center mb-2 ${
                  badge.earned
                    ? 'bg-amber-500 text-white'
                    : 'bg-gray-200 dark:bg-slate-700 text-gray-400'
                }`}
              >
                {badge.earned ? BADGE_ICONS[badge.id] : <Lock size={18} />}
              </div>
              <p className="text-xs font-bold text-gray-800 dark:text-gray-100 leading-tight">
                {badgeName(badge.id)}
              </p>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight mt-1">
                {badge.earned ? badgeDesc(badge.id) : txt('badgeLocked', 'Not yet')}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Challenges */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-gray-700 dark:text-gray-200">
          {txt('challengesTitle', 'Challenges')}
        </h4>
        <div className="space-y-3">
          {challenges.map((challenge) => (
            <div
              key={challenge.id}
              className="p-3 sm:p-4 rounded-xl bg-gray-50 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-violet-600 dark:text-violet-400 shrink-0">
                    {CHALLENGE_ICONS[challenge.id]}
                  </span>
                  <p className="text-sm font-bold text-gray-800 dark:text-gray-100 truncate">
                    {challengeName(challenge.id)}
                  </p>
                </div>
                <span className="text-xs font-bold text-gray-500 dark:text-gray-400 shrink-0">
                  {fn(
                    'challengeOf',
                    (c: number, t2: number) => `${c} of ${t2}`,
                    challenge.current,
                    challenge.target,
                  )}
                  {challengeUnit(challenge.id) ? ` ${challengeUnit(challenge.id)}` : ''}
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                {challengeDesc(challenge.id)}
              </p>
              <div className="h-2 w-full bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.round(challenge.progress * 100)}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  className={`h-full rounded-full ${challenge.completed ? 'bg-emerald-500' : 'bg-violet-500'}`}
                />
              </div>
              {challenge.completed && (
                <p className="text-xs font-bold text-emerald-600 mt-2 flex items-center gap-1">
                  <Check size={12} />
                  {txt('challengeDone', 'Done — nice work')}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export default GamificationPanel;
