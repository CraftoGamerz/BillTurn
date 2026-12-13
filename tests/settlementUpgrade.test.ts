import test from 'node:test';
import assert from 'node:assert/strict';
import { Expense, Payment } from '../src/types';
import { calculateExpenseMemberShares, calculateMemberNet, calculatePayerAllocations, calculateExpenseTotal } from '../src/services/expenseService';
import { calculatePendingDebtsBetweenMembers, planSmallBalanceSettlements } from '../src/services/waterfallService';
import { deriveOverdue, groupingIssues, itemFunding, paymentCancellationOpen, paymentPlan, reassignItem, settlementExpenses } from '../src/services/settlementPolicy';

const day = 86400000;
const start = 1700000000000;
const expense = (id = 'e', seasonId = 'old'): Expense => ({ id, roomId: 'r', seasonId, title: 'Meal', date: start, createdAt: start, createdBy: 'a', splitMethod: 'equal', total: 300, payerIds: ['a'], payerAllocations: [{ memberId: 'a', amount: 300 }], items: [{ lineId: 'parent', foodId: null, name: 'Rice', basePrice: 100, consumers: ['a', 'b', 'c'].map(memberId => ({ memberId, extraAmount: 0 })) }] });
const paid = (id: string, amount: number, expenses: Expense[], previous: Payment[] = [], at = start + 22 * day): Payment => ({ id, roomId: 'r', seasonId: 'new', fromMemberId: 'b', toMemberId: 'a', amount, status: 'approved', method: 'Cash', createdAt: at, approvedAt: at, ...paymentPlan(expenses, previous, 'b', 'a', amount) });

test('repeated listener records never double-count, but separate equal purchases do', () => {
  const e = expense(); const p = paid('one', 40, [e]);
  assert.deepEqual(calculateMemberNet([e, e], 'b', [p, p]), calculateMemberNet([e], 'b', [p]));
  assert.deepEqual(calculatePendingDebtsBetweenMembers([e, e], [p, p], 'b', 'a'), calculatePendingDebtsBetweenMembers([e], [p], 'b', 'a'));
  assert.equal(calculateMemberNet([e, expense('separate')], 'b', [p]).net, -160);
});

test('unequal multi-payer contributions and reciprocal new expenses net only the pair', () => {
  const first = expense();
  first.payerIds = ['a', 'b']; first.payerAllocations = [{ memberId: 'a', amount: 220 }, { memberId: 'b', amount: 80 }];
  const second = { ...expense('second', 'new'), payerIds: ['b'], payerAllocations: [{ memberId: 'b', amount: 150 }], total: 150,
    items: [{ foodId: null, name: 'Unequal meal', basePrice: 150, amountMode: 'split-total' as const, consumers: ['a', 'b'].map(memberId => ({ memberId, extraAmount: 0 })), assignedAmounts: [{ memberId: 'a', amount: 50 }, { memberId: 'b', amount: 100 }] }] };
  const forward = calculatePendingDebtsBetweenMembers([first, second], [], 'b', 'a').reduce((n, d) => n + d.pendingAmount, 0);
  const reverse = calculatePendingDebtsBetweenMembers([first, second], [], 'a', 'b').reduce((n, d) => n + d.pendingAmount, 0);
  assert.equal(forward, 20); assert.equal(reverse, 50); // final A → B is 30
  const plan = paymentPlan([first, second], [], 'a', 'b', 10);
  const p: Payment = { id: 'partial', roomId: 'r', fromMemberId: 'a', toMemberId: 'b', amount: 10, method: 'Cash', status: 'approved', createdAt: start, ...plan };
  assert.equal(plan.offsetAllocations.reduce((n, a) => n + a.allocatedAmount, 0), 20);
  assert.equal(calculatePendingDebtsBetweenMembers([first, second], [p], 'a', 'b')[0].pendingAmount, 20);
  assert.equal(calculatePendingDebtsBetweenMembers([first, second], [p], 'c', 'a')[0].pendingAmount, 100);
  assert.equal(['a', 'b', 'c'].reduce((n, m) => n + calculateMemberNet([first, second], m, [p]).net, 0), 0);
});

