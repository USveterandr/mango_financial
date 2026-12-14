import React from 'react';
import { motion } from 'motion/react';
import { Sparkles, Users, Building2, Rocket, Crown, Lock, TrendingUp, Wallet, BarChart3, Star } from 'lucide-react';
import { FreedomNumberCard } from './FreedomNumberCard';
import { GamificationPanel } from './GamificationPanel';
import { CashflowProphet } from './CashflowProphet';
import { RoundUpWidget } from './RoundUpWidget';
import { RunwayDashboard } from './RunwayDashboard';
import { TaxVaultCard } from './TaxVaultCard';
import { FamilyHarmonyHub } from './FamilyHarmonyHub';
import { TaxReportCenter } from './TaxReportCenter';
import { UpgradePrompt } from './UpgradePrompt';
import { canUseFeature } from '../../../config/plans';
import { parseLocalDate } from '../../../lib/date';

interface DashboardRouterProps {
  subscription: string;
  transactions: any[];
  categories: any[];
  totalBalance: number;
  totalIncome: number;
  totalExpenses: number;
  currencySymbol: string;
  theme: any;
  t?: any;
  isAutoInvest?: boolean;
  onToggleAutoInvest?: (value: boolean) => void;
  totalLifetimeSavings?: number;
  onOpenFeature?: (feature: string) => void;
  userId?: string | null;
}

