import React, { createContext, useContext, useState, useCallback } from 'react';
import { translations, type Language } from './translations';
import { canUseFeature } from './config/plans';
import { aiGenerate, aiOpenRouter } from './lib/api';
import { parseLocalDate } from './lib/date';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  Palette, Briefcase, Leaf, Cpu, Stethoscope,
  TrendingUp, Wallet, ArrowUpRight, ArrowDownLeft, Sparkles
} from 'lucide-react';

// THEMES definition - shared across the app
export const THEMES: Record<string, { primary: string, hover: string, shadow: string, border: string, bg: string, text: string, hex: string, icon: any }> = {
  creative: { primary: 'bg-violet-600', hover: 'hover:bg-violet-700', shadow: 'shadow-violet-600/20', border: 'border-violet-200', bg: 'bg-violet-50', text: 'text-violet-600', hex: '#7C3AED', icon: Palette },
  corporate: { primary: 'bg-blue-600', hover: 'hover:bg-blue-700', shadow: 'shadow-blue-600/20', border: 'border-blue-200', bg: 'bg-blue-50', text: 'text-blue-600', hex: '#2563EB', icon: Briefcase },
  eco: { primary: 'bg-emerald-600', hover: 'hover:bg-emerald-700', shadow: 'shadow-emerald-600/20', border: 'border-emerald-200', bg: 'bg-emerald-50', text: 'text-emerald-600', hex: '#059669', icon: Leaf },
  tech: { primary: 'bg-cyan-600', hover: 'hover:bg-cyan-700', shadow: 'shadow-cyan-600/20', border: 'border-cyan-200', bg: 'bg-cyan-50', text: 'text-cyan-600', hex: '#0891B2', icon: Cpu },
  medical: { primary: 'bg-rose-600', hover: 'hover:bg-rose-700', shadow: 'shadow-rose-600/20', border: 'border-rose-200', bg: 'bg-rose-50', text: 'text-rose-600', hex: '#E11D48', icon: Stethoscope },
};

// Types
export interface Transaction {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
  user_id?: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  budget: number;
}

export interface UserProfile {
  profession: string;
  subscription: string;
  isEarlyBird: boolean;
  currency: string;
  uid: string;
  tutorialCompleted?: boolean;
  autoInvest?: boolean;
  trialEndsAt?: string | null;
  createdAt?: string | null;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string;
  completed?: boolean;
  target_amount?: number;
  current_amount?: number;
  type?: 'emergency' | 'debt' | 'savings';
  is_celebrated?: boolean;
}

interface FinancialContextType {
  // Core Data
  transactions: Transaction[];
  categories: Category[];
  userProfile: UserProfile | null;
  goals: Goal[];
  
  // UI & Localization
  t: typeof translations.en;
  theme: typeof THEMES.eco;
  currencySymbol: string;
  formatCurrency: (amount: number | string) => string;
  language: Language;

  // AI Insights
  isGeneratingInsight: boolean;
  insight: string;
  insightStartDate: string;
  insightEndDate: string;
  setInsightStartDate: (date: string) => void;
  setInsightEndDate: (date: string) => void;
  generateAIInsights: () => Promise<void>;
  
  // Calculated Metrics
  totalBalance: number;
  totalIncome: number;
  totalExpenses: number;
  currentMonthSpendingByCategory: Record<string, number>;
  
  // Actions
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  handleUpdateGoal?: (id: string, updates: Partial<Goal>) => Promise<void>;
  handleToggleAutoInvest?: (newValue: boolean) => Promise<void>;
  setIsPricingModalOpen: (open: boolean) => void;
  setIsChatOpen: (open: boolean) => void;
  setChatInput: (input: string) => void;
  
  // Logic Helpers
  monthlyUsage: { aiInsights: number; receiptScans: number };
  setMonthlyUsage: React.Dispatch<React.SetStateAction<{ aiInsights: number; receiptScans: number }>>;
  setLimitWarning: (msg: string | null) => void;
}

const FinancialContext = createContext<FinancialContextType | undefined>(undefined);

export const FinancialProvider: React.FC<{ 
  children: React.ReactNode; 
  value: Omit<FinancialContextType, 'isGeneratingInsight' | 'insight' | 'insightStartDate' | 'insightEndDate' | 'setInsightStartDate' | 'setInsightEndDate' | 'generateAIInsights'> 
}> = ({ children, value }) => {
  const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);
  const [insight, setInsight] = useState(translations[value.language].aiInsightPlaceholder);
  const [insightStartDate, setInsightStartDate] = useState('');
  const [insightEndDate, setInsightEndDate] = useState('');

  const generateAIInsights = useCallback(async () => {
    const { transactions, userProfile, t, formatCurrency, monthlyUsage, setMonthlyUsage, setLimitWarning, language } = value;
    
    if (!insightStartDate || !insightEndDate) {
      setInsight(translations[language].selectDateRange);
      return;
    }

    const insightCheck = canUseFeature(userProfile?.subscription || 'free', 'aiInsights', monthlyUsage.aiInsights);
    if (!insightCheck.allowed) {
      const msg = t.limitReached('AI insights', insightCheck.limit!);
      setInsight(msg);
      setLimitWarning(msg);
      return;
    }

    const startDateObj = new Date(insightStartDate);
    const endDateObj = new Date(insightEndDate);
    endDateObj.setHours(23, 59, 59, 999);

    const filteredTx = transactions.filter(tx => {
      const txDate = parseLocalDate(tx.date);
      return txDate >= startDateObj && txDate <= endDateObj;
    });

    if (filteredTx.length === 0) {
      setInsight(translations[language].aiInsightPlaceholder);
      return;
    }

    setIsGeneratingInsight(true);
    try {
      const txSummary = filteredTx.slice(0, 30).map(t => `${t.description?.substring(0, 30)}:${formatCurrency(t.amount)}:${t.category?.substring(0, 15)}`).join("|");
      const dateRangeStr = `between ${insightStartDate} and ${insightEndDate}`;
      const prompt = translations[language].aiInsightPrompt(txSummary, dateRangeStr);
      
      let insightText = '';
      try {
        insightText = await aiGenerate(prompt, 'You are a financial advisor. Provide concise insights.');
      } catch (e) {
        insightText = await aiOpenRouter(prompt, 'You are a financial advisor. Provide concise insights.');
      }
      
      setInsight(insightText || translations[language].aiInsightEmpty);
      setMonthlyUsage(prev => ({ ...prev, aiInsights: prev.aiInsights + 1 }));
    } catch (error) {
      setInsight(translations[language].aiInsightError);
    } finally {
      setIsGeneratingInsight(false);
    }
  }, [value, insightStartDate, insightEndDate]);

  const contextValue: FinancialContextType = {
    ...value,
    isGeneratingInsight,
    insight,
    insightStartDate,
    insightEndDate,
    setInsightStartDate,
    setInsightEndDate,
    generateAIInsights,
  };

  return <FinancialContext.Provider value={contextValue}>{children}</FinancialContext.Provider>;
};

export const useFinancial = () => {
  const context = useContext(FinancialContext);
  if (!context) throw new Error('useFinancial must be used within FinancialProvider');
  return context;
};
