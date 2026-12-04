export interface Transaction {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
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
export interface MonthlySummary {
  month: string;
  income: number;
  expenses: number;
}
