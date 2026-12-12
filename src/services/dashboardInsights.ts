import { Expense, FoodCatalogItem } from '../types';
import { calculateCategoryTotals, calculateExpenseMemberShares, calculateMemberCategoryTotals, roundMoney } from './expenseService';
import { localDayStart } from './expensePresentation';

export interface SpendingInsight {
  currentTotal: number;
  previousTotal: number;
  currentCount: number;
  deltaPercent: number | null;
  topCategory: string;
  largestExpenseTitle: string;
  largestExpenseAmount: number;
}

/**
 * Builds a private, deterministic dashboard insight from the same expenses
 * already visible to the caller. No tracking write or new server field is used.
 */
export function buildSpendingInsight(
  expenses: Expense[],
  foodCatalog: FoodCatalogItem[],
  memberId: string,
  scope: 'room' | 'personal',
  now = Date.now(),
): SpendingInsight {
  const todayStart = localDayStart(now);
  const currentStart = todayStart - 6 * 86400000;
  const previousStart = currentStart - 7 * 86400000;
  const amountFor = (expense: Expense) => scope === 'room'
    ? expense.total
    : calculateExpenseMemberShares(expense)[memberId] || 0;
  const current = expenses.filter((expense) => expense.date >= currentStart && expense.date < todayStart + 86400000 && amountFor(expense) > 0);
  const previous = expenses.filter((expense) => expense.date >= previousStart && expense.date < currentStart && amountFor(expense) > 0);
  const currentTotal = roundMoney(current.reduce((sum, expense) => sum + amountFor(expense), 0));
  const previousTotal = roundMoney(previous.reduce((sum, expense) => sum + amountFor(expense), 0));
  const categoryTotals = scope === 'room'
    ? calculateCategoryTotals(current, foodCatalog)
    : calculateMemberCategoryTotals(current, foodCatalog, memberId);
  const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || '';
  const largest = [...current].sort((a, b) => amountFor(b) - amountFor(a) || b.createdAt - a.createdAt)[0];
  return {
    currentTotal,
    previousTotal,
    currentCount: current.length,
    deltaPercent: previousTotal > 0 ? roundMoney(((currentTotal - previousTotal) / previousTotal) * 100) : null,
    topCategory,
    largestExpenseTitle: largest?.title || '',
    largestExpenseAmount: largest ? roundMoney(amountFor(largest)) : 0,
  };
}
