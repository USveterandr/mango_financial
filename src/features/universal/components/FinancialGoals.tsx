import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, CreditCard, Plus, Pencil, Check, Target } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { GoalAchievementModal } from './GoalAchievementModal';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface Goal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  type: 'emergency' | 'debt' | 'savings';
  is_celebrated?: boolean;
}

interface FinancialGoalsProps {
  goals: Goal[];
  currencySymbol: string;
  t: any;
  theme: any;
  onUpdateGoal?: (id: string, updates: Partial<Goal>) => void;
  onAddGoal?: () => void;
}

export function FinancialGoals({ goals, currencySymbol, t, theme, onUpdateGoal, onAddGoal }: FinancialGoalsProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempAmount, setTempAmount] = useState<string>('');
  const celebratedGoals = useRef<Set<string>>(new Set());
  const [completedGoal, setCompletedGoal] = useState<Goal | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    goals.forEach(goal => {
      const progress = (goal.current_amount / goal.target_amount) * 100;
      if (progress >= 100 && !goal.is_celebrated && !celebratedGoals.current.has(goal.id)) {
        celebratedGoals.current.add(goal.id);
        
        // Trigger the achievement modal
        setCompletedGoal(goal);
        setIsModalOpen(true);
        
        // Persist celebration state to DB
        onUpdateGoal?.(goal.id, { is_celebrated: true });
        
        // Trigger confetti celebration using dynamic import
        import('canvas-confetti').then((confetti) => {
          confetti.default({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: [theme.hex || '#10b981', '#ffffff', '#3b82f6'],
            zIndex: 1000
          });
        }).catch(err => console.log('Confetti load failed', err));
      } else if (progress < 100 && celebratedGoals.current.has(goal.id)) {
        // Allow re-celebration if the user reduces the amount and hits 100% again later
        celebratedGoals.current.delete(goal.id);
      }
    });
  }, [goals, theme.hex]);

  const getIcon = (type: Goal['type']) => {
    switch (type) {
      case 'emergency': return <ShieldCheck size={18} />;
      case 'debt': return <CreditCard size={18} />;
      case 'savings': return <Target size={18} />;
    }
  };

  const getLabel = (type: Goal['type']) => {
    switch (type) {
      case 'emergency': return t.emergencyFund;
      case 'debt': return t.debtPayoff;
      case 'savings': return t.savingsGoal;
    }
  };

  const getColor = (type: Goal['type']) => {
    switch (type) {
      case 'emergency': return 'bg-emerald-500';
      case 'debt': return 'bg-rose-500';
      case 'savings': return 'bg-blue-500';
    }
  };

  const getGhostColor = (type: Goal['type']) => {
    switch (type) {
      case 'emergency': return 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600';
      case 'debt': return 'bg-rose-50 dark:bg-rose-900/20 text-rose-600';
      case 'savings': return 'bg-blue-50 dark:bg-blue-900/20 text-blue-600';
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-gray-100 dark:border-slate-800 shadow-sm transition-all h-full">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Target size={20} className={theme.text} />
          <h3 className="font-bold text-lg">{t.financialGoals}</h3>
        </div>
        <button 
          onClick={onAddGoal}
          className={cn("p-2 rounded-xl transition-all", theme.bg, theme.text)}
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="space-y-6">
        {goals.map((goal) => {
          const progress = Math.min((goal.current_amount / goal.target_amount) * 100, 100);
          const isEditing = editingId === goal.id;

          return (
            <div key={goal.id} className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", getGhostColor(goal.type))}>
                    {getIcon(goal.type)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-gray-900 dark:text-white text-sm truncate">{goal.name}</h4>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{getLabel(goal.type)}</p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    if (isEditing) {
                      onUpdateGoal?.(goal.id, { current_amount: parseFloat(tempAmount) || 0 });
                      setEditingId(null);
                    } else {
                      setEditingId(goal.id);
                      setTempAmount(goal.current_amount.toString());
                    }
                  }}
                  className="p-2 text-gray-400 hover:text-emerald-500 transition-colors"
                >
                  {isEditing ? <Check size={16} className="text-emerald-500" /> : <Pencil size={14} />}
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-baseline">
                  <div className="flex items-baseline gap-1">
                    {isEditing ? (
                      <input 
                        autoFocus
                        type="number"
                        value={tempAmount}
                        onChange={(e) => setTempAmount(e.target.value)}
                        className="w-20 bg-gray-50 dark:bg-slate-800 border-none rounded-lg px-2 py-1 text-xs font-bold focus:ring-2 focus:ring-emerald-500/20 outline-none"
                      />
                    ) : (
                      <span className="text-sm font-black text-gray-900 dark:text-white">{currencySymbol}{goal.current_amount.toLocaleString()}</span>
                    )}
                    <span className="text-[10px] text-gray-400">/ {currencySymbol}{goal.target_amount.toLocaleString()}</span>
                  </div>
                  <span className="text-[10px] font-black text-gray-500">{progress.toFixed(0)}%</span>
                </div>

                <div className="h-2 w-full bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className={cn("h-full rounded-full transition-all", getColor(goal.type))}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <GoalAchievementModal 
        goal={completedGoal}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currencySymbol={currencySymbol}
        t={t}
        theme={theme}
      />
    </div>
  );
}