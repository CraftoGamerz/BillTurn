import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGuestInsights, normalizeGuestName } from '../src/services/guestInsights';
import { Expense } from '../src/types';

const expense = (id: string, name: string, guestId: string, sponsorMemberId: string, date: number, basePrice: number): Expense => ({
  id,
  roomId: 'room',
  seasonId: 'season',
  title: `Meal ${id}`,
  date,
  createdAt: date,
  createdBy: 'member-a',
  splitMethod: 'equal',
  total: basePrice,
  payerIds: ['member-a'],
  guests: [{ id: guestId, name, sponsorMemberId }],
  items: [{
    foodId: null,
    name: 'Biryani',
    basePrice,
    amountMode: 'per-person',
    consumers: [{ memberId: guestId, quantity: 1, extraAmount: 0 }],
  }],
});

test('guest names normalize case and repeated whitespace', () => {
  assert.equal(normalizeGuestName('  Rafi   Ahmed '), 'rafi ahmed');
  assert.equal(normalizeGuestName('RAFI AHMED'), 'rafi ahmed');
});

test('same-name guest entries aggregate exact item cost across expenses', () => {
  const insights = buildGuestInsights([
    expense('one', 'Rafi Ahmed', 'guest-1', 'member-a', 100, 120),
    expense('two', '  rafi   ahmed ', 'guest-2', 'member-b', 200, 80),
  ]);
  assert.equal(insights.length, 1);
  assert.equal(insights[0].visitCount, 2);
  assert.equal(insights[0].entryCount, 2);
  assert.equal(insights[0].totalAmount, 200);
  assert.deepEqual(insights[0].sponsorMemberIds, ['member-a', 'member-b']);
  assert.deepEqual(insights[0].itemNames, ['Biryani']);
  assert.equal(insights[0].visits[0].expenseId, 'two');
});
