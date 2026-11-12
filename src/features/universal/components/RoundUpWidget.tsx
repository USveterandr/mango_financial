import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { PiggyBank, Target, TrendingUp, Settings2 } from 'lucide-react';

interface RoundUpWidgetProps {
  roundUpBalance: number;
  currencySymbol?: string;
  t: any;
  isAutoInvest: boolean;
  onToggleAutoInvest: (value: boolean) => void;
  totalLifetimeSavings: number;
}

export function RoundUpWidget({
  roundUpBalance,
  currencySymbol = '$',
  t,
  isAutoInvest,
  onToggleAutoInvest,
  totalLifetimeSavings
}: RoundUpWidgetProps) {
  const nextGoal = 20;
  const progressPercent = Math.min((roundUpBalance / nextGoal) * 100, 100);
  const amountNeeded = Math.max(0, nextGoal - roundUpBalance);
  const celebrated = useRef(false);

  useEffect(() => {
    if (progressPercent >= 100 && !celebrated.current) {
      celebrated.current = true;
      
      // Trigger micro-investing celebration
      import('canvas-confetti').then((confetti) => {
        confetti.default({
          particleCount: 100,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#8B5CF6', '#D8B4FE', '#ffffff'],
          zIndex: 1000
        });
      }).catch(err => console.log('Confetti load failed', err));
    } else if (progressPercent < 100) {
      celebrated.current = false;
    }
  }, [progressPercent]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl sm:rounded-2xl p-3 sm:p-4 lg:p-5 text-white shadow-lg h-full overflow-hidden"
    >
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-6 sm:w-8 h-6 sm:h-8 rounded-lg bg-white/20 flex items-center justify-center">
              <PiggyBank size={14} className="sm:size-18" />
            </div>
            <span className="text-white/90 text-[10px] sm:text-xs font-semibold uppercase tracking-wider">
              Round-Ups
            </span>
          </div>
          <div className="px-2 py-1 rounded bg-white/20 text-[10px] sm:text-xs font-bold">
            Micro-Investing
          </div>
        </div>

        <div className="mb-2 sm:mb-4">
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl lg:text-3xl font-extrabold numeric-value">
              {currencySymbol}{roundUpBalance.toFixed(2)}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-white/70">
            saved from rounding up
          </p>
        </div>

        <div className="space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <div className="flex items-center gap-2">
              <Target size={12} className="text-white/70" />
              <span className="text-white/80">Next goal</span>
            </div>
            <span className="font-bold numeric-value">{currencySymbol}{nextGoal}</span>
          </div>

          <div className={`h-2 sm:h-2.5 w-full rounded-full overflow-hidden ${progressPercent >= 100 ? 'bg-emerald-300' : 'bg-white/20'}`}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 1, delay: 0.2 }}
              className={`h-full rounded-full ${progressPercent >= 100 ? 'bg-emerald-300' : 'bg-white'}`}
            />
          </div>

          {progressPercent < 100 ? (
            <div className="flex items-center justify-between text-xs sm:text-sm text-white/60">
              <span>{amountNeeded.toFixed(2)} more</span>
              <span>{progressPercent.toFixed(0)}%</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 py-2 sm:py-3 bg-emerald-400/30 rounded-lg">
              <TrendingUp size={14} className="text-emerald-200" />
              <span className="text-xs sm:text-sm font-bold text-emerald-100">
                Ready to invest!
              </span>
            </div>
          )}

          {/* Auto-Invest Toggle */}
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings2 size={12} className="text-white/60" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                {t.autoInvest}
              </span>
            </div>
            <button
              onClick={() => onToggleAutoInvest(!isAutoInvest)}
              className={`w-8 h-5 rounded-full relative transition-colors duration-200 focus:outline-none ${
                isAutoInvest ? 'bg-emerald-400' : 'bg-white/20'
              }`}
            >
              <motion.div
                animate={{ x: isAutoInvest ? 14 : 2 }}
                initial={false}
                className="absolute top-1 w-3 h-3 bg-white rounded-full shadow-sm"
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
              />
            </button>
          </div>
          <p className="text-[9px] text-white/50 italic leading-tight">{t.autoInvestDesc}</p>

          {/* Total Lifetime Savings Stat */}
          <div className="mt-2 pt-2 border-t border-white/5 flex items-center justify-between opacity-80">
            <span className="text-[9px] font-medium uppercase tracking-tight text-white/60">
              {t.lifetimeSavings}
            </span>
            <span className="text-xs font-bold numeric-value">
              {currencySymbol}{totalLifetimeSavings.toFixed(2)}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
