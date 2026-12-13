import React, { useState } from 'react';
import { ArrowLeft, X, TrendingDown, Droplets, PieChart, PiggyBank, Hourglass, Megaphone, Layers, Handshake, Rocket, SlidersHorizontal } from 'lucide-react';
import { DebtPayoffPlanner } from './DebtPayoffPlanner';
import { ExpenseLeakDetector } from './ExpenseLeakDetector';
import { ClarityDashboard } from './ClarityDashboard';
import { SavingsAutomationPlanner } from './SavingsAutomationPlanner';
import { ImpulseBuyBlocker } from './ImpulseBuyBlocker';
import { LoudBudgetPlanner } from './LoudBudgetPlanner';
import { IncomeStreamMapper } from './IncomeStreamMapper';
import { AiCoach, COACHES } from './AiCoach';
import { WhatIfScenarios } from './WhatIfScenarios';
import type { MoneyToolProps } from './ui';

export type MoneyToolId =
  | 'whatIf'
  | 'debt'
  | 'leaks'
  | 'clarity'
  | 'savings'
  | 'impulse'
  | 'loudBudget'
  | 'incomeStreams'
  | 'negotiation'
  | 'sideHustle';

export const MONEY_TOOLS: { id: MoneyToolId; name: string; blurb: string; icon: React.ElementType; ai?: boolean }[] = [
  { id: 'whatIf', name: 'What-If Scenarios', blurb: 'See your money a year out if something changes', icon: SlidersHorizontal, ai: true },
  { id: 'debt', name: 'Debt Payoff Planner', blurb: 'Snowball, avalanche or hybrid, side by side', icon: TrendingDown },
  { id: 'leaks', name: 'Expense Leak Detector', blurb: 'Subscriptions, fees and spending creep', icon: Droplets },
  { id: 'clarity', name: 'Clarity Dashboard', blurb: 'Where it goes, trends, goals, fees', icon: PieChart },
  { id: 'savings', name: 'Savings Autopilot', blurb: 'Emergency fund to 6 months, on autopay', icon: PiggyBank },
  { id: 'impulse', name: 'Impulse Buy Blocker', blurb: 'Waiting list and subscription check', icon: Hourglass },
  { id: 'loudBudget', name: 'Loud Budget 50/30/20', blurb: 'Your split, plus what to say out loud', icon: Megaphone },
  { id: 'incomeStreams', name: 'Income Stream Mapper', blurb: 'Build up to 7 income streams', icon: Layers, ai: true },
  { id: 'negotiation', name: 'Salary Negotiation Coach', blurb: 'Scripts, numbers and comebacks', icon: Handshake, ai: true },
  { id: 'sideHustle', name: 'Side Hustle Validator', blurb: 'Score ideas and a 30-day launch', icon: Rocket, ai: true },
];

function ToolBody({ id, ...props }: MoneyToolProps & { id: MoneyToolId }) {
  switch (id) {
    case 'whatIf': return <WhatIfScenarios {...props} />;
    case 'debt': return <DebtPayoffPlanner {...props} />;
    case 'leaks': return <ExpenseLeakDetector {...props} />;
    case 'clarity': return <ClarityDashboard {...props} />;
    case 'savings': return <SavingsAutomationPlanner {...props} />;
    case 'impulse': return <ImpulseBuyBlocker {...props} />;
    case 'loudBudget': return <LoudBudgetPlanner {...props} />;
    case 'incomeStreams': return <IncomeStreamMapper {...props} />;
    default: return <AiCoach {...props} config={COACHES[id]} />;
  }
}

export function MoneyToolsHub({ onClose, initialTool, ...props }: MoneyToolProps & { onClose: () => void; initialTool?: MoneyToolId }) {
  const [active, setActive] = useState<MoneyToolId | null>(initialTool ?? null);
  const tool = MONEY_TOOLS.find(t => t.id === active);

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tool ? tool.name : 'Money Tools'}
        className="bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92dvh] overflow-y-auto"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-slate-800 px-4 pt-2 pb-3 sm:py-4">
          <div className="sm:hidden w-9 h-1 rounded-full bg-gray-300 dark:bg-slate-700 mx-auto mb-2" aria-hidden="true" />
          <div className="flex items-center gap-2">
          {tool && (
            <button onClick={() => setActive(null)} aria-label="Back to all tools" className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
              <ArrowLeft size={20} />
            </button>
          )}
          <h2 className="flex-1 text-lg sm:text-xl font-bold text-gray-900 dark:text-slate-100">{tool ? tool.name : 'Money Tools'}</h2>
          <button onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full">
            <X size={20} />
          </button>
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {tool ? (
            <ToolBody id={tool.id} {...props} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MONEY_TOOLS.map(t => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActive(t.id)}
                    className="text-left p-4 rounded-2xl border border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-800/60 hover:border-emerald-300 hover:shadow-md transition-all"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center"><Icon size={20} /></span>
                      {t.ai && <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600 bg-violet-50 dark:bg-violet-900/30 px-2 py-0.5 rounded-full">AI</span>}
                    </div>
                    <p className="font-bold text-sm text-gray-900 dark:text-slate-100">{t.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{t.blurb}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
