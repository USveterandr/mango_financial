import React from 'react';
import { motion } from 'motion/react';
import { Rocket, AlertTriangle, CheckCircle } from 'lucide-react';

interface RunwayDashboardProps {
  currentCash: number;
  monthlyBurnRate: number;
  currencySymbol?: string;
}

export function RunwayDashboard({
  currentCash,
  monthlyBurnRate,
  currencySymbol = '$'
}: RunwayDashboardProps) {
  const runwayMonths = monthlyBurnRate > 0 
    ? Math.floor(currentCash / monthlyBurnRate) 
    : 999;

  const getStatusConfig = () => {
    if (runwayMonths > 12) {
      return {
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
        icon: CheckCircle,
        iconBg: 'bg-emerald-500',
        iconText: 'text-white',
        title: 'text-emerald-700',
        subtitle: 'text-emerald-600',
        progressBg: 'bg-emerald-200',
        progressFill: 'bg-emerald-500',
        badge: 'bg-emerald-100 text-emerald-700',
        status: 'Healthy'
      };
    }
    if (runwayMonths >= 6) {
      return {
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        icon: Rocket,
        iconBg: 'bg-amber-500',
        iconText: 'text-white',
        title: 'text-amber-700',
        subtitle: 'text-amber-600',
        progressBg: 'bg-amber-200',
        progressFill: 'bg-amber-500',
        badge: 'bg-amber-100 text-amber-700',
        status: 'Caution'
      };
    }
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
      status: 'Critical'
    };
  };

  const config = getStatusConfig();
  const Icon = config.icon;
  const progressPercent = Math.min((runwayMonths / 24) * 100, 100);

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
            <h3 className={`font-bold text-xs sm:text-sm ${config.title}`}>Runway</h3>
            <p className={`text-xs sm:text-sm ${config.subtitle} opacity-80`}>
              Cash burn
            </p>
          </div>
        </div>
        <div className={`px-2 py-1 rounded text-xs sm:text-sm font-bold ${config.badge}`}>
          {config.status}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-2 sm:mb-4">
        <div className="p-2 sm:p-3 bg-white/50 rounded-lg sm:rounded-xl">
          <p className={`text-xs sm:text-sm font-semibold ${config.subtitle} uppercase tracking-wider`}>
            Cash
          </p>
          <p className={`text-lg sm:text-xl lg:text-2xl font-extrabold ${config.title} numeric-value`}>
            {currencySymbol}{currentCash.toLocaleString()}
          </p>
        </div>
        <div className="p-2 sm:p-3 bg-white/50 rounded-lg sm:rounded-xl">
          <p className={`text-xs sm:text-sm font-semibold ${config.subtitle} uppercase tracking-wider`}>
            Burn
          </p>
          <p className={`text-lg sm:text-xl lg:text-2xl font-extrabold ${config.title} numeric-value`}>
            {currencySymbol}{monthlyBurnRate.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Rocket size={14} className={config.subtitle} />
            <span className={`font-semibold text-sm sm:text-base ${config.title}`}>Runway</span>
          </div>
           <span className={`text-lg sm:text-xl lg:text-2xl font-extrabold ${config.title} numeric-value`}>
            {runwayMonths === 999 ? '∞' : runwayMonths}
            <span className="text-xs sm:text-sm font-normal ml-1">mo</span>
          </span>
        </div>

        <div className={`h-2 sm:h-2.5 w-full rounded-full overflow-hidden ${config.progressBg}`}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 1, delay: 0.2 }}
            className={`h-full ${config.progressFill} rounded-full`}
          />
        </div>

        <div className="flex justify-between text-xs sm:text-sm text-gray-500">
          <span>0</span>
          <span className="font-medium">Goal: 12+</span>
          <span>24</span>
        </div>
      </div>
    </motion.div>
  );
}
