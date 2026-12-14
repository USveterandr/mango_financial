export type PaymentMethod = 'cash' | 'credit' | 'loan';

export interface Transaction {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
  paymentMethod?: PaymentMethod;
  currency?: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  budget: number;
  budget_dop?: number;
  budget_secondary?: number;
}

export interface MonthlySummary {
  month: string;
  income: number;
  expenses: number;
}

export interface UserProfile {
  profession: string;
  subscription: string;
  isEarlyBird: boolean;
  currency: string;
  uid: string;
  tutorialCompleted?: boolean;
  autoInvest?: boolean;
  // Profile photo shown in the header and menu (user_profiles.avatar_url).
  avatarUrl?: string | null;
  // Gamification points, awarded for completed quests (see App.tsx).
  // Stored in the user_profiles.xp column (migration 20261114200157).
  xp?: number;
  // Stripe subscription state (user_profiles.subscription_status), e.g. trialing.
  subscriptionStatus?: string | null;
  // Which store bills the paid plan: 'apple' (iPhone in-app purchase),
  // 'google' (Android, Google Play billing) or 'stripe'/null (web). user_profiles.billing_provider, set by the server.
  billingProvider?: string | null;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string;
  category?: string;
  target_amount?: number;
  current_amount?: number;
  type?: 'emergency' | 'debt' | 'savings';
  is_celebrated?: boolean;
}

export interface Message {
  role: 'user' | 'model';
  text: string;
}