export function DashboardRouter({
  subscription,
  transactions,
  categories,
  totalBalance,
  totalIncome,
  totalExpenses,
  currencySymbol,
  theme,
  t = {},
  isAutoInvest = false,
  onToggleAutoInvest = () => {},
  totalLifetimeSavings = 0,
  onOpenFeature,
  userId = null,
}: DashboardRouterProps) {
  const isFree = subscription === 'free';
  const isSolo = subscription === 'solo';
  const isEarlyBird = subscription === 'early-bird';
  const isFamily = subscription === 'family';
  const isStartup = subscription === 'startup';
  const isEnterprise = subscription === 'enterprise';

  const monthlyBurnRate = React.useMemo(() => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const recentExpenses = transactions.filter((t: any) => {
      const txDate = parseLocalDate(t.date);
      return txDate >= thirtyDaysAgo && t.category !== 'Income' && t.category !== 'Ingresos';
    });
    return recentExpenses.reduce((sum: number, t: any) => sum + Math.abs(t.amount), 0);
  }, [transactions]);

  const taxVaultData = React.useMemo(() => {
    return {
      incomeAccumulated: totalIncome,
      taxSetAside: totalIncome * 0.25,
      spendableBalance: totalIncome - totalExpenses - (totalIncome * 0.25),
    };
  }, [totalIncome, totalExpenses]);

  const cashflowProphetData = React.useMemo(() => {
    const now = new Date();
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const recentTransactions = transactions.filter((t: any) => parseLocalDate(t.date) >= ninetyDaysAgo);
    const totalExp = recentTransactions
      .filter((t: any) => t.category !== 'Income' && t.category !== 'Ingresos')
      .reduce((sum: number, t: any) => sum + Math.abs(t.amount), 0);
    const daysAnalyzed = Math.max(1, Math.floor((now.getTime() - ninetyDaysAgo.getTime()) / (1000 * 60 * 60 * 24)));
    const avgDailyBurn = totalExp / daysAnalyzed;
    return {
      predictedBalance: Math.max(0, totalBalance - avgDailyBurn * 14),
      isDanger: totalBalance < 0,
      daysOut: 14,
    };
  }, [transactions, totalBalance]);

  const freedomNumber = React.useMemo(
    () => (monthlyBurnRate > 0 ? Math.floor(Math.max(0, totalBalance) / monthlyBurnRate) : 0),
    [monthlyBurnRate, totalBalance],
  );

  const roundUpBalance = React.useMemo(() => {
    return transactions.reduce((sum: number, t: any) => {
      if (t.category !== 'Income' && t.category !== 'Ingresos') {
        const amount = Math.abs(t.amount);
        const roundedUp = Math.ceil(amount);
        const remainder = roundedUp - amount;
        return sum + remainder;
      }
      return sum;
    }, 0);
  }, [transactions]);

  const getPlanIcon = () => {
    if (isEnterprise) return <Crown size={16} />;
    if (isStartup) return <Rocket size={16} />;
    if (isFamily) return <Users size={16} />;
    if (isSolo || isEarlyBird) return <Building2 size={16} />;
    return <Sparkles size={16} />;
  };

  const getPlanName = () => {
    if (isEnterprise) return 'Enterprise Edge';
    if (isStartup) return 'Startup Sage';
    if (isFamily) return 'Family Finance';
    if (isSolo) return 'Solo Saver';
    if (isEarlyBird) return 'Early Bird';
    return 'Free Plan';
  };

  // Plan-specific colors
  const getPlanGradient = () => {
    if (isEnterprise) return 'from-amber-50 to-orange-50';
    if (isStartup) return 'from-violet-50 to-purple-50';
    if (isFamily) return 'from-pink-50 to-rose-50';
    if (isSolo || isEarlyBird) return 'from-emerald-50 to-teal-50';
    return 'from-gray-50 to-slate-50';
  };

  const getPlanAccent = () => {
    if (isEnterprise) return 'text-amber-600';
    if (isStartup) return 'text-violet-600';
    if (isFamily) return 'text-pink-600';
    if (isSolo || isEarlyBird) return 'text-emerald-600';
    return 'text-gray-600';
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Plan Badge with Gradient Background */}
      <div className={`bg-gradient-to-r ${getPlanGradient()} rounded-2xl p-4 sm:p-6 border border-gray-100`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl ${theme.bg} flex items-center justify-center text-white`}>
              {getPlanIcon()}
            </div>
            <div>
              <h2 className={`font-bold text-lg ${getPlanAccent()}`}>{getPlanName()}</h2>
              <p className="text-sm text-gray-500">
                {isFree && 'Start your financial journey'}
                {isSolo && 'Individual financial freedom'}
                {isEarlyBird && 'Special early adopter benefits'}
                {isFamily && 'Manage finances together'}
                {isStartup && 'Powerful business tools'}
                {isEnterprise && 'Enterprise-grade features'}
              </p>
            </div>
          </div>
          {isFree && (
            <UpgradePrompt 
              planName="Solo Saver" 
              planPrice="$9.97/mo" 
              theme={theme}
              feature="Freedom Number & Advanced Insights"
            />
          )}
        </div>
      </div>

      {/* Quick Stats Row - All Plans */}
      <QuickStatsRow 
        totalBalance={totalBalance}
        totalIncome={totalIncome}
        totalExpenses={totalExpenses}
        currencySymbol={currencySymbol}
        theme={theme}
        plan={subscription}
      />

      {/* Gamification — private, habit-based progress from real data */}
      <GamificationPanel
        transactions={transactions}
        categories={categories}
        taxVaultData={taxVaultData}
        freedomNumber={freedomNumber}
        monthlyBurnRate={monthlyBurnRate}
        totalBalance={totalBalance}
        totalIncome={totalIncome}
        totalExpenses={totalExpenses}
        currencySymbol={currencySymbol}
        userId={userId}
        t={t}
      />

      {/* FREE PLAN: Basic Dashboard */}
      {isFree && (
        <FreeDashboard 
          totalBalance={totalBalance}
          monthlyBurnRate={monthlyBurnRate}
          currencySymbol={currencySymbol}
          userId={userId}
          t={t}
          transactions={transactions}
          theme={theme}
          subscription={subscription}
        />
      )}

      {/* SOLO/EARLY BIRD: Solo Dashboard */}
      {(isSolo || isEarlyBird) && (
        <SoloDashboard 
          totalBalance={totalBalance}
          totalIncome={totalIncome}
          totalExpenses={totalExpenses}
          monthlyBurnRate={monthlyBurnRate}
          taxVaultData={taxVaultData}
          cashflowProphetData={cashflowProphetData}
          roundUpBalance={roundUpBalance}
          onOpenFeature={onOpenFeature}
          currencySymbol={currencySymbol}
          transactions={transactions}
          theme={theme}
          isEarlyBird={isEarlyBird}
          subscription={subscription}
          userId={userId}
          t={t}
        />
      )}

      {/* FAMILY: Family Dashboard */}
      {isFamily && (
        <FamilyDashboard 
          totalBalance={totalBalance}
          monthlyBurnRate={monthlyBurnRate}
          currencySymbol={currencySymbol}
          userId={userId}
          t={t}
          transactions={transactions}
          theme={theme}
          subscription={subscription}
        />
      )}

      {/* STARTUP: Startup Dashboard */}
      {isStartup && (
        <StartupDashboard 
          totalBalance={totalBalance}
          totalIncome={totalIncome}
          totalExpenses={totalExpenses}
          monthlyBurnRate={monthlyBurnRate}
          taxVaultData={taxVaultData}
          cashflowProphetData={cashflowProphetData}
          roundUpBalance={roundUpBalance}
          onOpenFeature={onOpenFeature}
          currencySymbol={currencySymbol}
          transactions={transactions}
          theme={theme}
          userId={userId}
          t={t}
        />
      )}

      {/* ENTERPRISE: Enterprise Dashboard */}
      {isEnterprise && (
        <EnterpriseDashboard 
          totalBalance={totalBalance}
          totalIncome={totalIncome}
          totalExpenses={totalExpenses}
          monthlyBurnRate={monthlyBurnRate}
          taxVaultData={taxVaultData}
          cashflowProphetData={cashflowProphetData}
          roundUpBalance={roundUpBalance}
          currencySymbol={currencySymbol}
          transactions={transactions}
          onOpenFeature={onOpenFeature}
          theme={theme}
          subscription={subscription}
          userId={userId}
          t={t}
        />
      )}
    </div>
  );
}

// Quick Stats Row Component
function QuickStatsRow({ totalBalance, totalIncome, totalExpenses, currencySymbol, theme, plan }: any) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm"
      >
        <div className="flex items-center gap-2 mb-1">
          <Wallet size={14} className="text-gray-400" />
          <p className="text-xs font-medium text-gray-500">Balance</p>
        </div>
        <p className={`text-lg sm:text-xl font-bold ${totalBalance >= 0 ? theme.text : 'text-rose-600'}`}>
          {currencySymbol}{totalBalance.toLocaleString()}
        </p>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm"
      >
        <div className="flex items-center gap-2 mb-1">
          <TrendingUp size={14} className="text-emerald-500" />
          <p className="text-xs font-medium text-gray-500">Income</p>
        </div>
        <p className="text-lg sm:text-xl font-bold text-emerald-600">
          {currencySymbol}{totalIncome.toLocaleString()}
        </p>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm"
      >
        <div className="flex items-center gap-2 mb-1">
          <BarChart3 size={14} className="text-rose-500" />
          <p className="text-xs font-medium text-gray-500">Expenses</p>
        </div>
        <p className="text-lg sm:text-xl font-bold text-rose-600">
          {currencySymbol}{totalExpenses.toLocaleString()}
        </p>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm"
      >
        <div className="flex items-center gap-2 mb-1">
          <Star size={14} className="text-amber-500" />
          <p className="text-xs font-medium text-gray-500">Savings</p>
        </div>
        <p className="text-lg sm:text-xl font-bold text-amber-600">
          {currencySymbol}{Math.max(0, totalIncome - totalExpenses).toLocaleString()}
        </p>
      </motion.div>
    </div>
  );
}

// Free Dashboard - Simple, focused on basics
function FreeDashboard({ totalBalance, monthlyBurnRate, currencySymbol, transactions, theme, userId, t }: any) {
  const recentCount = transactions.filter((t: any) => {
    const txDate = parseLocalDate(t.date);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return txDate >= thirtyDaysAgo;
  }).length;

  return (
    <div className="space-y-6">
      {/* Freedom Number - The core feature */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-emerald-600" />
          <h3 className="font-bold text-lg">Your Freedom Number</h3>
        </div>
        <FreedomNumberCard 
          freedomNumber={monthlyBurnRate > 0 ? Math.floor(Math.max(0, totalBalance) / monthlyBurnRate) : 0}
          monthlyBurnRate={monthlyBurnRate}
          currencySymbol={currencySymbol}
          userId={userId}
          t={t}
        />
      </div>

      {/* Upgrade CTA */}
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl p-6 border border-emerald-100">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
            <Rocket size={24} className="text-emerald-600" />
          </div>
          <div className="flex-1">
            <h4 className="font-bold text-emerald-900 mb-1">Unlock More Features</h4>
            <p className="text-sm text-emerald-700 mb-3">Upgrade to access Tax Vault, AI insights, Cashflow predictions, and more.</p>
            <button 
              onClick={() => {/* Opens pricing modal */}}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold text-sm hover:bg-emerald-700 transition-colors"
            >
              View Plans
            </button>
          </div>
        </div>
      </div>

      {/* Basic Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-100">
          <p className="text-xs text-gray-500 mb-1">30-Day Transactions</p>
          <p className="text-2xl font-bold text-gray-900">{recentCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-100">
          <p className="text-xs text-gray-500 mb-1">Monthly Burn</p>
          <p className="text-2xl font-bold text-gray-900">{currencySymbol}{monthlyBurnRate.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
}

// Solo Dashboard - Individual power user
function SoloDashboard({ t, totalBalance, totalIncome, totalExpenses, monthlyBurnRate, taxVaultData, cashflowProphetData, roundUpBalance, currencySymbol, transactions, theme, isEarlyBird, subscription, isAutoInvest, onToggleAutoInvest, totalLifetimeSavings, userId }: any) {
  const showTaxVault = canUseFeature(subscription, 'taxVault').allowed;

  return (
    <div className="space-y-6">
      {/* Tax Vault + Freedom Number */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldAlert size={20} className="text-emerald-600" />
          <h3 className="font-bold text-lg">Tax Management</h3>
          {isEarlyBird && (
            <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-bold rounded-full">Early Bird Special</span>
          )}
        </div>
        <div className={cn("grid grid-cols-1 gap-4", showTaxVault ? "sm:grid-cols-2" : "sm:grid-cols-1")}>
          <FreedomNumberCard 
            freedomNumber={monthlyBurnRate > 0 ? Math.floor((totalBalance > 0 ? totalBalance : 10000) / monthlyBurnRate) : 0}
            monthlyBurnRate={monthlyBurnRate}
            currencySymbol={currencySymbol}
            userId={userId}
            t={t}
          />
          {showTaxVault && (
            <TaxVaultCard
              incomeAccumulated={taxVaultData.incomeAccumulated}
              taxSetAside={taxVaultData.taxSetAside}
              spendableBalance={taxVaultData.spendableBalance}
              taxRate={0.25}
              currencySymbol={currencySymbol}
            />
          )}
        </div>
      </div>

      {/* Cashflow & Savings */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 size={20} className="text-violet-600" />
          <h3 className="font-bold text-lg">Cashflow & Savings</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CashflowProphet
            predictedBalance={cashflowProphetData.predictedBalance}
            isDanger={cashflowProphetData.isDanger}
            daysOut={cashflowProphetData.daysOut}
            currencySymbol={currencySymbol}
          />
          <RoundUpWidget
            roundUpBalance={roundUpBalance}
            currencySymbol={currencySymbol}
            t={t}
            isAutoInvest={isAutoInvest}
            onToggleAutoInvest={onToggleAutoInvest}
            totalLifetimeSavings={totalLifetimeSavings}
          />
        </div>
      </div>

      {/* Runway Dashboard */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Rocket size={20} className="text-violet-600" />
          <h3 className="font-bold text-lg">Business Runway</h3>
          <span className="px-2 py-0.5 rounded text-xs font-bold bg-violet-100 text-violet-700">Pro</span>
        </div>
        <RunwayDashboard
          currentCash={totalBalance > 0 ? totalBalance : 0}
          monthlyBurnRate={monthlyBurnRate}
          currencySymbol={currencySymbol}
        />
      </div>
    </div>
  );
}

// Family Dashboard - Shared finances focus
function FamilyDashboard({ totalBalance, monthlyBurnRate, currencySymbol, transactions, theme, subscription, userId, t }: any) {
  const showFamilyHub = canUseFeature(subscription, 'familyHub').allowed;
  const showTaxVault = canUseFeature(subscription, 'taxVault').allowed;

  return (
    <div className="space-y-6">
      {/* Family Harmony Hub */}
      {showFamilyHub && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Users size={20} className="text-pink-600" />
            <h3 className="font-bold text-lg">Family Finance Center</h3>
          </div>
          <FamilyHarmonyHub
            totalBalance={totalBalance}
            monthlyBurnRate={monthlyBurnRate}
            currencySymbol={currencySymbol}
            familyMembers={4}
          />
        </div>
      )}

      {/* Tax Vault for Family */}
      {showTaxVault && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert size={20} className="text-emerald-600" />
            <h3 className="font-bold text-lg">Family Tax Planning</h3>
          </div>
          <TaxVaultCard
            incomeAccumulated={totalBalance}
            taxSetAside={totalBalance * 0.25}
            spendableBalance={totalBalance * 0.75}
            taxRate={0.25}
            currencySymbol={currencySymbol}
          />
        </div>
      )}

      {/* Freedom Number */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-emerald-600" />
          <h3 className="font-bold text-lg">Financial Freedom</h3>
        </div>
        <FreedomNumberCard 
          freedomNumber={monthlyBurnRate > 0 ? Math.floor((totalBalance > 0 ? totalBalance : 10000) / monthlyBurnRate) : 0}
          monthlyBurnRate={monthlyBurnRate}
          currencySymbol={currencySymbol}
          userId={userId}
          t={t}
        />
      </div>
    </div>
  );
}

// Startup Dashboard - Business focused
function StartupDashboard({ totalBalance, totalIncome, totalExpenses, monthlyBurnRate, taxVaultData, cashflowProphetData, roundUpBalance, currencySymbol, transactions, theme, onOpenFeature, subscription, userId, t }: any) {
  const showTaxVault = canUseFeature(subscription, 'taxVault').allowed;
  const showFamilyHub = canUseFeature(subscription, 'familyHub').allowed;
  const showTaxReports = canUseFeature(subscription, 'taxReports').allowed;

  return (
    <div className="space-y-6">
      {/* Business Tools */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Rocket size={20} className="text-violet-600" />
          <h3 className="font-bold text-lg">Business Intelligence</h3>
          <span className="px-2 py-0.5 rounded text-xs font-bold bg-violet-100 text-violet-700">Business</span>
        </div>
        <div className={cn("grid grid-cols-1 gap-4", showTaxVault ? "sm:grid-cols-2" : "sm:grid-cols-1")}>
          <RunwayDashboard
            currentCash={totalBalance > 0 ? totalBalance : 0}
            monthlyBurnRate={monthlyBurnRate}
            currencySymbol={currencySymbol}
          />
          {showTaxVault && (
            <TaxVaultCard
              incomeAccumulated={taxVaultData.incomeAccumulated}
              taxSetAside={taxVaultData.taxSetAside}
              spendableBalance={taxVaultData.spendableBalance}
              taxRate={0.25}
              currencySymbol={currencySymbol}
            />
          )}
        </div>
      </div>

      {/* Cashflow & Predictions */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 size={20} className="text-emerald-600" />
          <h3 className="font-bold text-lg">Cashflow Forecasting</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CashflowProphet
            predictedBalance={cashflowProphetData.predictedBalance}
            isDanger={cashflowProphetData.isDanger}
            daysOut={cashflowProphetData.daysOut}
            currencySymbol={currencySymbol}
          />
          <FreedomNumberCard 
            freedomNumber={monthlyBurnRate > 0 ? Math.floor((totalBalance > 0 ? totalBalance : 10000) / monthlyBurnRate) : 0}
            monthlyBurnRate={monthlyBurnRate}
            currencySymbol={currencySymbol}
            userId={userId}
            t={t}
          />
        </div>
      </div>

      {/* Family Features */}
      {showFamilyHub && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Users size={20} className="text-pink-600" />
            <h3 className="font-bold text-lg">Team & Family</h3>
          </div>
          <FamilyHarmonyHub
            totalBalance={totalBalance}
            monthlyBurnRate={monthlyBurnRate}
            currencySymbol={currencySymbol}
            familyMembers={3}
          />
        </div>
      )}

      {/* Tax Reports */}
      {showTaxReports && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Building2 size={20} className="text-blue-600" />
            <h3 className="font-bold text-lg">Tax & Business Reports</h3>
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-blue-100 text-blue-700">Business</span>
          </div>
          <TaxReportCenter
            transactions={transactions}
            totalIncome={totalIncome}
            totalExpenses={totalExpenses}
            currencySymbol={currencySymbol}
            onOpenFeature={onOpenFeature}
          />
        </div>
      )}
    </div>
  );
}

// Enterprise Dashboard - Full featured
function EnterpriseDashboard({ totalBalance, totalIncome, totalExpenses, monthlyBurnRate, taxVaultData, cashflowProphetData, roundUpBalance, currencySymbol, transactions, theme, onOpenFeature, subscription, userId, t }: any) {
  const showTaxVault = canUseFeature(subscription, 'taxVault').allowed;
  const showFamilyHub = canUseFeature(subscription, 'familyHub').allowed;
  const showTaxReports = canUseFeature(subscription, 'taxReports').allowed;

  return (
    <div className="space-y-6">
      {/* Executive Summary */}
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl p-6 border border-amber-100">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center">
            <Crown size={20} className="text-white" />
          </div>
          <div>
            <h3 className="font-bold text-amber-900">Enterprise Dashboard</h3>
            <p className="text-sm text-amber-700">Complete business intelligence suite</p>
          </div>
        </div>
      </div>

      {/* Business Intelligence */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Rocket size={20} className="text-violet-600" />
          <h3 className="font-bold text-lg">Business Intelligence</h3>
        </div>
        <div className={cn("grid grid-cols-1 gap-4", showTaxVault ? "sm:grid-cols-2" : "sm:grid-cols-1")}>
          <RunwayDashboard
            currentCash={totalBalance > 0 ? totalBalance : 0}
            monthlyBurnRate={monthlyBurnRate}
            currencySymbol={currencySymbol}
          />
          {showTaxVault && (
            <TaxVaultCard
              incomeAccumulated={taxVaultData.incomeAccumulated}
              taxSetAside={taxVaultData.taxSetAside}
              spendableBalance={taxVaultData.spendableBalance}
              taxRate={0.25}
              currencySymbol={currencySymbol}
            />
          )}
        </div>
      </div>

      {/* Financial Predictions */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-emerald-600" />
          <h3 className="font-bold text-lg">AI Financial Predictions</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CashflowProphet
            predictedBalance={cashflowProphetData.predictedBalance}
            isDanger={cashflowProphetData.isDanger}
            daysOut={cashflowProphetData.daysOut}
            currencySymbol={currencySymbol}
          />
          <FreedomNumberCard 
            freedomNumber={monthlyBurnRate > 0 ? Math.floor((totalBalance > 0 ? totalBalance : 10000) / monthlyBurnRate) : 0}
            monthlyBurnRate={monthlyBurnRate}
            currencySymbol={currencySymbol}
            userId={userId}
            t={t}
          />
        </div>
      </div>

      {/* Team & Family */}
      {showFamilyHub && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Users size={20} className="text-pink-600" />
            <h3 className="font-bold text-lg">Team & Family Management</h3>
          </div>
          <FamilyHarmonyHub
            totalBalance={totalBalance}
            monthlyBurnRate={monthlyBurnRate}
            currencySymbol={currencySymbol}
            familyMembers={5}
          />
        </div>
      )}

      {/* Tax Reports */}
      {showTaxReports && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Building2 size={20} className="text-blue-600" />
            <h3 className="font-bold text-lg">Enterprise Tax & Reporting</h3>
          </div>
          <TaxReportCenter
            transactions={transactions}
            totalIncome={totalIncome}
            totalExpenses={totalExpenses}
            currencySymbol={currencySymbol}
            onOpenFeature={onOpenFeature}
          />
        </div>
      )}

      {/* Enterprise Features */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Crown size={20} className="text-amber-600" />
          <h3 className="font-bold text-lg">Enterprise Features</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <EnterpriseAICard theme={theme} />
          <DedicatedSupportCard theme={theme} />
        </div>
      </div>
    </div>
  );
}

function ShieldAlert(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9.1 12 2.7 2.7 5.4-5.4"/></svg>;
}

function EnterpriseAICard({ theme }: { theme: any }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl p-6 text-white shadow-xl"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
          <Sparkles size={24} />
        </div>
        <div>
          <h4 className="font-bold text-lg">Custom AI Models</h4>
          <p className="text-sm text-white/70">Tailored to your business</p>
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm">
          <div className="w-2 h-2 rounded-full bg-white" />
          <span>Fine-tuned financial predictions</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <div className="w-2 h-2 rounded-full bg-white" />
          <span>Custom spending categories</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <div className="w-2 h-2 rounded-full bg-white" />
          <span>Industry-specific insights</span>
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-white/20">
        <p className="text-xs text-white/60">Contact your account manager to configure</p>
      </div>
    </motion.div>
  );
}

function DedicatedSupportCard({ theme }: { theme: any }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-gradient-to-br from-slate-700 to-slate-900 rounded-2xl p-6 text-white shadow-xl"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
          <Crown size={24} />
        </div>
        <div>
          <h4 className="font-bold text-lg">Dedicated Support</h4>
          <p className="text-sm text-white/70">24/7 priority assistance</p>
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>Named account manager</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>SLA guarantee</span>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>Priority feature requests</span>
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-white/20">
        <p className="text-xs text-white/60">isaac@isaac-trinidad.com</p>
      </div>
    </motion.div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}

export default DashboardRouter;