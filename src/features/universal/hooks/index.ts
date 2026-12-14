import { useMemo } from 'react';
import { parseLocalDate } from '../../../lib/date';

export interface Transaction {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
  type: 'income' | 'expense';
}

export function useFreedomNumber(
  transactions: Transaction[],
  totalAssets: number = 0
): { freedomNumber: number; monthlyBurnRate: number; isLoaded: boolean } {
  return useMemo(() => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    
    const recentExpenses = transactions.filter((t) => {
      const txDate = parseLocalDate(t.date);
      return txDate >= thirtyDaysAgo && t.type === 'expense';
    });
    
    const monthlyBurnRate = recentExpenses.reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const freedomNumber = monthlyBurnRate > 0 ? Math.floor(totalAssets / monthlyBurnRate) : 0;
    
    return {
      freedomNumber,
      monthlyBurnRate,
      isLoaded: true,
    };
  }, [transactions, totalAssets]);
}

export function useTaxVault(
  transactions: Transaction[],
  taxRate: number = 0.25
): {
  incomeAccumulated: number;
  taxSetAside: number;
  spendableBalance: number;
} {
  return useMemo(() => {
    const incomeTransactions = transactions.filter((t) => t.type === 'income');
    const expenseTransactions = transactions.filter((t) => t.type === 'expense');
    
    const incomeAccumulated = incomeTransactions.reduce((sum, t) => sum + t.amount, 0);
    const totalExpenses = expenseTransactions.reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const taxSetAside = incomeAccumulated * taxRate;
    const spendableBalance = incomeAccumulated - totalExpenses - taxSetAside;
    
    return {
      incomeAccumulated,
      taxSetAside,
      spendableBalance,
    };
  }, [transactions, taxRate]);
}

export function useCashflowProphet(
  transactions: Transaction[],
  currentBalance: number = 0
): {
  predictedBalance: number;
  isDanger: boolean;
  daysOut: number;
  isLoading: boolean;
} {
  return useMemo(() => {
    const now = new Date();
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const fourteenDaysFromNow = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    
    const recentTransactions = transactions.filter((t) => {
      const txDate = parseLocalDate(t.date);
      return txDate >= ninetyDaysAgo;
    });
    
    const totalExpenses = recentTransactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
    
    const daysAnalyzed = Math.max(
      1,
      Math.floor((now.getTime() - ninetyDaysAgo.getTime()) / (1000 * 60 * 60 * 24))
    );
    const avgDailyBurn = totalExpenses / daysAnalyzed;
    const predictedBalance = currentBalance - avgDailyBurn * 14;
    
    return {
      predictedBalance: Math.max(0, predictedBalance),
      isDanger: predictedBalance < 0,
      daysOut: 14,
      isLoading: false,
    };
  }, [transactions, currentBalance]);
}

export function useRoundUps(transactions: Transaction[]): { roundUpBalance: number } {
  return useMemo(() => {
    const roundUpBalance = transactions.reduce((sum, t) => {
      if (t.type === 'expense') {
        const amount = Math.abs(t.amount);
        const roundedUp = Math.ceil(amount);
        const remainder = roundedUp - amount;
        return sum + remainder;
      }
      return sum;
    }, 0);
    
    return { roundUpBalance: Math.round(roundUpBalance * 100) / 100 };
  }, [transactions]);
}

export function useRunway(
  currentCash: number,
  monthlyBurnRate: number
): { runwayMonths: number; status: 'green' | 'yellow' | 'red' } {
  return useMemo(() => {
    const runwayMonths = monthlyBurnRate > 0 ? Math.floor(currentCash / monthlyBurnRate) : 999;
    
    let status: 'green' | 'yellow' | 'red' = 'green';
    if (runwayMonths <= 6) {
      status = 'red';
    } else if (runwayMonths <= 12) {
      status = 'yellow';
    }
    
    return { runwayMonths, status };
  }, [currentCash, monthlyBurnRate]);
}