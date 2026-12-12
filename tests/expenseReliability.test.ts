import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { assertExpenseAmounts, assertExpenseOptions, expenseTitleIssue, expenseWindowOpen, expenseRequestFingerprint } from '../src/services/expensePolicy';
import { createSearchIndex, expenseSearchFields, expenseInvolves, validDateFilter, localDateKey } from '../src/services/search';
import { expenseItemIssues } from '../src/services/expenseValidation';
import { Expense } from '../src/types';

export const example: Expense = { id: 'first', roomId: 'r', seasonId: 's', title: 'Dinner biryani', createdBy: 'a', createdAt: Date.now(), date: Date.now(), total: 120, splitMethod: 'equal', payerIds: ['r_a'], payerAllocations: [{ memberId: 'r_a', amount: 120 }], items: [{ foodId: 'food', name: 'Biryani', basePrice: 120, consumers: [{ memberId: 'r_b', extraAmount: 0 }] }], isUtility: false };

test('invalid titles, amounts, duplicate payers and NaN additional charges are rejected', () => {
  for (const title of ['', '  ', 'a\nb', 'a\rb', 'x'.repeat(121)]) assert.ok(expenseTitleIssue(title));
  assert.equal(expenseTitleIssue('Dinner 2'), null);
  for (const amount of [NaN, Infinity, -1, 0, 10000001]) assert.throws(() => assertExpenseAmounts(amount, amount, ['r_a'], new Set(['r_a'])));
  assert.throws(() => assertExpenseAmounts(120, 120, ['r_a', 'r_a'], new Set(['r_a'])));
  assert.throws(() => assertExpenseAmounts(120, 120, ['r_a'], new Set(['r_a']), [{ memberId: 'r_a', amount: NaN }]));
  assert.throws(() => assertExpenseAmounts(120, 120, ['r_a'], new Set(['r_a']), [{ memberId: 'r_a', amount: 119.99 }]));
  assert.doesNotThrow(() => assertExpenseAmounts(120, 120, ['r_a'], new Set(['r_a']), [{ memberId: 'r_a', amount: 120 }]));
  const items = structuredClone(example.items);
  items[0].consumers[0].additionalFoods = [{ foodId: null, name: 'Egg', price: 10, extraAmount: NaN }];
  assert.ok(expenseItemIssues(items, new Set(['r_b'])).length);
  const legacyItems = structuredClone(example.items);
  legacyItems[0].name = 'x'.repeat(500);
  assert.deepEqual(expenseItemIssues(legacyItems, new Set(['r_b'])), []);
  assert.throws(() => assertExpenseOptions('equal', [{ id: 'guest_1', name: 'Guest', sponsorMemberId: 'inactive' }], new Set(['a'])));
  assert.throws(() => assertExpenseOptions('manual', [], new Set(['a']), '', { periodStart: '2026-02-30', periodEnd: '2026-03-01' }));
});

test('edit window uses original creation time and expires at the configured boundary', () => {
  assert.equal(expenseWindowOpen({ createdAt: 1000 }, {}, 1000 + 24 * 3600000 - 1), true);
  assert.equal(expenseWindowOpen({ createdAt: 1000 }, {}, 1000 + 24 * 3600000), false);
  assert.equal(expenseWindowOpen({ createdAt: 1000 }, { expenseEditWindowHours: 48 }, 1000 + 25 * 3600000), true);
});

test('search ranks exact before typo matches, handles accents and transpositions, and keeps numbers exact', () => {
  const records = ['Biryani dinner', 'Biriyani dinner', 'Café tea', 'Dinner 120', 'Dinner 1200'];
  const search = createSearchIndex(records, value => [value]);
  assert.equal(search('biryani')[0], 'Biryani dinner');
  assert.equal(search('biryain')[0], 'Biryani dinner');
  assert.deepEqual(search('cafe'), ['Café tea']);
  assert.deepEqual(search('dinner 120.00'), ['Dinner 120']);
  assert.deepEqual(search('dinner nonsense'), []);
});

test('add edit delete rebuilds history search; dates and member scope preserve legacy data', () => {
  const added = [example];
  assert.equal(createSearchIndex(added, e => expenseSearchFields(e, [], []))('biryain').length, 1);
  const edited = [{ ...example, title: 'Lunch', items: [{ ...example.items[0], name: 'Rice' }] }];
  const search = createSearchIndex(edited, e => expenseSearchFields(e, [], []));
  assert.equal(search('biryani').length, 0);
  assert.equal(search('lunch rice').length, 1);
  assert.equal(createSearchIndex<Expense>([], e => expenseSearchFields(e, [], []))('lunch').length, 0);
  assert.equal(expenseInvolves(example, 'r_b'), true);
  assert.equal(expenseInvolves(example, 'r_c'), false);
  assert.equal(validDateFilter('2026-02-30'), false);
  assert.equal(validDateFilter(localDateKey(example.date)), true);
  assert.equal(expenseRequestFingerprint(example), expenseRequestFingerprint({ ...example, id: 'different', createdAt: example.createdAt + 10 }));
});

test('indexed search scans complete 10000-entry history before UI pagination', () => {
  const records = Array.from({ length: 10000 }, (_, i) => ({ title: `Meal ${i}`, detail: i === 9999 ? 'Biryani special' : 'Rice regular' }));
  const search = createSearchIndex(records, record => [record.title, record.detail]);
  const start = performance.now();
  for (let i = 0; i < 20; i++) assert.deepEqual(search('biryain special'), [records[9999]]);
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 3000, `20 complete searches took ${elapsed}ms`);
  console.log(`10000 records: 20 typo searches in ${elapsed.toFixed(1)}ms`);
});
