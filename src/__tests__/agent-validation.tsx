// Test file for agent validation - contains intentional bugs for testing
// This file should be used to verify the fullstack-dev agent can detect issues

import { useState, useEffect } from 'react';

interface Transaction {
  id: string;
  amount: number;
  category: string;
  date: Date;
  description: string;
}

// BUG 1: Missing null check - transactions could be null
export function useTransactionSummary(transactions: Transaction[] | null) {
  const [total, setTotal] = useState(0);
  
  useEffect(() => {
    // BUG 2: This will crash if transactions is null
    const sum = transactions.reduce((acc, t) => acc + t.amount, 0);
    setTotal(sum);
  }, [transactions]);
  
  return total;
}

// BUG 3: Memory leak - interval not cleaned up
export function usePollingBalance(accountId: string) {
  const [balance, setBalance] = useState(0);
  
  useEffect(() => {
    const interval = setInterval(() => {
      fetch(`/api/accounts/${accountId}/balance`)
        .then(res => res.json())
        .then(data => setBalance(data.balance));
    }, 5000);
    
    // Missing: return () => clearInterval(interval);
  }, [accountId]);
  
  return balance;
}

// BUG 4: Race condition in async state update
export function useCategoryBudget(categories: string[]) {
  const [budgets, setBudgets] = useState<Record<string, number>>({});
  
  useEffect(() => {
    categories.forEach(async (category) => {
      const response = await fetch(`/api/budgets/${category}`);
      const data = await response.json();
      // BUG 5: Stale closure - each iteration overwrites previous state
      setBudgets(prev => ({ ...prev, [category]: data.limit }));
    });
  }, [categories]);
  
  return budgets;
}

// BUG 6: Unescaped user input in HTML (XSS vulnerability)
export function TransactionDescription({ description }: { description: string }) {
  return (
    <div 
      dangerouslySetInnerHTML={{ __html: description }}
      className="text-sm text-gray-600"
    />
  );
}

// BUG 7: Missing accessibility attributes
export function BudgetForm({ onSubmit }: { onSubmit: (data: any) => void }) {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  
  return (
    <div>
      <input
        type="number"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="Amount"
      />
      <select value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">Select category</option>
        <option value="food">Food</option>
        <option value="transport">Transport</option>
      </select>
      <button onClick={() => onSubmit({ amount, category })}>
        Save Budget
      </button>
    </div>
  );
}

// BUG 8: Inefficient re-render - creating new object on every render
export function TransactionList({ transactions }: { transactions: Transaction[] }) {
  const style = { padding: '16px', margin: '8px' };
  
  return (
    <ul>
      {transactions.map((t) => (
        <li key={t.id} style={style}>
          {t.description}: ${t.amount}
        </li>
      ))}
    </ul>
  );
}
