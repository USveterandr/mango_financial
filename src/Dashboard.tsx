import React from 'react';
import { motion } from 'motion/react';
import { 
  Flame, Sparkles, TrendingUp, Wallet, ArrowUpRight, ArrowDownLeft, 
  CheckCircle2, ChevronRight, Loader2
} from 'lucide-react';
import { FreedomNumberCard } from './features/universal/components/FreedomNumberCard';
import { CashflowProphet } from './features/universal/components/CashflowProphet';
import { TaxVaultCard } from './features/universal/components/TaxVaultCard';
import { RoundUpWidget } from './features/universal/components/RoundUpWidget';
import { RunwayDashboard } from './features/universal/components/RunwayDashboard';
import { FamilyHarmonyHub } from './features/universal/components/FamilyHarmonyHub';
import { TaxReportCenter } from './features/universal/components/TaxReportCenter';
import { FinancialGoals } from './features/universal/components/FinancialGoals';
import { useFinancial, THEMES, type Goal } from './FinancialContext';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface DashboardProps {
  // These are passed from App.tsx or can be accessed via useFinancial
  handleUpdateGoal?: (id: string, updates: Partial<Goal>) => Promise<void>;
  handleToggleAutoInvest?: (newValue: boolean) => Promise<void>;
}

export const Dashboard: React.FC<DashboardProps> = ({
  handleUpdateGoal: handleUpdateGoalProp,
  handleToggleAutoInvest: handleToggleAutoInvestProp,
}) => {
  const {
    t,
    theme,
    totalBalance,
    totalIncome,
    totalExpenses,
    formatCurrency,
    setIsChatOpen,
    setChatInput,
    categories,
    currentMonthSpendingByCategory,
    userProfile,
    updateProfile,
    transactions,
    goals,
    currencySymbol,
    setIsPricingModalOpen,
    isGeneratingInsight,
    insight,
    insightStartDate,
    insightEndDate,
    setInsightStartDate,
    setInsightEndDate,
    generateAIInsights,
    handleUpdateGoal: contextHandleUpdateGoal,
    handleToggleAutoInvest: contextHandleToggleAutoInvest,
  } = useFinancial();

  // Use props if provided, otherwise fall back to context
  const handleUpdateGoal = handleUpdateGoalProp || contextHandleUpdateGoal;
  const handleToggleAutoInvest = handleToggleAutoInvestProp || contextHandleToggleAutoInvest;

  return (
    <div className="space-y-6">
      {/* DAILY MONEY COMMAND CENTER */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-slate-950 dark:bg-black rounded-2xl sm:rounded-[2.5rem] p-4 sm:p-8 lg:p-10 border border-slate-800 shadow-2xl overflow-hidden relative group"
      >
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase tracking-widest opacity-80">
              <Flame size={18} className="fill-current" />
              {t.financialStatus}
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black tracking-tighter text-white">
              {totalBalance >= 0 ? '+' : '-'}{formatCurrency(Math.abs(totalIncome - totalExpenses))} 
              <span className="text-slate-500 text-base sm:text-xl font-medium ml-2 sm:ml-3">
                {totalIncome > totalExpenses ? t.ahead : t.behind}
              </span>
            </h2>
            <p className="text-slate-400 max-w-md text-xs sm:text-sm leading-relaxed">
              <Sparkles size={14} className="inline mr-1 text-violet-500" />
              <strong className="text-slate-200">AI Concierge:</strong> You're doing great! Keep tracking to unlock deep insights.
            </p>
          </div>
          <button 
            onClick={() => {
              setIsChatOpen(true);
              setChatInput(t.fixMyBudget);
            }}
            className={cn(
              "px-6 sm:px-8 lg:px-10 py-3 sm:py-4 lg:py-5 text-white font-black rounded-full shadow-2xl transition-all hover:scale-105 active:scale-95 uppercase tracking-widest text-[10px] sm:text-xs cursor-pointer",
              theme.primary
            )}
          >
            {t.fixMyBudget}
          </button>
        </div>
      </motion.div>

      {/* KEY METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{t.totalBalance}</p>
            <h2 className={cn("text-xl sm:text-2xl font-black", totalBalance >= 0 ? theme.text : "text-rose-600")}>
              {formatCurrency(totalBalance)}
            </h2>
          </div>
          <Wallet size={24} className="text-gray-200 dark:text-slate-700" />
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{t.income}</p>
            <h2 className="text-xl sm:text-2xl font-black text-emerald-600">
              {formatCurrency(totalIncome)}
            </h2>
          </div>
          <ArrowUpRight size={24} className="text-emerald-200" />
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm flex items-center justify-between sm:col-span-2 lg:col-span-1">
          <div>
            <p className="text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">{t.monthlyExpenses}</p>
            <h2 className="text-xl sm:text-2xl font-black text-rose-600">
              {formatCurrency(totalExpenses)}
            </h2>
          </div>
          <ArrowDownLeft size={24} className="text-rose-200" />
        </div>
      </div>

      {/* Budget Progress */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-bold text-base sm:text-lg flex items-center gap-2">
            <TrendingUp size={20} className={theme.text} />
            {t.budgetProgress}
          </h3>
        </div>
        <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {categories.filter(c => c.budget > 0).map(cat => {
            const spent = currentMonthSpendingByCategory[cat.name] || 0;
            const progress = Math.min((spent / cat.budget) * 100, 100);
            const isOver = spent > cat.budget;
            return (
              <div key={cat.id} className="bg-white dark:bg-slate-900 p-3 sm:p-4 lg:p-5 rounded-xl sm:rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold text-xs sm:text-sm truncate pr-2">{(t.categories_list as Record<string, string>)[cat.name] || cat.name}</span>
                  <span className={cn("text-[10px] sm:text-xs font-bold", isOver ? "text-rose-600" : "text-gray-400")}>
                    {progress.toFixed(0)}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }} 
                    animate={{ width: `${progress}%` }} 
                    className={cn("h-full", isOver ? "bg-rose-500" : theme.primary)} 
                  />
                </div>
                <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                  {formatCurrency(spent)} / {formatCurrency(cat.budget)}
                </p>
                {isOver && (
                  <p className="text-[10px] font-bold text-rose-500 uppercase tracking-wider mt-1">
                    {t.overspent} by {formatCurrency(spent - cat.budget)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* BENTO FEATURE GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
        {/* AI Insights Bento */}
        <motion.div className="bg-emerald-50 dark:bg-emerald-950/20 p-4 sm:p-6 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 relative overflow-hidden flex flex-col order-1">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600">
              <Sparkles size={18} />
            </div>
            <h3 className="font-black text-emerald-900 dark:text-emerald-100 uppercase tracking-tighter text-sm sm:text-base">
              {t.aiInsights}
            </h3>
          </div>
          <p className="text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm leading-relaxed flex-1 min-h-[60px]">
            {isGeneratingInsight ? (
              <span className="flex items-center gap-2">
                <Loader2 size={14} className="animate-spin" /> {t.loading}
              </span>
            ) : insight || t.aiInsightPlaceholder}
          </p>
          <div className="flex flex-col sm:flex-row gap-2 mt-4">
            <input 
              type="date" 
              value={insightStartDate} 
              onChange={e => setInsightStartDate(e.target.value)} 
              className="flex-1 px-2 sm:px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 outline-none" 
            />
            <input 
              type="date" 
              value={insightEndDate} 
              onChange={e => setInsightEndDate(e.target.value)} 
              className="flex-1 px-2 sm:px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 outline-none" 
            />
            <button 
              onClick={() => generateAIInsights()} 
              className={cn("px-4 py-2 text-white rounded-lg transition-all flex items-center justify-center gap-1", theme.primary)}
              disabled={isGeneratingInsight}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </motion.div>

        {/* Goals Bento */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm order-2">
          <FinancialGoals 
            goals={goals.map(g => ({
              id: g.id,
              name: g.name,
              target_amount: g.target_amount ?? g.targetAmount,
              current_amount: g.current_amount ?? g.currentAmount,
              type: g.type ?? 'savings',
              is_celebrated: g.is_celebrated,
            }))} 
            onUpdateGoal={handleUpdateGoal} 
            t={t} 
            currencySymbol={currencySymbol} 
            theme={theme} 
          />
        </div>

        {/* Wealth Sidebar Bento */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm space-y-4 sm:space-y-6 order-3 lg:order-last">
          <div className="flex items-center gap-2">
            <TrendingUp size={18} className="text-amber-500" />
            <h3 className="font-black uppercase tracking-tighter text-xs sm:text-sm text-slate-400">Wealth Suite</h3>
          </div>
          <FreedomNumberCard 
            freedomNumber={3} 
            monthlyBurnRate={totalExpenses} 
            currencySymbol={currencySymbol} 
          />
          <CashflowProphet 
            predictedBalance={totalBalance * 1.05} 
            isDanger={totalBalance < 0} 
            daysOut={14} 
            currencySymbol={currencySymbol} 
          />
        </div>
      </div>

      {/* Propel Features */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <Sparkles size={16} className="text-violet-600" />
          <h3 className="font-bold text-sm sm:text-base">Propel Features</h3>
          {userProfile?.subscription === 'free' && (
            <button 
              onClick={() => setIsPricingModalOpen(true)} 
              className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] rounded-full font-bold uppercase hover:bg-amber-200"
            >
              Upgrade
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          <TaxVaultCard 
            incomeAccumulated={totalIncome} 
            taxSetAside={totalIncome * 0.25} 
            spendableBalance={totalIncome - totalExpenses} 
            taxRate={0.25} 
            currencySymbol={currencySymbol} 
          />
          <RoundUpWidget 
            roundUpBalance={12.45} 
            currencySymbol={currencySymbol} 
            t={t} 
            isAutoInvest={userProfile?.autoInvest || false} 
            onToggleAutoInvest={(val) => { void handleToggleAutoInvest?.(val); }} 
            totalLifetimeSavings={145.20} 
          />
          
          {(userProfile?.subscription === 'solo' || userProfile?.isEarlyBird) && (
            <RunwayDashboard 
              currentCash={totalBalance} 
              monthlyBurnRate={totalExpenses} 
              currencySymbol={currencySymbol} 
            />
          )}

          {(userProfile?.subscription === 'family' || userProfile?.subscription === 'startup') && (
            <FamilyHarmonyHub 
              totalBalance={totalBalance} 
              monthlyBurnRate={totalExpenses} 
              currencySymbol={currencySymbol} 
              familyMembers={4} 
            />
          )}

          {(userProfile?.subscription === 'startup' || userProfile?.subscription === 'enterprise') && (
            <TaxReportCenter 
              transactions={transactions} 
              totalIncome={totalIncome} 
              totalExpenses={totalExpenses} 
              currencySymbol={currencySymbol} 
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
