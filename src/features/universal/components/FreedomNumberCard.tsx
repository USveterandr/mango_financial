import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { TrendingUp, TrendingDown, Minus, Trophy, X } from 'lucide-react';
import {
  getFreedomLevel,
  isLevelCelebrated,
  markLevelCelebrated,
} from '../../../lib/gamification';

interface FreedomNumberCardProps {
  freedomNumber: number;
  monthlyBurnRate: number;
  currencySymbol?: string;
  /** Owner of the card — used to remember which levels were already celebrated. */
  userId?: string | null;
  t?: any;
}

export function FreedomNumberCard({ 
  freedomNumber, 
  monthlyBurnRate,
  currencySymbol = '$',
  userId = null,
  t = {},
}: FreedomNumberCardProps) {
  const [displayNumber, setDisplayNumber] = useState(0);
  const [showCelebration, setShowCelebration] = useState(false);
  const hasMounted = useRef(false);
  const g = t?.gamification ?? {};
  const level = useMemo(() => getFreedomLevel(freedomNumber), [freedomNumber]);
  
  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      setDisplayNumber(freedomNumber);
      return;
    }
    
    const duration = 1000;
    const startTime = Date.now();
    const startValue = displayNumber;
    const diff = freedomNumber - startValue;
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayNumber(Math.round(startValue + diff * eased));
      
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    
    requestAnimationFrame(animate);
  }, [freedomNumber]);
  
  // Celebrate crossing a level threshold (1, 3, 6, 12 months) — once per
  // level per user, persisted in localStorage so it never repeats.
  useEffect(() => {
    if (!userId || level.currentThreshold <= 0) return;
    if (isLevelCelebrated(userId, level.currentThreshold)) return;
    if (markLevelCelebrated(userId, level.currentThreshold)) {
      setShowCelebration(true);
    }
  }, [userId, level.currentThreshold]);
  
  const getStatusColor = () => {
    if (freedomNumber > 12) return { bg: 'bg-emerald-500', text: 'text-emerald-600', ring: 'ring-emerald-500' };
    if (freedomNumber >= 6) return { bg: 'bg-amber-500', text: 'text-amber-600', ring: 'ring-amber-500' };
    return { bg: 'bg-rose-500', text: 'text-rose-600', ring: 'ring-rose-500' };
  };
  
  const getTrendIcon = () => {
    if (freedomNumber > 12) return <TrendingUp size={20} className="text-white" />;
    if (freedomNumber >= 6) return <Minus size={20} className="text-white" />;
    return <TrendingDown size={20} className="text-white" />;
  };
  
  const getStatusLabel = () => {
    if (freedomNumber > 12) return 'Healthy';
    if (freedomNumber >= 6) return 'Caution';
    return 'Critical';
  };
  
  const colors = getStatusColor();
  const progressPercent = Math.min((freedomNumber / 24) * 100, 100);
  const levelLabel = level.level > 0
    ? (typeof g.levelLabel === 'function'
        ? g.levelLabel(level.level, level.currentThreshold)
        : `Level ${level.level} — ${level.currentThreshold} months safe`)
    : (g.levelStarting ?? 'Level 0 — building your first month');
  const nextLine = level.nextThreshold !== null
    ? (typeof g.levelNext === 'function'
        ? g.levelNext(level.nextThreshold, Number(level.monthsToNext.toFixed(1)))
        : `Next: ${level.nextThreshold} months, ${level.monthsToNext.toFixed(1)} to go`)
    : (g.levelMaxed ?? 'Top level — 12 months safe');
  
  return (
    <>
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`relative overflow-hidden rounded-xl sm:rounded-2xl p-3 sm:p-4 lg:p-5 ${colors.bg} shadow-lg h-full`}
    >
      <div className="absolute -right-4 sm:-right-6 -bottom-4 sm:-bottom-6 opacity-10">
        <div className="w-32 sm:w-40 h-32 sm:h-40 rounded-full bg-white" />
      </div>
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-6 sm:w-8 h-6 sm:h-8 rounded-lg bg-white/20 flex items-center justify-center">
              {getTrendIcon()}
            </div>
            <span className="text-white/90 text-[10px] sm:text-xs font-semibold uppercase tracking-wider">
              Freedom Number
            </span>
          </div>
          <div className={`px-2 py-1 rounded text-[10px] sm:text-xs font-bold text-white ring-2 ring-white/30 ${colors.bg}`}>
            {getStatusLabel()}
          </div>
        </div>
        
        <div className="flex items-baseline gap-2 mb-2 sm:mb-4">
          <AnimatePresence mode="wait">
            <motion.span 
              key={displayNumber}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white numeric-value"
            >
              {displayNumber}
            </motion.span>
          </AnimatePresence>
          <span className="text-sm sm:text-base text-white/80 font-medium">months</span>
        </div>

        <div className="mb-2 sm:mb-3">
          <p className="text-xs sm:text-sm font-bold text-white">{levelLabel}</p>
          <p className="text-xs sm:text-sm text-white/70">{nextLine}</p>
        </div>
        
        <div className="space-y-2 sm:space-y-3">
          <div className="flex justify-between text-xs sm:text-sm text-white/80">
            <span>Burn rate</span>
            <span className="font-bold text-white numeric-value">{currencySymbol}{monthlyBurnRate.toLocaleString()}/mo</span>
          </div>
          
          <div className="h-2 sm:h-2.5 w-full bg-white/20 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 1, delay: 0.2, ease: 'easeOut' }}
              className="h-full bg-white rounded-full"
            />
          </div>
          
          <div className="flex justify-between text-xs sm:text-sm text-white/60">
            <span>Goal: 24 mo</span>
            <span>{progressPercent.toFixed(0)}%</span>
          </div>
        </div>
      </div>
    </motion.div>

    <LevelCelebrationModal
      isOpen={showCelebration}
      onClose={() => setShowCelebration(false)}
      level={level.level}
      months={level.currentThreshold}
      t={t}
    />
    </>
  );
}

