import React from 'react';
import { motion } from 'motion/react';
import { Landmark, Wallet, PiggyBank, ArrowRight } from 'lucide-react';

interface TaxVaultCardProps {
  incomeAccumulated: number;
  taxSetAside: number;
  spendableBalance: number;
  taxRate?: number;
  currencySymbol?: string;
}

export function TaxVaultCard({
  incomeAccumulated,
  taxSetAside,
  spendableBalance,
  taxRate = 0.25,
  currencySymbol = '$'
}: TaxVaultCardProps) {
  const progressPercent = taxRate * 100;
  const isPositive = spendableBalance >= 0;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl sm:rounded-2xl p-3 sm:p-4 lg:p-5 text-white shadow-lg h-full overflow-hidden"
    >
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-6 sm:w-8 h-6 sm:h-8 rounded-lg bg-white/20 flex items-center justify-center">
              <Landmark size={14} className="sm:size-18" />
            </div>
            <span className="text-white/90 text-[10px] sm:text-xs font-semibold uppercase tracking-wider">
              Tax Vault
            </span>
          </div>
          <div className="px-2 py-1 rounded bg-white/20 text-[10px] sm:text-xs font-bold">
            {(taxRate * 100).toFixed(0)}% set aside
          </div>
        </div>

        <div className="mb-2 sm:mb-4">
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl lg:text-3xl font-extrabold numeric-value">
              {currencySymbol}{taxSetAside.toLocaleString()}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-white/70">
            reserved for taxes
          </p>
        </div>

        <div className="space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between text-xs sm:text-sm p-2 sm:p-3 bg-white/10 rounded-lg">
            <div className="flex items-center gap-2">
              <Wallet size={12} className="text-white/70" />
              <span className="text-white/90">Income</span>
            </div>
            <span className="font-bold numeric-value">{currencySymbol}{incomeAccumulated.toLocaleString()}</span>
          </div>

          <div className="flex items-center justify-between text-xs sm:text-sm p-2 sm:p-3 bg-white/10 rounded-lg">
            <div className="flex items-center gap-2">
              <PiggyBank size={12} className="text-white/70" />
              <span className="text-white/90">Tax</span>
            </div>
            <span className="font-bold text-amber-200 numeric-value">{currencySymbol}{taxSetAside.toLocaleString()}</span>
          </div>

          <div className="flex items-center justify-between text-xs sm:text-sm p-2 sm:p-3 bg-white/10 rounded-lg">
            <div className="flex items-center gap-2">
              <ArrowRight size={12} className="text-white/70" />
              <span className="text-white/90">Spendable</span>
            </div>
            <span className={`font-bold numeric-value ${isPositive ? 'text-emerald-200' : 'text-rose-300'}`}>
              {currencySymbol}{spendableBalance.toLocaleString()}
            </span>
          </div>
        </div>

        <div className={`h-2 sm:h-2.5 w-full rounded-full overflow-hidden bg-white/20 mt-2 sm:mt-3`}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 1, delay: 0.2 }}
            className="h-full bg-amber-400 rounded-full"
          />
        </div>
      </div>
    </motion.div>
  );
}
