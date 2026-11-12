import React from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, TrendingDown, Clock, ArrowRight } from 'lucide-react';

interface CashflowProphetProps {
  predictedBalance: number;
  isDanger: boolean;
  daysOut: number;
  currencySymbol?: string;
}

export function CashflowProphet({
  predictedBalance,
  isDanger,
  daysOut,
  currencySymbol = '$'
}: CashflowProphetProps) {
  const getStatusConfig = () => {
    if (isDanger) {
      return {
        bg: 'bg-rose-50',
        border: 'border-rose-200',
        icon: AlertTriangle,
        iconBg: 'bg-rose-500',
        iconText: 'text-white',
        title: 'text-rose-700',
        subtitle: 'text-rose-600',
        progressBg: 'bg-rose-200',
        progressFill: 'bg-rose-500',
        badge: 'bg-rose-100 text-rose-700',
        badgeText: 'Danger Zone'
      };
    }
    return {
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      icon: TrendingDown,
      iconBg: 'bg-emerald-500',
      iconText: 'text-white',
      title: 'text-emerald-700',
      subtitle: 'text-emerald-600',
      progressBg: 'bg-emerald-200',
      progressFill: 'bg-emerald-500',
      badge: 'bg-emerald-100 text-emerald-700',
      badgeText: 'On Track'
    };
  };

  const config = getStatusConfig();
  const Icon = config.icon;
  const progressPercent = isDanger ? Math.max(0, (predictedBalance / 1000) * 100) : Math.min(100, (predictedBalance / 5000) * 100);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`rounded-xl sm:rounded-2xl p-3 sm:p-4 lg:p-5 border ${config.bg} ${config.border} h-full overflow-hidden`}
    >
      <div className="flex items-start justify-between mb-2 sm:mb-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className={`w-6 sm:w-8 h-6 sm:h-8 rounded-lg ${config.iconBg} flex items-center justify-center`}>
            <Icon size={14} className={`${config.iconText} sm:size-18`} />
          </div>
          <div>
            <h3 className={`font-bold text-xs sm:text-sm ${config.title}`}>Cashflow Prophet</h3>
            <p className={`text-xs sm:text-sm ${config.subtitle} opacity-80`}>
              {daysOut}-day prediction
            </p>
          </div>
        </div>
        <div className={`px-2 py-1 rounded text-xs sm:text-sm font-bold ${config.badge}`}>
          {config.badgeText}
        </div>
      </div>

      <div className="mb-2 sm:mb-4">
        <div className="flex items-baseline gap-2">
          <span className={`text-xl sm:text-2xl lg:text-3xl font-extrabold ${config.title} numeric-value`}>
            {currencySymbol}{Math.abs(predictedBalance).toLocaleString()}
          </span>
          {isDanger && (
            <span className="text-xs sm:text-sm text-rose-500 font-bold">overdrawn</span>
          )}
        </div>
        <p className={`text-xs sm:text-sm ${config.subtitle} opacity-70`}>
          Predicted in {daysOut} days
        </p>
      </div>

      <div className="space-y-2">
        <div className={`h-2 sm:h-2.5 w-full rounded-full overflow-hidden ${config.progressBg}`}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(Math.abs(progressPercent), 100)}%` }}
            transition={{ duration: 1, delay: 0.2 }}
            className={`h-full ${config.progressFill} rounded-full`}
          />
        </div>
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-1 text-xs sm:text-sm text-gray-500">
            <Clock size={12} />
            <span>{daysOut} days</span>
          </div>
          <ArrowRight size={12} className="text-gray-400" />
        </div>
      </div>
    </motion.div>
  );
}
