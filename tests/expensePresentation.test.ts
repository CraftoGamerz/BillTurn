import test from 'node:test';
import assert from 'node:assert/strict';
import { Expense } from '../src/types';
import { compareExpensesByHistoryOrder, resolveExpensePayerAllocations } from '../src/services/expensePresentation';

const expense = (id: string, date: number, createdAt: number, overrides: Partial<Expense> = {}): Expense => ({
  id,
  roomId: 'room',
  seasonId: 'season',
  title: id,
  date,
  createdAt,
  createdBy: 'user',
  splitMethod: 'equal',
  total: 100,
  items: [{ foodId: null, name: 'Item', basePrice: 100, consumers: [{ memberId: 'A', extraAmount: 0 }] }],
  payerIds: ['A'],
  payerAllocations: [{ memberId: 'A', amount: 100 }],
  isUtility: false,
  ...overrides,
});

test('history keeps a new backdated expense at the top of its selected day, below today', () => {
  const today = expense('today', new Date(2026, 7, 25, 8).getTime(), 300);
  const oldSameDay = expense('old', new Date(2026, 7, 24, 23).getTime(), 100);
  const newlyBackdated = expense('new-backdated', new Date(2026, 7, 24, 12).getTime(), 200);
  assert.deepEqual([oldSameDay, today, newlyBackdated].sort(compareExpensesByHistoryOrder).map((entry) => entry.id), [
    'today',
    'new-backdated',
    'old',
  ]);
});

test('payer breakdown preserves exact stored contributions', () => {
  const record = expense('multi', Date.now(), Date.now(), {
    total: 360,
    payerIds: ['A', 'B'],
    payerAllocations: [{ memberId: 'A', amount: 260 }, { memberId: 'B', amount: 100 }],
  });
  assert.deepEqual(resolveExpensePayerAllocations(record), [
    { memberId: 'A', amount: 260 },
    { memberId: 'B', amount: 100 },
  ]);
});

test('legacy equal payer fallback absorbs rounding and still sums to total', () => {
  const record = expense('legacy', Date.now(), Date.now(), {
    payerIds: ['A', 'B', 'C'],
    payerAllocations: undefined,
  });
  const allocations = resolveExpensePayerAllocations(record);
  assert.deepEqual(allocations.map((entry) => entry.amount), [33.33, 33.33, 33.34]);
  assert.equal(allocations.reduce((sum, entry) => sum + entry.amount, 0), 100);
});
