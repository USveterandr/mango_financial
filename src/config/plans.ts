// Subscription plan configuration
// Defines limits and features for each tier

export type PlanId = 'free' | 'early-bird' | 'solo' | 'family' | 'startup' | 'enterprise';

export interface PlanConfig {
  id: PlanId;
  maxTransactions: number;
  maxCategories: number;
  maxReceiptScansPerMonth: number;
  maxAiInsightsPerMonth: number;
  aiTier: 'basic' | 'advanced' | 'business' | 'custom';
  maxUsers: number;
  maxBankAccounts: number;
  hasSharedBudgets: boolean;
  hasTaxReports: boolean;
  hasTaxVault: boolean;
  hasFamilyHub: boolean;
  hasApiAccess: boolean;
  hasPrioritySupport: boolean;
  hasInvoicing: boolean;
  maxInvoicesPerMonth: number;
  hasDedicatedManager: boolean;
  hasSLA: boolean;
  hasWhiteLabel: boolean;
  stripePriceIdEnvVar: string;
}

export const PLAN_CONFIGS: Record<PlanId, PlanConfig> = {
  'free': {
    id: 'free',
    maxTransactions: 50,
    maxCategories: 6,
    maxReceiptScansPerMonth: 2,
    maxAiInsightsPerMonth: 5,
    aiTier: 'basic',
    maxUsers: 1,
    maxBankAccounts: 2,
    hasSharedBudgets: false,
    hasTaxReports: false,
    hasTaxVault: false,
    hasFamilyHub: false,
    hasApiAccess: false,
    hasPrioritySupport: false,
    hasInvoicing: false,
    maxInvoicesPerMonth: 0,
    hasDedicatedManager: false,
    hasSLA: false,
    hasWhiteLabel: false,
    stripePriceIdEnvVar: '',
  },
  'early-bird': {
    id: 'early-bird',
    maxTransactions: 500,
    maxCategories: 15,
    maxReceiptScansPerMonth: 30,
    maxAiInsightsPerMonth: 50,
    aiTier: 'advanced',
    maxUsers: 1,
    maxBankAccounts: 5,
    hasSharedBudgets: false,
    hasTaxReports: false,
    hasTaxVault: true,
    hasFamilyHub: false,
    hasApiAccess: false,
    hasPrioritySupport: false,
    hasInvoicing: false,
    maxInvoicesPerMonth: 0,
    hasDedicatedManager: false,
    hasSLA: false,
    hasWhiteLabel: false,
    stripePriceIdEnvVar: '',
  },
  'solo': {
    id: 'solo',
    maxTransactions: 500,
    maxCategories: 15,
    maxReceiptScansPerMonth: 30,
    maxAiInsightsPerMonth: 30,
    aiTier: 'basic',
    maxUsers: 1,
    maxBankAccounts: 5,
    hasSharedBudgets: false,
    hasTaxReports: false,
    hasTaxVault: true,
    hasFamilyHub: false,
    hasApiAccess: false,
    hasPrioritySupport: false,
    hasInvoicing: false,
    maxInvoicesPerMonth: 0,
    hasDedicatedManager: false,
    hasSLA: false,
    hasWhiteLabel: false,
    stripePriceIdEnvVar: 'STRIPE_PRICE_SOLO',
  },
  'family': {
    id: 'family',
    maxTransactions: -1,
    maxCategories: -1,
    maxReceiptScansPerMonth: -1,
    maxAiInsightsPerMonth: -1,
    aiTier: 'advanced',
    maxUsers: 5,
    maxBankAccounts: 15,
    hasSharedBudgets: true,
    hasTaxReports: false,
    hasTaxVault: false,
    hasFamilyHub: true,
    hasApiAccess: false,
    hasPrioritySupport: true,
    hasInvoicing: false,
    maxInvoicesPerMonth: 0,
    hasDedicatedManager: false,
    hasSLA: false,
    hasWhiteLabel: false,
    stripePriceIdEnvVar: 'STRIPE_PRICE_FAMILY',
  },
  'startup': {
    id: 'startup',
    maxTransactions: -1,
    maxCategories: -1,
    maxReceiptScansPerMonth: -1,
    maxAiInsightsPerMonth: -1,
    aiTier: 'business',
    maxUsers: 10,
    maxBankAccounts: 50,
    hasSharedBudgets: true,
    hasTaxReports: true,
    hasTaxVault: true,
    hasFamilyHub: true,
    hasApiAccess: true,
    hasPrioritySupport: true,
    hasInvoicing: true,
    maxInvoicesPerMonth: 50,
    hasDedicatedManager: false,
    hasSLA: false,
    hasWhiteLabel: false,
    stripePriceIdEnvVar: 'STRIPE_PRICE_STARTUP',
  },
  'enterprise': {
    id: 'enterprise',
    maxTransactions: -1,
    maxCategories: -1,
    maxReceiptScansPerMonth: -1,
    maxAiInsightsPerMonth: -1,
    aiTier: 'custom',
    maxUsers: -1,
    maxBankAccounts: -1,
    hasSharedBudgets: true,
    hasTaxReports: true,
    hasTaxVault: true,
    hasFamilyHub: true,
    hasApiAccess: true,
    hasPrioritySupport: true,
    hasInvoicing: true,
    maxInvoicesPerMonth: -1,
    hasDedicatedManager: true,
    hasSLA: true,
    hasWhiteLabel: true,
    stripePriceIdEnvVar: 'STRIPE_PRICE_ENTERPRISE',
  },
};

