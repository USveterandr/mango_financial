import React from 'react';
import { motion } from 'motion/react';
import { Users, Target, TrendingUp, Gift, ChevronRight, Check } from 'lucide-react';

interface FamilyHarmonyHubProps {
  totalBalance: number;
  monthlyBurnRate: number;
  currencySymbol: string;
  familyMembers?: number;
}

export function FamilyHarmonyHub({
  totalBalance,
  monthlyBurnRate,
  currencySymbol,
  familyMembers = 4,
}: FamilyHarmonyHubProps) {
  const familySavingsGoal = 5000;
  const progressPercent = Math.min((totalBalance / familySavingsGoal) * 100, 100);
  
  const weeklyGoals = [
    { id: 1, name: 'Save $50', progress: Math.min(totalBalance / 50, 100), completed: totalBalance >= 50 },
    { id: 2, name: 'No impulse buys', progress: 65, completed: false },
    { id: 3, name: 'Meal prep 3x', progress: 80, completed: false },
  ];

  return (
    <div className="space-y-4 sm:space-y-6 h-full">
      {/* Family Summary */}
      <div className="bg-gradient-to-br from-pink-50 to-rose-50 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-pink-100">
        <div className="flex items-center justify-between mb-4 sm:mb-6">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-xl bg-pink-500 flex items-center justify-center">
              <Users size={20} className="text-white" />
            </div>
            <div>
              <h4 className="font-bold text-sm sm:text-lg text-pink-900">Family Budget</h4>
              <p className="text-xs sm:text-sm text-pink-600">{familyMembers} members</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-lg sm:text-2xl font-bold text-pink-700">{currencySymbol}{totalBalance.toLocaleString()}</p>
            <p className="text-[10px] sm:text-xs text-pink-500">Family Pool</p>
          </div>
        </div>

        {/* Family Savings Goal */}
        <div className="bg-white/70 rounded-xl sm:rounded-2xl p-3 sm:p-4 mb-3 sm:mb-4">
          <div className="flex items-center justify-between mb-1 sm:mb-2">
            <div className="flex items-center gap-1 sm:gap-2">
              <Target size={16} className="text-pink-600" />
              <span className="font-semibold text-pink-900 text-xs sm:text-sm">Savings Goal</span>
            </div>
            <span className="text-xs sm:text-sm font-bold text-pink-600">{progressPercent.toFixed(0)}%</span>
          </div>
          <div className="h-2 sm:h-3 w-full bg-pink-100 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 1, delay: 0.2 }}
              className="h-full bg-gradient-to-r from-pink-400 to-rose-500 rounded-full"
            />
          </div>
          <div className="flex justify-between mt-1 sm:mt-2 text-[10px] sm:text-xs text-pink-600">
            <span>{currencySymbol}{totalBalance.toLocaleString()} saved</span>
            <span>Goal: {currencySymbol}{familySavingsGoal.toLocaleString()}</span>
          </div>
        </div>

        {/* Weekly Family Goals */}
        <div className="space-y-2 sm:space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp size={14} className="text-pink-600" />
            <span className="font-semibold text-pink-900 text-xs sm:text-sm">This Week&apos;s Goals</span>
          </div>
          {weeklyGoals.map((goal) => (
            <div key={goal.id} className="flex items-center justify-between bg-white/70 rounded-xl p-2 sm:p-3">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center ${goal.completed ? 'bg-emerald-500' : 'bg-pink-200'}`}>
                  {goal.completed ? <Check size={12} className="text-white" /> : <span className="text-[10px] sm:text-xs font-bold text-pink-600">{goal.id}</span>}
                </div>
                <span className={`font-medium text-xs sm:text-sm ${goal.completed ? 'text-emerald-700 line-through' : 'text-pink-700'}`}>
                  {goal.name}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-16 sm:w-20 h-1.5 sm:h-2 bg-pink-100 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full ${goal.completed ? 'bg-emerald-400' : 'bg-pink-400'}`}
                    style={{ width: `${goal.progress}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* family Quick Actions */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="flex items-center justify-between bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-pink-100 shadow-sm"
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-8 sm:w-10 h-8 sm:h-10 rounded-xl bg-pink-100 flex items-center justify-center">
              <Gift size={18} className="text-pink-600" />
            </div>
            <div className="text-left">
              <p className="font-bold text-pink-900 text-xs sm:text-sm">Allowance</p>
              <p className="text-[10px] sm:text-xs text-pink-500">Manage chores</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-pink-400" />
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="flex items-center justify-between bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-pink-100 shadow-sm"
        >
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-8 sm:w-10 h-8 sm:h-10 rounded-xl bg-pink-100 flex items-center justify-center">
              <Users size={18} className="text-pink-600" />
            </div>
            <div className="text-left">
              <p className="font-bold text-pink-900 text-xs sm:text-sm">Invite</p>
              <p className="text-[10px] sm:text-xs text-pink-500">Add family</p>
            </div>
          </div>
          <ChevronRight size={16} className="text-pink-400" />
        </motion.button>
      </div>
    </div>
  );
}
