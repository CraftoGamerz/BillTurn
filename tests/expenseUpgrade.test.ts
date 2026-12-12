import test from 'node:test';
import assert from 'node:assert/strict';
import { Expense, Member, Room } from '../src/types';
import { canViewAllHistory, expenseAudience } from '../src/services/expensePrivacy';
import { privacyMigration } from '../src/services/privacyMigration';
import { catalogueJson, parseCatalogueJson } from '../src/services/catalogueJson';
import { findDuplicateItems } from '../src/services/expenseDuplicates';
import { normalizeMoneyInput } from '../src/services/moneyInput';
import { calculatePayerAllocations } from '../src/services/expenseService';
import { buildGuestInsights } from '../src/services/guestInsights';
import { combinedSyncHealth } from '../src/services/syncHealth';
import { expenseItemIssues } from '../src/services/expenseValidation';
import { calculateExpenseTotal, calculateExpenseMemberShares, calculateExpenseDebtTransfers } from '../src/services/expenseService';

const expense: Expense = {
  id: 'old', roomId: 'r', seasonId: 's', createdBy: 'owner', date: new Date(2026, 8, 9, 12).getTime(), createdAt: 1,
  title: 'Dinner', splitMethod: 'equal', total: 240, payerIds: ['r_a'],
  items: [{ foodId: 'food', name: 'Biryani', basePrice: 120, consumers: [{ memberId: 'r_a', extraAmount: 0 }, { memberId: 'r_b', extraAmount: 0 }] }],
};
test('room snapshots cannot mask an expense listener failure or offline cache', () => {
  assert.equal(combinedSyncHealth(['live', 'error']), 'error');
  assert.equal(combinedSyncHealth(['live', 'offline']), 'offline');
  assert.equal(combinedSyncHealth(['live', 'connecting']), 'connecting');
  assert.equal(combinedSyncHealth(['live', 'live']), 'live');
});
test('fixed contribution survives blur before items and computes later remainder', () => {
  const fixed = normalizeMoneyInput('260.');
  assert.equal(fixed.amount, 260);
  calculatePayerAllocations(0, ['a', 'b'], 'auto-remaining', { a: fixed.amount });
  assert.deepEqual(calculatePayerAllocations(360, ['a', 'b'], 'auto-remaining', { a: fixed.amount }), [{ memberId: 'a', amount: 260 }, { memberId: 'b', amount: 100 }]);
});
test('duplicate consumption is detected across creators, titles and catalogue IDs', () => {
  assert.deepEqual(findDuplicateItems({ ...expense, id: 'new', items: [{ ...expense.items[0], foodId: null, name: ' biryani ', consumers: [expense.items[0].consumers[1]] }] }, [expense]), [' biryani ']);
  assert.deepEqual(findDuplicateItems(expense, [expense]), []);
  assert.deepEqual(findDuplicateItems({ ...expense, id: 'new', date: expense.date + 86400000 }, [expense]), []);
  assert.deepEqual(findDuplicateItems({ ...expense, id: 'new', seasonId: 'other' }, [expense]), []);
  assert.deepEqual(findDuplicateItems({ ...expense, id: 'new', items: [{ ...expense.items[0], consumers: [{ memberId: 'r_c', extraAmount: 0 }] }] }, [expense]), []);
});
test('additional foods match separately entered items', () => {
  const old = { ...expense, items: [{ ...expense.items[0], name: 'Rice', consumers: [{ memberId: 'r_b', extraAmount: 0, additionalFoods: [{ foodId: null, name: 'Biryani', price: 120 }] }] }] };
  assert.deepEqual(findDuplicateItems({ ...expense, id: 'new' }, [old]), ['Biryani']);
});
test('duplicate shared-item signatures use the same rounded cents as accounting', () => {
  const shared = { ...expense, items: [{ ...expense.items[0], amountMode: 'split-total' as const, basePrice: 241 }] };
  const separate = { ...expense, id: 'new', items: [{ ...expense.items[0], basePrice: 120.5 }] };
  assert.deepEqual(findDuplicateItems(separate, [shared]), ['Biryani']);
});
test('owner and explicit privacy grant differ from a promoted admin role', () => {
  const room = { ownerIds: ['owner'] } as Room;
  const member = { userId: 'a', isActive: true, role: 'admin' } as Member;
  assert.equal(canViewAllHistory(room, member), false);
  assert.equal(canViewAllHistory(room, { ...member, canViewAllExpenses: true }), true);
  assert.equal(canViewAllHistory(room, { ...member, userId: 'owner' }), true);
  assert.equal(canViewAllHistory(room, { ...member, role: 'member', canViewAllExpenses: true }), false);
  assert.equal(canViewAllHistory(room, { ...member, isActive: false, userId: 'owner' }), false);
});
test('audience contains payer, creator and guest sponsor, never a guest identity', () => {
  const withGuest = { ...expense, guests: [{ id: 'guest_1', name: 'Ali', sponsorMemberId: 'r_c' }], items: [{ ...expense.items[0], consumers: [{ memberId: 'guest_1', extraAmount: 0 }] }] };
  assert.deepEqual(expenseAudience(withGuest), ['r_a', 'r_c', 'r_owner']);
  const migrated = privacyMigration([withGuest], [], []);
  assert.deepEqual(migrated[0].involvedMemberIds, expenseAudience(withGuest));
  assert.equal(withGuest.total, 240);
});
test('catalogue JSON roundtrips, validates hostile input and accepts variable prices', () => {
  const row = { id: 'f', roomId: 'r', name: 'Tea', category: 'Food', defaultPrice: null, isActive: true };
  assert.equal(parseCatalogueJson(catalogueJson([row]))[0].defaultPrice, null);
  assert.throws(() => parseCatalogueJson('{broken'));
  assert.throws(() => parseCatalogueJson(JSON.stringify([{ ...row, defaultPrice: -1 }])));
  assert.throws(() => parseCatalogueJson(JSON.stringify([{ ...row, id: '../bad' }])));
  assert.throws(() => parseCatalogueJson(JSON.stringify([row, { ...row, id: 'other', name: ' tea ' }])));
  assert.throws(() => parseCatalogueJson(JSON.stringify([{ ...row, isActive: 'yes' }])));
});
test('deleted guest identities disappear from analytics without removing sponsor charges', () => {
  const withGuest = { ...expense, guests: [{ id: 'guest_1', name: 'Deleted guest', sponsorMemberId: 'r_c', historyDeleted: true }] };
  assert.equal(buildGuestInsights([withGuest]).length, 0);
  assert.deepEqual(withGuest.payerIds, expense.payerIds);
  assert.equal(withGuest.total, expense.total);
});
test('mixed shared/individual items, guests, quantities and extras conserve every paise', () => {
  for (const mode of ['per-person', 'split-total'] as const) {
    for (let people = 2; people <= 7; people++) {
      for (const basePrice of [0, 10.01, 120.5, 999.99]) {
        const ids = Array.from({ length: people }, (_, i) => `r_${i}`);
        const items = [{ name: 'Meal', foodId: null, basePrice, amountMode: mode, consumers: [...ids, 'guest_1'].map((memberId, i) => ({ memberId, quantity: i % 3 + 1, extraAmount: i * 0.17, ...(i === 1 ? { overrideFood: { foodId: null, name: 'Alternative', price: 11.23 } } : {}), additionalFoods: [{ foodId: null, name: 'Tea', price: 8.13, quantity: 2, extraAmount: 0.11 }] })) }];
        const total = calculateExpenseTotal(items);
        const draft: Expense = { ...expense, items, total, guests: [{ id: 'guest_1', name: 'Guest', sponsorMemberId: ids[0] }], payerIds: ids.slice(0, 2), payerAllocations: calculatePayerAllocations(total, ids.slice(0, 2), 'auto-remaining', { [ids[0]]: Math.floor(total / 3) }) };
        const shares = calculateExpenseMemberShares(draft);
        assert.equal(Math.round(Object.values(shares).reduce((sum, amount) => sum + amount, 0) * 100), Math.round(total * 100));
        const transfers = calculateExpenseDebtTransfers(draft);
        for (const id of ids) {
          const paid = draft.payerAllocations!.find(p => p.memberId === id)?.amount || 0;
          const outgoing = transfers.filter(t => t.debtorMemberId === id).reduce((sum, t) => sum + t.amount, 0);
          const incoming = transfers.filter(t => t.creditorMemberId === id).reduce((sum, t) => sum + t.amount, 0);
          assert.equal(Math.round((incoming - outgoing) * 100), Math.round((paid - shares[id]) * 100));
        }
        assert.deepEqual(expenseItemIssues(items, new Set([...ids, 'guest_1'])), []);
      }
    }
  }
});
test('expense validation identifies empty, invalid and duplicate consumer selections', () => {
  const item = expense.items[0];
  const ids = new Set(['r_a', 'r_b']);
  assert.ok(expenseItemIssues([{ ...item, consumers: [] }], ids)[0].includes('Select'));
  assert.ok(expenseItemIssues([{ ...item, basePrice: Infinity }], ids).length);
  assert.ok(expenseItemIssues([{ ...item, consumers: [item.consumers[0], item.consumers[0]] }], ids).length);
  assert.ok(expenseItemIssues([{ ...item, consumers: [{ memberId: 'guest_unknown', extraAmount: 0 }] }], ids).length);
});