export function getPlanConfig(subscription: string): PlanConfig {
  return PLAN_CONFIGS[subscription as PlanId] || PLAN_CONFIGS['free'];
}

export function canUseFeature(
  subscription: string,
  feature: 'transactions' | 'categories' | 'receiptScans' | 'aiInsights' | 'sharedBudgets' | 'taxReports' | 'taxVault' | 'familyHub' | 'apiAccess' | 'prioritySupport' | 'invoicing',
  currentCount?: number
): { allowed: boolean; limit?: number; remaining?: number } {
  const plan = getPlanConfig(subscription);

  switch (feature) {
    case 'transactions':
      if (plan.maxTransactions === -1) return { allowed: true };
      return {
        allowed: (currentCount ?? 0) < plan.maxTransactions,
        limit: plan.maxTransactions,
        remaining: Math.max(0, plan.maxTransactions - (currentCount ?? 0)),
      };
    case 'categories':
      if (plan.maxCategories === -1) return { allowed: true };
      return {
        allowed: (currentCount ?? 0) < plan.maxCategories,
        limit: plan.maxCategories,
        remaining: Math.max(0, plan.maxCategories - (currentCount ?? 0)),
      };
    case 'receiptScans':
      if (plan.maxReceiptScansPerMonth === -1) return { allowed: true };
      return {
        allowed: (currentCount ?? 0) < plan.maxReceiptScansPerMonth,
        limit: plan.maxReceiptScansPerMonth,
        remaining: Math.max(0, plan.maxReceiptScansPerMonth - (currentCount ?? 0)),
      };
    case 'aiInsights':
      if (plan.maxAiInsightsPerMonth === -1) return { allowed: true };
      return {
        allowed: (currentCount ?? 0) < plan.maxAiInsightsPerMonth,
        limit: plan.maxAiInsightsPerMonth,
        remaining: Math.max(0, plan.maxAiInsightsPerMonth - (currentCount ?? 0)),
      };
    case 'sharedBudgets':
      return { allowed: plan.hasSharedBudgets };
    case 'taxReports':
      return { allowed: plan.hasTaxReports };
    case 'taxVault':
      return { allowed: plan.hasTaxVault };
    case 'familyHub':
      return { allowed: plan.hasFamilyHub };
    case 'apiAccess':
      return { allowed: plan.hasApiAccess };
    case 'prioritySupport':
      return { allowed: plan.hasPrioritySupport };
    case 'invoicing':
      return { allowed: plan.hasInvoicing, limit: plan.maxInvoicesPerMonth };
    default:
      return { allowed: false };
  }
}

export const FREE_TRIAL_DAYS = 7;
export const TRIAL_DISCOUNT_PERCENT = 30;
export const TRIAL_GRANTED_PLAN: PlanId = 'startup';

export interface TrialProfileLike {
  subscription?: string | null;
  trial_ends_at?: string | null;
  trialEndsAt?: string | null;
  created_at?: string | null;
  createdAt?: string | null;
}

export interface TrialStatus {
  isTrialActive: boolean;
  trialEndsAt: string | null;
  daysRemaining: number;
  discountPercent: number;
}

/**
 * Computes whether a user is currently in their 7-day no-card free trial.
 * Users on any paid/early-bird plan are not on the no-card trial.
 * Once the 7-day window expires without adding a card, they revert to 'free'.
 */
