import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSpendingInsight } from '../src/services/dashboardInsights';
import { Expense, FoodCatalogItem } from '../src/types';

const now = new Date(2026, 9, 7, 12).getTime();
const day = 86400000;
const catalog: FoodCatalogItem[] = [
  { id: 'rice', roomId: 'room', name: 'Rice', category: 'Food', defaultPrice: 100, isActive: true },
  { id: 'soap', roomId: 'room', name: 'Soap', category: 'Household', defaultPrice: 50, isActive: true },
];

function expense(id: string, offset: number, title: string, total: number, foodId: string): Expense {
  return {
    id, roomId: 'room', seasonId: 'season', title, date: now + offset * day, createdAt: now + offset * day,
    createdBy: 'member', splitMethod: 'equal', total, items: [{ foodId, name: title, basePrice: total, consumers: [{ memberId: 'member', extraAmount: 0 }] }],
    payerIds: ['member'], payerAllocations: [{ memberId: 'member', amount: total }],
  };
}

test('dashboard insights compare current and previous seven-day spend deterministically', () => {
  const result = buildSpendingInsight([
    expense('current-a', -1, 'Biryani', 120, 'rice'),
    expense('current-b', -2, 'Soap', 50, 'soap'),
    expense('previous-a', -8, 'Old biryani', 100, 'rice'),
  ], catalog, 'member', 'personal', now);
  assert.equal(result.currentTotal, 170);
  assert.equal(result.previousTotal, 100);
  assert.equal(result.currentCount, 2);
  assert.equal(result.deltaPercent, 70);
  assert.equal(result.topCategory, 'Food');
  assert.equal(result.largestExpenseTitle, 'Biryani');
});

test('personal insights ignore another member while room insights include it', () => {
  const other = expense('other', -1, 'Room rice', 200, 'rice');
  other.items[0].consumers = [{ memberId: 'other', extraAmount: 0 }];
  const personal = buildSpendingInsight([other], catalog, 'member', 'personal', now);
  const room = buildSpendingInsight([other], catalog, 'member', 'room', now);
  assert.equal(personal.currentTotal, 0);
  assert.equal(room.currentTotal, 200);
  assert.equal(room.largestExpenseTitle, 'Room rice');
});
