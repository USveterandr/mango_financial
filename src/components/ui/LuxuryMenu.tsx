import { COMING_2027_FEATURES } from '../ComingIn2027';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  User, 
  Settings, 
  CreditCard, 
  HelpCircle, 
  LogOut,
  ChevronRight,
  Crown,
  Sparkles,
  PieChart,
  Receipt,
  Users,
  FileText,
  Calculator,
  TrendingUp,
  Target,
  PiggyBank,
  Landmark,
  BarChart3,
  Zap,
  Shield,
  Briefcase,
  Phone,
  Mail,
  ExternalLink,
  Check,
  Globe,
} from 'lucide-react';
import { ProfileAvatarUpload } from '../settings/ProfileAvatarUpload';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getPlanConfig, canUseFeature } from '../../config/plans';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface LuxuryMenuProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  userProfile: any;
  onOpenPricing: () => void;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
  onNavigate: (tab: 'dashboard' | 'employees' | 'invoices' | 'payroll') => void;
  onOpenFeature: (feature: 'freedomNumber' | 'taxVault' | 'roundUps' | 'cashflowProphet' | 'familyHub' | 'invoices' | 'taxReports' | 'payroll' | 'vendorNegotiator' | 'departmentalBuckets' | 'receiptScanner' | 'fridayMeeting' | 'apiAccess' | 'dedicatedManager' | 'whiteLabel' | 'prioritySupport') => void;
  activeTab: string;
  onLockedFeature?: (feature: string, planRequired?: string) => void;
  avatarUrl?: string | null;
  onAvatarClick?: () => void;
  onAvatarUpdated?: (url: string | null) => void;
  onOpenPreferences?: () => void;
  onSignOut?: () => void;
}

interface MenuItemProps {
  icon: React.ElementType;
  label: string;
  description?: string;
  badge?: string;
  badgeColor?: string;
  onClick?: () => void;
  isNew?: boolean;
  isDisabled?: boolean;
  locked?: boolean;
  planRequired?: string;
}

function MenuItem({ icon: Icon, label, description, badge, badgeColor = 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300', onClick, isNew, locked, planRequired }: MenuItemProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-4 p-4 rounded-2xl transition-all duration-200 min-h-[44px]",
        locked 
          ? "opacity-50 hover:opacity-70" 
          : "hover:bg-gradient-to-r hover:from-amber-50/50 hover:to-orange-50/50 dark:hover:from-slate-800/70 dark:hover:to-slate-800/50 active:scale-[0.98]"
      )}
    >
      <div className={cn(
        "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
        locked ? "bg-gray-100 dark:bg-slate-800" : "bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/40 dark:to-orange-900/40"
      )}>
        <Icon size={20} className={locked ? "text-gray-400 dark:text-slate-500" : "text-amber-600 dark:text-amber-400"} />
      </div>
      <div className="flex-1 text-left">
        <div className="flex items-center gap-2">
          <span className={cn(
            "font-semibold",
            locked ? "text-gray-400 dark:text-slate-500" : "text-gray-900 dark:text-slate-100"
          )}>
            {label}
          </span>
          {isNew && (
            <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold rounded-full uppercase tracking-wide">
              New
            </span>
          )}
          {locked && planRequired && (
            <span className="px-2 py-0.5 bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400 text-[10px] font-medium rounded-full">
              {planRequired}
            </span>
          )}
        </div>
        {description && (
          <p className={cn(
            "text-sm mt-0.5",
            locked ? "text-gray-300 dark:text-slate-600" : "text-gray-500 dark:text-slate-400"
          )}>
            {description}
          </p>
        )}
      </div>
      {badge && (
        <span className={cn("px-2.5 py-1 text-xs font-bold rounded-full", badgeColor)}>
          {badge}
        </span>
      )}
      {!locked && <ChevronRight size={18} className="text-gray-300 dark:text-slate-600" />}
    </button>
  );
}

function PlanBadge({ plan }: { plan: string }) {
  const colors: Record<string, string> = {
    free: 'bg-gray-100 text-gray-600',
    'early-bird': 'bg-amber-100 text-amber-700',
    solo: 'bg-amber-100 text-amber-700',
    family: 'bg-orange-100 text-orange-700',
    startup: 'bg-red-100 text-red-700',
    enterprise: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
  };
  
  const labels: Record<string, string> = {
    free: 'Free',
    'early-bird': 'Early Bird',
    solo: 'Solo',
    family: 'Family',
    startup: 'Startup',
    enterprise: 'Enterprise',
  };
  
  return (
    <span className={cn("px-3 py-1 text-xs font-bold rounded-full uppercase tracking-wider", colors[plan] || colors.free)}>
      {labels[plan] || plan}
    </span>
  );
}

