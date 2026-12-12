import { ExpenseItem } from '../types';
import { groupingIssues } from './settlementPolicy';

export function expenseItemIssues(items: ExpenseItem[], allowedIds: Set<string>): string[] {
  const issues: string[] = groupingIssues(items);
  if (!items.length) issues.push('Add at least one item.');
  if (items.length > 100) issues.push('Keep this expense to 100 items or fewer.');
  const validMoney = (n: number) => Number.isFinite(n) && n >= 0 && n <= 10000000;
  for (const item of items) {
    if (!item.name.trim() || item.name.length > 500 || /[\r\n]/.test(item.name) || !validMoney(item.basePrice)) issues.push('Every item needs a single-line name (up to 500 characters) and a valid nonnegative price.');
    if (item.amountMode && !['per-person', 'split-total'].includes(item.amountMode)) issues.push('Choose a valid item allocation mode.');
    if (!item.consumers.length) issues.push(`Select at least one person for ${item.name}.`);
    const ids = item.consumers.map(c => c.memberId);
    if (new Set(ids).size !== ids.length || ids.some(id => !allowedIds.has(id))) issues.push(`Review the people selected for ${item.name}.`);
    for (const consumer of item.consumers) {
      if ((consumer.additionalFoods?.length || 0) > 100) issues.push('Keep additional items to 100 or fewer per person.');
      if (!validMoney(consumer.extraAmount) || (consumer.overrideFood && !validMoney(consumer.overrideFood.price))) issues.push(`Check individual amounts for ${item.name}.`);
      if (!Number.isInteger(consumer.quantity ?? 1) || (consumer.quantity ?? 1) < 1 || (consumer.quantity ?? 1) > 10000) issues.push(`Quantity for ${item.name} must be between 1 and 10000.`);
      for (const food of consumer.additionalFoods || []) {
        if (!food.name.trim() || food.name.length > 500 || /[\r\n]/.test(food.name) || !validMoney(food.price) || !validMoney(food.extraAmount ?? 0) || !Number.isInteger(food.quantity ?? 1) || (food.quantity ?? 1) < 1 || (food.quantity ?? 1) > 10000) issues.push(`Check the added item ${food.name || 'details'}.`);
      }
    }
  }
  return [...new Set(issues)];
}