test('carry forward references original source once across multiple cycles and partial payments', () => {
  const e = expense();
  const sources = settlementExpenses([e, { ...e }, expense('next', 'new')]);
  const p = paid('p', 40, sources);
  const debts = calculatePendingDebtsBetweenMembers(sources, [p], 'b', 'a');
  assert.equal(sources.length, 2);
  assert.equal(debts[0].pendingAmount, 60);
  assert.equal(debts[0].date, start);
  assert.equal(debts[0].sourceSeasonId, 'old');
  const p2 = paid('p2', 160, sources, [p]);
  assert.deepEqual(calculatePendingDebtsBetweenMembers(sources, [p, p2], 'b', 'a'), []);
  assert.equal(calculateMemberNet(sources, 'b', [p, p2]).net, 0);
});

test('accepted allocations are recomputed, overpayment becomes credit, balances conserve cents', () => {
  const e = expense();
  const one = paid('one', 80, [e]);
  const two = paid('two', 80, [e], [one]);
  assert.equal(two.allocations[0].allocatedAmount, 20);
  assert.equal(two.creditAmount, 60);
  assert.equal(calculatePendingDebtsBetweenMembers([e], [one, two], 'a', 'b')[0].pendingAmount, 60);
  assert.equal(['a', 'b', 'c'].reduce((s, id) => s + calculateMemberNet([e], id, [one, two]).net, 0), 0);
});

test('equal contributions and settlement preserve pennies including more payers than cents', () => {
  for (let n = 1; n < 20; n++) for (let c = 1; c < 30; c++) {
    const allocations = calculatePayerAllocations(c / 100, Array.from({ length: n }, (_, i) => `m${i}`), 'equal');
    assert.equal(allocations.reduce((s, a) => s + Math.round(a.amount * 100), 0), c);
    assert.ok(allocations.every(a => a.amount >= 0));
  }
  const e = expense();
  const p = paid('p', 99.99, [e]);
  const plans = planSmallBalanceSettlements([e], [p], ['a', 'b'], .01);
  assert.equal(plans[0].amount, .01);
  assert.equal(planSmallBalanceSettlements([e], [p, { ...p, id: 'wait', status: 'pending' }], ['a', 'b'], .01).length, 0);
});

test('sub-items are charged once and exact reassignment keeps parent and expense totals', () => {
  const e = expense();
  e.items.push({ lineId: 'child', parentLineId: 'parent', foodId: null, name: 'Sides', basePrice: 10, amountMode: 'split-total', consumers: ['a', 'b', 'c'].map(memberId => ({ memberId, extraAmount: 0 })) });
  e.total = 310; e.payerAllocations![0].amount = 310;
  assert.deepEqual(groupingIssues(e.items), []);
  const before = calculateExpenseTotal(e.items);
  e.items[0] = reassignItem(e.items[0], 'b', 25, 'c');
  assert.equal(calculateExpenseTotal(e.items), before);
  assert.equal(calculateExpenseMemberShares(e).b, 28.33);
  assert.throws(() => reassignItem(e.items[0], 'b', 400, 'c'));
  assert.deepEqual(groupingIssues(e.items), []);
  e.items[1].parentLineId = 'missing';
  assert.ok(groupingIssues(e.items).length);
  const funding = itemFunding(e);
  assert.equal(funding.reduce((s, row) => s + row.a, 0), 310);
  const tiny = { ...e, total: .05, payerIds: ['a', 'b', 'c'], payerAllocations: [{ memberId: 'a', amount: .02 }, { memberId: 'b', amount: .02 }, { memberId: 'c', amount: .01 }], items: [3, 1, 1].map(n => ({ foodId: null, name: 'Tiny', basePrice: n / 100, consumers: [{ memberId: 'a', extraAmount: 0 }] })) };
  const rows = itemFunding(tiny);
  assert.ok(rows.every(row => Object.values(row).every(n => n >= 0)));
  assert.deepEqual(rows.map(row => Math.round(Object.values(row).reduce((s, n) => s + n, 0) * 100)), [3, 1, 1]);
  for (const p of tiny.payerAllocations) assert.equal(rows.reduce((s, row) => s + Math.round(row[p.memberId] * 100), 0), Math.round(p.amount * 100));
});