export function LuxuryMenu({ 
  isOpen, 
  onClose, 
  user, 
  userProfile, 
  onOpenPricing, 
  onOpenHelp,
  onOpenSettings,
  onNavigate,
  onOpenFeature,
  activeTab,
  onLockedFeature,
  avatarUrl,
  onAvatarClick,
  onAvatarUpdated,
  onOpenPreferences,
  onSignOut
}: LuxuryMenuProps) {
  const [activeSection, setActiveSection] = useState<'main' | 'features' | 'settings'>('main');
  const plan = getPlanConfig(userProfile?.subscription || 'free');
  
  const usagePercent = plan.maxTransactions === -1 
    ? 0 
    : Math.min(100, ((userProfile?.transactionCount || 0) / plan.maxTransactions) * 100);
  
  const scanUsagePercent = plan.maxReceiptScansPerMonth === -1 
    ? 0 
    : Math.min(100, ((userProfile?.scanCount || 0) / plan.maxReceiptScansPerMonth) * 100);

  useEffect(() => {
    if (isOpen) {
      setActiveSection('main');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // A locked item explains that it needs a paid plan instead of doing nothing
  const handleLocked = (label: string, planRequired?: string) => {
    onClose();
    if (onLockedFeature) onLockedFeature(label, planRequired);
    else onOpenPricing();
  };

  const handleNavigate = (tab: 'dashboard' | 'employees' | 'invoices' | 'payroll') => {
    onNavigate(tab);
    onClose();
  };

  const freeFeatures = [
    { icon: PieChart, label: 'Budget Tracking', description: 'Track spending with visual progress bars' },
    { icon: BarChart3, label: 'Dashboard Overview', description: 'Real-time financial snapshot' },
    { icon: Sparkles, label: 'AI Insights', description: 'Get personalized financial advice', limited: true },
  ];

  const allFeatures = [
    { 
      icon: Target, 
      label: 'Freedom Number', 
      description: 'Calculate your financial independence runway',
      plan: 'solo',
      has: plan.id === 'solo' || plan.id === 'early-bird' || plan.id === 'family' || plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'freedomNumber' as const
    },
    { 
      icon: Landmark, 
      label: 'Tax Vault', 
      description: 'See 25% of your income set aside for taxes',
      plan: 'solo',
      has: plan.id === 'solo' || plan.id === 'early-bird' || plan.id === 'family' || plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'taxVault' as const
    },
    { 
      icon: PiggyBank, 
      label: 'Round-Ups', 
      description: 'Round purchases up into savings',
      plan: 'solo',
      has: plan.id === 'solo' || plan.id === 'early-bird' || plan.id === 'family' || plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'roundUps' as const
    },
    { 
      icon: TrendingUp, 
      label: 'Cashflow Prophet', 
      description: '14-day future balance prediction',
      plan: 'solo',
      has: plan.id === 'solo' || plan.id === 'early-bird' || plan.id === 'family' || plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'cashflowProphet' as const
    },
    { 
      icon: Users, 
      label: 'Family Harmony Hub', 
      description: 'Shared budgeting for households',
      plan: 'family',
      has: plan.id === 'family' || plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'familyHub' as const
    },
    { 
      icon: Receipt, 
      label: 'Invoice Management', 
      description: 'Create and send professional invoices',
      plan: 'startup',
      has: plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'invoices' as const
    },
    { 
      icon: FileText, 
      label: 'Tax Reports', 
      description: 'Year-to-date tax summaries & 1099s',
      plan: 'startup',
      has: plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'taxReports' as const
    },
    { 
      icon: Calculator, 
      label: 'Payroll summaries', 
      description: 'Totals for your team',
      plan: 'startup',
      has: plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'payroll' as const
    },
    { 
      icon: Shield, 
      label: 'Priority Support', 
      description: 'Get help from our dedicated team',
      plan: 'family',
      has: plan.id === 'family' || plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'prioritySupport' as const
    },
    { 
      icon: Zap, 
      label: 'API Access', 
      description: 'Build custom integrations',
      plan: 'startup',
      has: plan.id === 'startup' || plan.id === 'enterprise',
      featureKey: 'apiAccess' as const
    },
    { 
      icon: Crown, 
      label: 'Dedicated Manager', 
      description: 'Personal account manager assigned',
      plan: 'enterprise',
      has: plan.id === 'enterprise',
      featureKey: 'dedicatedManager' as const
    },
    { 
      icon: Briefcase, 
      label: 'White-Labeling', 
      description: 'Custom branding for your business',
      plan: 'enterprise',
      has: plan.id === 'enterprise',
      featureKey: 'whiteLabel' as const
    },
  ];

  const mainMenuItems = [
    { icon: BarChart3, label: 'Dashboard', description: 'Your financial overview', onClick: () => handleNavigate('dashboard'), active: activeTab === 'dashboard' },
    { icon: PieChart, label: 'Budgets', description: 'Track spending by category', onClick: () => { handleNavigate('dashboard'); setTimeout(() => document.getElementById('tutorial-budget')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150); } },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            onClick={onClose}
          />
          
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-gradient-to-b from-white via-white to-amber-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 z-[110] shadow-2xl overflow-hidden flex flex-col"
            style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            {/* Header */}
            <div className="relative p-6 bg-gradient-to-r from-amber-50 via-white to-orange-50 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/80 border-b border-amber-100/50 dark:border-slate-800">
              <button
                onClick={onClose}
                aria-label="Close menu"
                className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/80 dark:bg-slate-800/90 backdrop-blur-sm flex items-center justify-center text-gray-500 dark:text-slate-300 hover:text-gray-700 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 transition-all shadow-lg"
              >
                <X size={20} />
              </button>
              
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={onAvatarClick}
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-400 to-amber-500 flex items-center justify-center shadow-xl ring-4 ring-amber-100 dark:ring-amber-900/40 hover:ring-amber-200 transition-all"
                  title="Change profile photo"
                  aria-label="Change profile photo"
                >
                  {avatarUrl ? (
                    <img 
                      src={avatarUrl} 
                      alt=""
                      className="w-full h-full rounded-2xl object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <User size={28} className="text-white" />
                  )}
                </button>
                <div>
                  <p className="font-bold text-gray-900 dark:text-white text-lg">
                    {user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Welcome'}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-slate-400 truncate max-w-[180px]">{user?.email}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <PlanBadge plan={userProfile?.subscription || 'free'} />
                    {userProfile?.profession && (
                      <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
                        {userProfile.profession}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Plan upgrade prompt for free users */}
              {(userProfile?.subscription === 'free' || !userProfile?.subscription) && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 p-4 bg-gradient-to-r from-amber-500/10 to-orange-500/10 rounded-2xl border border-amber-200/50"
                >
                  <p className="text-sm font-semibold text-amber-800">Upgrade your experience</p>
                  <p className="text-xs text-amber-600 mt-1">Unlock Freedom Number, Tax Vault, and more</p>
                  <button
                    onClick={() => { onClose(); onOpenPricing(); }}
                    className="mt-3 w-full py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-sm rounded-xl shadow-lg hover:shadow-xl transition-all"
                  >
                    View Plans
                  </button>
                </motion.div>
              )}
            </div>

            {/* Usage Stats */}
            {plan.maxTransactions !== -1 && (
              <div className="px-6 py-4 bg-white/50 dark:bg-slate-900/50 border-b border-gray-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Monthly Usage</span>
                  <span className="text-xs font-bold text-gray-700 dark:text-slate-200 tabular-nums">{Math.round(usagePercent)}%</span>
                </div>
                <div className="h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${usagePercent}%` }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                    className="h-full bg-gradient-to-r from-amber-400 to-orange-500 rounded-full"
                  />
                </div>
                <p className="text-xs text-gray-400 dark:text-slate-500 mt-1.5 tabular-nums">
                  {userProfile?.transactionCount || 0} / {plan.maxTransactions} transactions
                </p>
              </div>
            )}

            {/* Navigation */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              <div className="p-4 space-y-2">
                {/* Main Menu */}
                <div className="space-y-1">
                  {activeSection === 'main' && mainMenuItems.map((item, index) => (
                    <motion.div
                      key={item.label}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <MenuItem
                        icon={item.icon}
                        label={item.label}
                        description={item.description}
                        onClick={item.onClick}
                      />
                    </motion.div>
                  ))}
                </div>

                {/* Features Section */}
                {activeSection === 'features' && (
                  <div className="space-y-1">
                    <button
                      onClick={() => setActiveSection('main')}
                      className="flex items-center gap-2 text-sm font-semibold text-gray-500 mb-3 px-2"
                    >
                      <ChevronRight size={16} className="rotate-180" />
                      Back to Menu
                    </button>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-2 mb-3">Your Plan Features</p>
                    {allFeatures.filter((f) => !COMING_2027_FEATURES.has(f.featureKey)).map((feature, index) => {
                      const isLocked = !feature.has;
                      return (
                        <motion.div
                          key={feature.label}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.03 }}
                        >
                          <MenuItem
                            icon={feature.icon}
                            label={feature.label}
                            description={feature.description}
                            locked={isLocked}
                            planRequired={isLocked ? `${feature.plan}+` : undefined}
                            onClick={isLocked ? () => handleLocked(feature.label, feature.plan) : () => { onClose(); onOpenFeature(feature.featureKey); }}
                          />
                        </motion.div>
                      );
                    })}
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider px-2 mt-6 mb-2">Coming in 2027</p>
                    {allFeatures.filter((f) => COMING_2027_FEATURES.has(f.featureKey) && f.featureKey !== 'roundUps').map((feature) => (
                      <div key={feature.label} className="flex items-center gap-3 px-3 py-2.5 opacity-60" aria-disabled="true">
                        <feature.icon size={18} className="text-gray-400 shrink-0" />
                        <span className="flex-1 text-sm text-gray-600 dark:text-slate-300">{feature.label}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-slate-800 text-gray-500">2027</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Settings Section */}
                {activeSection === 'settings' && (
                  <div className="space-y-4">
                    <button
                      onClick={() => setActiveSection('main')}
                      className="flex items-center gap-2 text-sm font-semibold text-gray-500 mb-3 px-2"
                    >
                      <ChevronRight size={16} className="rotate-180" />
                      Back to Menu
                    </button>
                    
                    {/* Profile Avatar Upload */}
                    <div className="px-2 pb-4 border-b border-gray-100">
                      <ProfileAvatarUpload 
                        userId={user?.id || ''} 
                        userEmail={user?.email}
                        currentAvatarUrl={avatarUrl}
                        onAvatarUpdated={onAvatarUpdated}
                      />
                    </div>
                    
                    <div className="space-y-1">
                      <MenuItem
                        icon={Globe}
                        label="Profile & Preferences"
                        description="Profession, currency, language & appearance"
                        onClick={() => onOpenPreferences?.()}
                      />
                      <MenuItem
                        icon={Settings}
                        label="Account Settings"
                        description="Manage your profile and preferences"
                        onClick={() => { onClose(); onOpenSettings(); }}
                      />
                      <MenuItem
                        icon={CreditCard}
                        label="Subscription"
                        description={plan.id === 'free' ? 'Current plan: Free' : `Current plan: ${plan.id}`}
                        onClick={() => { onClose(); onOpenPricing(); }}
                        badge={plan.id !== 'free' ? 'Active' : undefined}
                        badgeColor="bg-emerald-100 text-emerald-700"
                      />
                      <MenuItem
                        icon={HelpCircle}
                        label="Help Center"
                        description="Guides, tutorials, and support"
                        onClick={() => { onClose(); onOpenHelp(); }}
                      />
                      <MenuItem
                        icon={Sparkles}
                        label="What's New"
                        description="See the latest features"
                        isNew
                        onClick={() => { onClose(); onOpenHelp(); }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-gray-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/80">
              {/* Section Switcher */}
              <div className="flex gap-2 mb-4">
                <button
                  onClick={() => setActiveSection('features')}
                  className={cn(
                    "flex-1 min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-semibold transition-all",
                    activeSection === 'features'
                      ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg"
                      : "bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700"
                  )}
                >
                  Features
                </button>
                <button
                  onClick={() => setActiveSection('settings')}
                  className={cn(
                    "flex-1 min-h-[44px] py-2.5 px-4 rounded-xl text-sm font-semibold transition-all",
                    activeSection === 'settings'
                      ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg"
                      : "bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700"
                  )}
                >
                  Settings
                </button>
              </div>

              {/* Quick Actions */}
              <div className="flex gap-3">
                <a
                  href="mailto:isaac@isaac-trinidad.com"
                  className="flex-1 min-h-[44px] flex items-center justify-center gap-2 py-3 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 rounded-xl text-gray-700 dark:text-slate-200 font-semibold text-sm transition-all"
                >
                  <Mail size={16} />
                  Support
                </a>
                <button
                  onClick={() => {
                    onClose();
                    onSignOut?.();
                  }}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-red-500 to-rose-500 hover:from-red-600 hover:to-rose-600 rounded-xl text-white font-semibold text-sm transition-all shadow-lg"
                >
                  <LogOut size={16} />
                  Sign Out
                </button>
              </div>
            </div>

            {/* Decorative Elements */}
            <div className="absolute top-0 left-0 w-64 h-64 bg-gradient-to-br from-amber-200/20 to-transparent rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-48 h-48 bg-gradient-to-tl from-orange-200/20 to-transparent rounded-full translate-x-1/2 translate-y-1/2 pointer-events-none" />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
