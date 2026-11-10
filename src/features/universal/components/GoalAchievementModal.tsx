import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, X, Share2, TrendingUp } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Goal } from './FinancialGoals';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface GoalAchievementModalProps {
  goal: Goal | null;
  isOpen: boolean;
  onClose: () => void;
  currencySymbol: string;
  t: any;
  theme: any;
}

export function GoalAchievementModal({ goal, isOpen, onClose, currencySymbol, t, theme }: GoalAchievementModalProps) {
  if (!goal) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-sm overflow-hidden border border-gray-100 dark:border-slate-800"
          >
            <div className="p-8 text-center space-y-6 relative overflow-hidden">
              {/* Background Glow */}
              <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
                <div className="absolute -top-10 -left-10 w-40 h-40 bg-amber-400 rounded-full blur-3xl" />
                <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-emerald-400 rounded-full blur-3xl" />
              </div>

              <button 
                onClick={onClose}
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors z-20"
              >
                <X size={20} />
              </button>

              <div className="relative inline-block">
                <div className="w-20 h-20 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mx-auto ring-8 ring-amber-50 dark:ring-amber-900/10">
                  <Trophy size={40} className="text-amber-500" />
                </div>
                <motion.div 
                  animate={{ scale: [1, 1.2, 1], rotate: [0, 10, -10, 0] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className="absolute -top-2 -right-2 text-2xl"
                >
                  ✨
                </motion.div>
              </div>

              <div className="space-y-2 relative z-10">
                <h3 className="text-2xl font-black text-gray-900 dark:text-white">
                  {t.goalReached}
                </h3>
                <p className="text-gray-500 dark:text-gray-400 text-sm px-4 leading-relaxed">
                  {t.goalReachedDesc(goal.name)}
                </p>
              </div>

              <div className="bg-gray-50 dark:bg-slate-800/50 rounded-2xl p-4 flex items-center justify-between mx-4 border border-gray-100 dark:border-slate-800 relative z-10">
                <div className="text-left">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Reached</p>
                  <p className="text-xl font-black text-gray-900 dark:text-white">
                    {currencySymbol}{goal.target_amount.toLocaleString()}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                  <TrendingUp size={20} />
                </div>
              </div>

              <div className="flex flex-col gap-3 px-4 pt-2 relative z-10">
                <button className={cn("w-full py-4 text-white font-black rounded-2xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2", theme.primary, theme.shadow)}>
                  <Share2 size={18} />
                  {t.shareAchievement}
                </button>
                <button onClick={onClose} className="w-full py-2 text-gray-500 dark:text-gray-400 font-bold hover:text-gray-700 dark:hover:text-gray-200 transition-colors text-sm">
                  {t.keepSaving}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}