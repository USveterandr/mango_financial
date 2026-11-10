import React from 'react';
import { motion } from 'motion/react';
import { Sparkles, ChevronRight, Lock } from 'lucide-react';

interface UpgradePromptProps {
  planName: string;
  planPrice: string;
  theme: any;
  feature?: string;
}

export function UpgradePrompt({ planName, planPrice, theme, feature }: UpgradePromptProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-3"
    >
      <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg">
        <Lock size={14} className="text-amber-600" />
        <span className="text-xs font-semibold text-amber-700">
          {feature ? `Unlock ${feature}` : 'Upgrade for more'}
        </span>
      </div>
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => {
          const pricingModal = document.querySelector('[class*="fixed"]');
          if (pricingModal) {
            (pricingModal as HTMLElement).click();
          }
        }}
        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-xl font-bold text-sm shadow-lg hover:shadow-xl transition-shadow"
      >
        <Sparkles size={16} />
        Upgrade
        <ChevronRight size={16} />
      </motion.button>
    </motion.div>
  );
}