/**
 * Level-up celebration. Reuses the GoalAchievementModal visual pattern
 * (trophy, glow, spring-in card) but is its own modal because that modal
 * renders a currency amount, which is wrong for a Freedom Number level
 * measured in months.
 */
function LevelCelebrationModal({ isOpen, onClose, level, months, t }: {
  isOpen: boolean;
  onClose: () => void;
  level: number;
  months: number;
  t: any;
}) {
  const g = t?.gamification ?? {};
  const desc = typeof g.levelCelebrationDesc === 'function'
    ? g.levelCelebrationDesc(level, months)
    : `Your Freedom Number hit ${months} months. That's Level ${level} — steady work, one month at a time.`;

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
              <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
                <div className="absolute -top-10 -left-10 w-40 h-40 bg-amber-400 rounded-full blur-3xl" />
                <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-emerald-400 rounded-full blur-3xl" />
              </div>

              <button
                onClick={onClose}
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors z-20"
                aria-label="Close"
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
                  {g.levelCelebrationTitle ?? 'You reached a new level!'}
                </h3>
                <p className="text-gray-500 dark:text-gray-400 text-sm px-4 leading-relaxed">
                  {desc}
                </p>
              </div>

              <div className="bg-gray-50 dark:bg-slate-800/50 rounded-2xl p-4 flex items-center justify-between mx-4 border border-gray-100 dark:border-slate-800 relative z-10">
                <div className="text-left">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    {typeof g.levelLabel === 'function'
                      ? g.levelLabel(level, months)
                      : `Level ${level} — ${months} months safe`}
                  </p>
                  <p className="text-xl font-black text-gray-900 dark:text-white">
                    {months} {months === 1 ? 'month' : 'months'}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                  <TrendingUp size={20} />
                </div>
              </div>

              <div className="flex flex-col gap-3 px-4 pt-2 relative z-10">
                <button
                  onClick={onClose}
                  className="w-full py-4 bg-emerald-600 text-white font-black rounded-2xl shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
                >
                  {g.keepGoing ?? 'Keep going'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
