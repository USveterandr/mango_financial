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
  hasDualCurrencyBudget?: boolean;
  maxDocumentsPerUpload?: number;
  stripePriceIdEnvVar: string;
  stripePriceIdAnnualEnvVar: string;
}

export const PLAN_CONFIGS: Record<PlanId, PlanConfig> = {
  // Free tier (what a trial drops to when it ends unpaid): read-only, plus
  // 9 manual transactions a month — no receipt scans, no document uploads,
  // no AI insights. The 9/month is enforced by a monthly count in App.tsx.
  'free': {
    id: 'free',
    maxTransactions: 9,
    maxCategories: 6,
    maxReceiptScansPerMonth: 0,
    maxAiInsightsPerMonth: 0,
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
    hasDualCurrencyBudget: false,
    maxDocumentsPerUpload: 0,
    stripePriceIdEnvVar: '',
    stripePriceIdAnnualEnvVar: '',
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
    hasDualCurrencyBudget: false,
    maxDocumentsPerUpload: 2,
    stripePriceIdEnvVar: '',
    stripePriceIdAnnualEnvVar: '',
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
    hasDualCurrencyBudget: false,
    maxDocumentsPerUpload: 2,
    stripePriceIdEnvVar: 'STRIPE_PRICE_SOLO',
    stripePriceIdAnnualEnvVar: 'STRIPE_PRICE_SOLO_ANNUAL',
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
    hasDualCurrencyBudget: false,
    maxDocumentsPerUpload: 4,
    stripePriceIdEnvVar: 'STRIPE_PRICE_FAMILY',
    stripePriceIdAnnualEnvVar: 'STRIPE_PRICE_FAMILY_ANNUAL',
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
    hasDualCurrencyBudget: true,
    maxDocumentsPerUpload: 6,
    stripePriceIdEnvVar: 'STRIPE_PRICE_STARTUP',
    stripePriceIdAnnualEnvVar: 'STRIPE_PRICE_STARTUP_ANNUAL',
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
    hasDualCurrencyBudget: true,
    maxDocumentsPerUpload: 12,
    stripePriceIdEnvVar: 'STRIPE_PRICE_ENTERPRISE',
    stripePriceIdAnnualEnvVar: 'STRIPE_PRICE_ENTERPRISE_ANNUAL',
  },
};

export const COMPED_ENTERPRISE_EMAILS = new Set([
  'isaactrinidadllc@gmail.com',
  'isaactrinidad1@gmail.com',
]);

export function isCompedEnterpriseUser(email?: string | null): boolean {
  if (!email) return false;
  return COMPED_ENTERPRISE_EMAILS.has(email.trim().toLowerCase());
}

export function getPlanConfig(subscription: string): PlanConfig {
  return PLAN_CONFIGS[subscription as PlanId] || PLAN_CONFIGS['free'];
}

export function canUseFeature(
  subscription: string,
  feature: 'transactions' | 'categories' | 'receiptScans' | 'aiInsights' | 'sharedBudgets' | 'taxReports' | 'taxVault' | 'familyHub' | 'apiAccess' | 'prioritySupport' | 'invoicing' | 'dualCurrencyBudget',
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
    case 'dualCurrencyBudget':
      return { allowed: !!plan.hasDualCurrencyBudget };
    default:
      return { allowed: false };
  }
}

export const PLAN_PRICES: Record<string, { monthly: string; annual: string; nameKey: string; tagline: string; trialDays: number }> = {
  solo: { monthly: '9.97', annual: '83.75', nameKey: 'soloSaver', tagline: 'Best for young professionals', trialDays: 7 },
  family: { monthly: '16.97', annual: '142.55', nameKey: 'familyFinance', tagline: 'Most popular for households', trialDays: 7 },
  startup: { monthly: '29.97', annual: '251.75', nameKey: 'startupSage', tagline: 'Best value for growing businesses', trialDays: 7 },
  enterprise: { monthly: '79.97', annual: '671.75', nameKey: 'enterpriseEdge', tagline: 'For scaling organizations', trialDays: 7 },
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