export function getTrialStatus(
  profile: TrialProfileLike | null | undefined,
  now: Date = new Date()
): TrialStatus {
  if (!profile) {
    return { isTrialActive: false, trialEndsAt: null, daysRemaining: 0, discountPercent: 0 };
  }

  const sub = profile.subscription || 'free';
  if (sub !== 'free') {
    return {
      isTrialActive: false,
      trialEndsAt: profile.trial_ends_at || profile.trialEndsAt || null,
      daysRemaining: 0,
      discountPercent: 0,
    };
  }

  const rawEnd = profile.trial_ends_at || profile.trialEndsAt;
  const rawCreated = profile.created_at || profile.createdAt;
  let endDate: Date | null = null;

  if (rawEnd) {
    const parsed = new Date(rawEnd);
    if (!Number.isNaN(parsed.getTime())) endDate = parsed;
  } else if (rawCreated) {
    const created = new Date(rawCreated);
    if (!Number.isNaN(created.getTime())) {
      endDate = new Date(created.getTime() + FREE_TRIAL_DAYS * 24 * 60 * 60 * 1000);
    }
  }

  if (!endDate) {
    return { isTrialActive: false, trialEndsAt: null, daysRemaining: 0, discountPercent: 0 };
  }

  const msRemaining = endDate.getTime() - now.getTime();
  if (msRemaining <= 0) {
    return {
      isTrialActive: false,
      trialEndsAt: endDate.toISOString(),
      daysRemaining: 0,
      discountPercent: 0,
    };
  }

  return {
    isTrialActive: true,
    trialEndsAt: endDate.toISOString(),
    daysRemaining: Math.max(1, Math.ceil(msRemaining / (24 * 60 * 60 * 1000))),
    discountPercent: TRIAL_DISCOUNT_PERCENT,
  };
}

/**
 * Returns the effective plan used for feature gating.
 * During the 7-day no-card trial, users get full access; afterward without a card they revert to 'free'.
 */
export function getEffectivePlan(
  profile: TrialProfileLike | null | undefined,
  now: Date = new Date()
): PlanId {
  const sub = (profile?.subscription || 'free') as PlanId;
  if (sub !== 'free') return sub;
  return getTrialStatus(profile, now).isTrialActive ? TRIAL_GRANTED_PLAN : 'free';
}

export function getDiscountedPrice(monthlyPrice: string | number, discountPercent: number): string {
  const numeric = typeof monthlyPrice === 'number' ? monthlyPrice : parseFloat(monthlyPrice);
  if (Number.isNaN(numeric) || discountPercent <= 0) return String(monthlyPrice);
  return (numeric * (1 - discountPercent / 100)).toFixed(2);
}

export const PLAN_PRICES: Record<string, { monthly: string; nameKey: string; tagline: string; trialDays: number }> = {
  solo: { monthly: '9.97', nameKey: 'soloSaver', tagline: 'Best for young professionals', trialDays: FREE_TRIAL_DAYS },
  family: { monthly: '16.97', nameKey: 'familyFinance', tagline: 'Most popular for households', trialDays: FREE_TRIAL_DAYS },
  startup: { monthly: '29.97', nameKey: 'startupSage', tagline: 'Best value for growing businesses', trialDays: FREE_TRIAL_DAYS },
  enterprise: { monthly: '79.97', nameKey: 'enterpriseEdge', tagline: 'For scaling organizations', trialDays: FREE_TRIAL_DAYS },
};

export const PLAN_FEATURES: Record<string, { users: string; bankAccounts: string; aiCapabilities: string; features: string[] }> = {
  solo: {
    users: '1 user',
    bankAccounts: 'Up to 5 accounts',
    aiCapabilities: 'Basic insights',
    features: ['Receipt Scanning', 'Budget Tracking', 'Freedom Number', 'Tax Vault'],
  },
  family: {
    users: '5 users',
    bankAccounts: 'Up to 15 accounts',
    aiCapabilities: 'Advanced forecasts',
    features: ['Receipt Scanning', 'Budget Tracking', 'Shared Budgets', 'Priority Support', 'Family Harmony Hub'],
  },
  startup: {
    users: '10 users',
    bankAccounts: 'Up to 50 accounts',
    aiCapabilities: 'Business analytics',
    features: ['Receipt Scanning', 'Budget Tracking', 'Shared Budgets', 'Invoicing (50/mo)', 'Tax-Ready Reports', 'API Access', 'Priority Support'],
  },
  enterprise: {
    users: 'Unlimited users',
    bankAccounts: 'Unlimited accounts',
    aiCapabilities: 'Custom AI models',
    features: ['Receipt Scanning', 'Budget Tracking', 'Shared Budgets', 'Invoicing (Unlimited)', 'Tax-Ready Reports', 'API Access', 'Priority Support', 'Dedicated Manager', 'SLA Guarantee', 'White-labeling'],
  },
};
