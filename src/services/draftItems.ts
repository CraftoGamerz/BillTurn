import { ExpenseItem, ExpenseConsumer } from '../types';

export function sameItemScope(item: ExpenseItem, foodId: string, parentId: string | null) {
  return item.foodId === foodId && (item.parentLineId || null) === parentId;
}

export function subItemConsumers(parent: ExpenseItem): ExpenseConsumer[] {
  // Inherit people, never their previous prices, quantities or extra purchases.
  return [...new Set(parent.consumers.map(c => c.memberId))]
    .map(memberId => ({ memberId, extraAmount: 0, quantity: 1 }));
}