test('legacy electricity stays analytics-only, new member bills settle normally', () => {
  const legacy = { ...expense(), isUtility: true };
  const current = { ...legacy, utilitySettlementVersion: 1 as const };
  assert.equal(calculateMemberNet([legacy], 'b').net, 0);
  assert.equal(calculateMemberNet([current], 'b').net, -100);
  const p = paid('p', 100, [current]);
  assert.equal(calculatePendingDebtsBetweenMembers([current], [p], 'b', 'a').length, 0);
});

test('overdue requires age AND negative net; accepted 20 percent recovers without immediate relapse', () => {
  const e = expense();
  assert.equal(deriveOverdue([e], [], 'b', {}, start + 21 * day).active, false);
  assert.equal(deriveOverdue([e], [], 'b', {}, start + 22 * day).active, true);
  assert.equal(deriveOverdue([e], [], 'a', {}, start + 22 * day).active, false);
  const p = paid('p', 19, [e]);
  assert.equal(deriveOverdue([e], [p], 'b', {}, start + 23 * day).active, true);
  const p2 = paid('p2', 1, [e], [p], start + 23 * day);
  assert.equal(deriveOverdue([e], [p, p2], 'b', {}, start + 40 * day).active, false);
  assert.equal(deriveOverdue([e], [{ ...p, status: 'pending' }], 'b', {}, start + 23 * day).active, true);
  assert.equal(deriveOverdue([e], [p, p2], 'b', { overdueRecoveryPercent: 30 }, start + 40 * day).active, true);
  const later = { ...expense('later'), date: start + 24 * day, createdAt: start + 24 * day };
  assert.equal(deriveOverdue([e, later], [p, p2], 'b', {}, start + 46 * day).active, true);
  assert.equal(paymentCancellationOpen({ ...p, status: 'pending' }, {}, p.createdAt + day), false);
  assert.equal(deriveOverdue([e], [paid('full', 100, [e])], 'b', {}, start + 40 * day).active, false);
  assert.equal(deriveOverdue([e], [], 'b', { overdueDays: 30 }, start + 22 * day).active, false);
  const expired = { ...p, status: 'pending' as const };
  assert.equal(paymentCancellationOpen(expired, { expenseEditWindowHours: 48 }, p.createdAt + day), true);
});

test('large-history overdue derivation conserves net without quadratic expense rescans', () => {
  const entries = Array.from({ length: 10000 }, (_, index) => ({ ...expense(`e${index}`), createdAt: start + index, date: start + index }));
  const began = performance.now();
  const state = deriveOverdue(entries, [], 'b', {}, start + 40 * day);
  assert.equal(state.overdueAmount, 1000000);
  assert.equal(state.net, -1000000);
  assert.ok(performance.now() - began < 3000);
});

test('dismissed transfers do not reopen cleared overdue dues when fresh expenses are still unpaid',()=>{
  const now=start+23*day;
  const older=expense('old');
  const fresh={...expense('new','new'),date:now-day,createdAt:now-day};
  const entries=[fresh,older];
  const accepted=paid('received',100,entries,[],now);
  const dismissed:Payment[]=(['rejected','cancelled'] as const).map(status=>({...accepted,id:status,status}));
  assert.equal(deriveOverdue(entries,dismissed,'b',{},now).active,true);
  const state=deriveOverdue(entries,[...dismissed,accepted],'b',{},now);
  assert.equal(state.net,-100);
  assert.equal(state.active,false);
  assert.equal(state.overdueAmount,0);
});
test('a surplus only becomes overdue after acceptance, never while awaiting review',()=>{
  const at=start+25*day;
  const credit={...paid('credit',50,[],[],at),createdAt:start};
  assert.equal(deriveOverdue([],[credit],'a',{},at).active,false);
  assert.equal(deriveOverdue([],[credit],'a',{},at+22*day).active,true);
});
