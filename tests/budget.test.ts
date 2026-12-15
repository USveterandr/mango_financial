import { describe, expect, it } from 'vitest';
import { amountOf, isIncome, monthAnswer, totalsByCurrency } from '../src/lib/budget';

const today = new Date(2026, 11, 15, 12); // Dec 15 2026, local

describe('amountOf', () => {
  it('reads numbers and numeric strings, treats garbage as 0', () => {
    expect(amountOf({ amount: 12.5 })).toBe(12.5);
    expect(amountOf({ amount: '7.25' })).toBe(7.25);
    expect(amountOf({ amount: -4 })).toBe(4);
    expect(amountOf({ amount: 'abc' })).toBe(0);
    expect(amountOf({ amount: '' })).toBe(0);
  });
});

describe('isIncome', () => {
  it('knows English and Spanish', () => {
    expect(isIncome('Income')).toBe(true);
    expect(isIncome('Ingresos')).toBe(true);
    expect(isIncome('Food')).toBe(false);
  });
});

describe('totalsByCurrency', () => {
  it('never adds USD to DOP', () => {
    const rows = totalsByCurrency(
      [
        { amount: 100, category: 'Income', date: '2026-12-01', currency: 'USD' },
        { amount: 30, category: 'Food', date: '2026-12-02', currency: 'USD' },
        { amount: 5000, category: 'Food', date: '2026-12-02', currency: 'DOP' },
        { amount: 10, category: 'Food', date: '2026-12-02' }, // no currency -> primary
      ],
      'usd',
    );
    expect(rows[0]).toEqual({ currency: 'USD', income: 100, expenses: 40, net: 60 });
    expect(rows[1]).toEqual({ currency: 'DOP', income: 0, expenses: 5000, net: -5000 });
  });

  it('empty input invents nothing', () => {
    expect(totalsByCurrency([], 'USD')).toEqual([{ currency: 'USD', income: 0, expenses: 0, net: 0 }]);
  });
});

describe('monthAnswer', () => {
  const cats = [
    { name: 'Food', budget: 300 },
    { name: 'Rent', budget: 1000 },
    { name: 'Income', budget: 999 }, // ignored
  ];

  it('adds up only this month, this currency', () => {
    const a = monthAnswer(
      [
        { amount: 120.1, category: 'Food', date: '2026-12-03', currency: 'USD' },
        { amount: 80.2, category: 'Food', date: '2026-12-10T00:00:00Z', currency: 'USD' },
        { amount: 1000, category: 'Rent', date: '2026-12-01', currency: 'USD' },
        { amount: 50, category: 'Food', date: '2026-11-30', currency: 'USD' }, // last month
        { amount: 900, category: 'Food', date: '2026-12-05', currency: 'DOP' }, // other currency
        { amount: 2500, category: 'Income', date: '2026-12-01', currency: 'USD' },
      ],
      cats,
      'USD',
      today,
    );
    expect(a.month).toBe('2026-12');
    expect(a.spent).toBe(1200.3);
    expect(a.income).toBe(2500);
    expect(a.budget).toBe(1300);
    expect(a.left).toBe(99.7);
    expect(a.status).toBe('on-track');
    // 17 days left including today (Dec 15..31)
    expect(a.safePerDay).toBe(5.86);
    expect(a.byCategory.find((c) => c.name === 'Food')).toEqual({ name: 'Food', spent: 200.3, budget: 300, left: 99.7, over: false });
  });

  it('says over budget and never shows negative safe-to-spend', () => {
    const a = monthAnswer([{ amount: 400, category: 'Food', date: '2026-12-02', currency: 'USD' }], [{ name: 'Food', budget: 300 }], 'USD', today);
    expect(a.status).toBe('over');
    expect(a.left).toBe(-100);
    expect(a.safePerDay).toBe(0);
    expect(a.byCategory[0].over).toBe(true);
  });

  it('spending in a category without a budget still counts', () => {
    const a = monthAnswer([{ amount: 25, category: 'Gifts', date: '2026-12-02' }], [{ name: 'Food', budget: 300 }], 'USD', today);
    expect(a.spent).toBe(25);
    expect(a.byCategory.map((c) => c.name)).toEqual(['Gifts', 'Food']);
  });

  it('no budget set -> no-budget, not "on track"', () => {
    const a = monthAnswer([{ amount: 25, category: 'Food', date: '2026-12-02' }], [], 'USD', today);
    expect(a.status).toBe('no-budget');
  });

  it('editing and deleting change the answer', () => {
    const txs = [
      { amount: 100, category: 'Food', date: '2026-12-02' },
      { amount: 50, category: 'Food', date: '2026-12-03' },
    ];
    expect(monthAnswer(txs, cats, 'USD', today).spent).toBe(150);
    const edited = [{ ...txs[0], amount: 10 }, txs[1]];
    expect(monthAnswer(edited, cats, 'USD', today).spent).toBe(60);
    expect(monthAnswer([txs[1]], cats, 'USD', today).spent).toBe(50);
  });
});
