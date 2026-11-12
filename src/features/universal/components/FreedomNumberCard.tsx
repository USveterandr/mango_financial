import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface FreedomNumberCardProps {
  freedomNumber: number;
  monthlyBurnRate: number;
  currencySymbol?: string;
}

export function FreedomNumberCard({ 
  freedomNumber, 
  monthlyBurnRate,
  currencySymbol = '$'
}: FreedomNumberCardProps) {
  const [displayNumber, setDisplayNumber] = useState(0);
  const hasMounted = useRef(false);
  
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
  
  return (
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
  );
}
