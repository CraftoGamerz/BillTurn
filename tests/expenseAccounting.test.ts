import test from 'node:test';
import assert from 'node:assert/strict';
import { Expense, ExpenseItem, Payment } from '../src/types';
import {
  calculateConsumerCost,
  calculateExpenseDebtTransfers,
  calculateExpenseMemberShares,
  calculateExpenseTotal,
  calculatePayerAllocations,
} from '../src/services/expenseService';
import { calculatePairPaymentAmounts, calculatePendingDebtsBetweenMembers, planSmallBalanceSettlements } from '../src/services/waterfallService';

const makeEqualItem = (memberIds: string[], price = 120): ExpenseItem => ({
  foodId: 'biryani',
  name: 'Biryani',
  basePrice: price,
  amountMode: 'per-person',
  consumers: memberIds.map((memberId) => ({ memberId, extraAmount: 0, quantity: 1 })),
});

const makeExpense = (overrides: Partial<Expense> = {}): Expense => ({
  id: 'expense-1',
  roomId: 'room',
  seasonId: 'season',
  title: 'Dinner',
  date: new Date(2026, 7, 24, 12).getTime(),
  createdAt: new Date(2026, 7, 25, 12).getTime(),
  createdBy: 'user-a',
  splitMethod: 'manual',
  total: 360,
  items: [makeEqualItem(['A', 'B', 'C'])],
  payerIds: ['A', 'B'],
  payerAllocations: [
    { memberId: 'A', amount: 260 },
    { memberId: 'B', amount: 100 },
  ],
  isUtility: false,
  ...overrides,
});

test('a co-payer covers their own food first (₹260/₹100/₹0 regression)', () => {
  const expense = makeExpense();
  assert.deepEqual(calculateExpenseMemberShares(expense), { A: 120, B: 120, C: 120 });
  assert.deepEqual(calculateExpenseDebtTransfers(expense), [
    { debtorMemberId: 'B', creditorMemberId: 'A', amount: 20 },
    { debtorMemberId: 'C', creditorMemberId: 'A', amount: 120 },
  ]);

  assert.equal(calculatePendingDebtsBetweenMembers([expense], [], 'B', 'A')[0]?.pendingAmount, 20);
  assert.equal(calculatePendingDebtsBetweenMembers([expense], [], 'A', 'B').length, 0);
  assert.equal(calculatePendingDebtsBetweenMembers([expense], [], 'C', 'A')[0]?.pendingAmount, 120);
  assert.equal(calculatePendingDebtsBetweenMembers([expense], [], 'C', 'B').length, 0);
});

test('multi-payer surplus covers only the remaining members (₹250/₹150 across four ₹100 shares)', () => {
  const expense = makeExpense({
    total: 400,
    items: [makeEqualItem(['A', 'B', 'C', 'D'], 100)],
    payerIds: ['A', 'B'],
    payerAllocations: [{ memberId: 'A', amount: 250 }, { memberId: 'B', amount: 150 }],
  });

  assert.deepEqual(calculateExpenseDebtTransfers(expense), [
    { debtorMemberId: 'C', creditorMemberId: 'A', amount: 100 },
    { debtorMemberId: 'D', creditorMemberId: 'A', amount: 50 },
    { debtorMemberId: 'D', creditorMemberId: 'B', amount: 50 },
  ]);
  assert.equal(calculatePendingDebtsBetweenMembers([expense], [], 'B', 'A').length, 0);
  assert.equal(calculatePendingDebtsBetweenMembers([expense], [], 'C', 'A')[0]?.pendingAmount, 100);
  assert.equal(calculatePendingDebtsBetweenMembers([expense], [], 'D', 'A')[0]?.pendingAmount, 50);
  assert.equal(calculatePendingDebtsBetweenMembers([expense], [], 'D', 'B')[0]?.pendingAmount, 50);
});

test('multiple creditors are matched deterministically without reciprocal debts', () => {
  const item = makeEqualItem(['A', 'B', 'C', 'D'], 25);
  const expense = makeExpense({
    total: 100,
    items: [item],
    payerIds: ['A', 'B'],
    payerAllocations: [{ memberId: 'A', amount: 60 }, { memberId: 'B', amount: 40 }],
  });
  assert.deepEqual(calculateExpenseDebtTransfers(expense), [
    { debtorMemberId: 'C', creditorMemberId: 'A', amount: 25 },
    { debtorMemberId: 'D', creditorMemberId: 'A', amount: 10 },
    { debtorMemberId: 'D', creditorMemberId: 'B', amount: 15 },
  ]);
});

test('approved waterfall allocations reduce only the canonical pair debt', () => {
  const expense = makeExpense();
  const payment: Payment = {
    id: 'payment-1',
    roomId: 'room',
    seasonId: 'season',
    fromMemberId: 'B',
    toMemberId: 'A',
    amount: 5,
    method: 'UPI',
    status: 'approved',
    allocations: [{ expenseId: expense.id, allocatedAmount: 5, remainingExpenseDebt: 15 }],
    createdAt: Date.now(),
  };
  const debt = calculatePendingDebtsBetweenMembers([expense], [payment], 'B', 'A')[0];
  assert.equal(debt.originalShareAmount, 20);
  assert.equal(debt.alreadyPaidAmount, 5);
  assert.equal(debt.pendingAmount, 15);
});

test('split-total charges a shared item once and assigns remainder cents exactly', () => {
  const item: ExpenseItem = {
    foodId: 'shared',
    name: 'One shared item',
    basePrice: 100,
    amountMode: 'split-total',
    consumers: ['A', 'B', 'C'].map((memberId) => ({ memberId, extraAmount: 0, quantity: 1 })),
  };
  assert.deepEqual(['A', 'B', 'C'].map((id) => calculateConsumerCost(item, id)), [33.34, 33.33, 33.33]);
  assert.equal(calculateExpenseTotal([item]), 100);
});

test('guest consumption is charged to its sponsor without creating a guest ledger account', () => {
  const expense = makeExpense({
    total: 150,
    guests: [{ id: 'guest_1', name: 'Visitor', sponsorMemberId: 'A' }],
    items: [makeEqualItem(['A', 'B', 'guest_1'], 50)],
    payerIds: ['A'],
    payerAllocations: [{ memberId: 'A', amount: 150 }],
  });
  assert.deepEqual(calculateExpenseMemberShares(expense), { A: 100, B: 50 });
  assert.deepEqual(calculateExpenseDebtTransfers(expense), [
    { debtorMemberId: 'B', creditorMemberId: 'A', amount: 50 },
  ]);
  assert.equal(calculateExpenseDebtTransfers(expense).some((entry) => entry.debtorMemberId.startsWith('guest_')), false);
});

test('fixed plus rest payer split allocates the remainder exactly across every other payer', () => {
  const allocations = calculatePayerAllocations(360, ['payer-a', 'payer-b', 'payer-c'], 'auto-remaining', { 'payer-a': 100 });
  assert.deepEqual(allocations, [
    { memberId: 'payer-a', amount: 100 },
    { memberId: 'payer-b', amount: 130 },
    { memberId: 'payer-c', amount: 130 },
  ]);
  assert.equal(allocations.reduce((sum, allocation) => sum + allocation.amount, 0), 360);
});

test('paying someone who owes you creates credit instead of forgiving their debt', () => {
  assert.deepEqual(calculatePairPaymentAmounts(0, 100, 50), {
    automaticOffset: 0,
    directDebtAfterOffset: 0,
    creditAmount: 50,
  });

  const expense = makeExpense(); // B owes A ₹20.
  const payment: Payment = {
    id: 'reverse-direction-payment',
    roomId: 'room',
    seasonId: 'season',
    fromMemberId: 'A',
    toMemberId: 'B',
    amount: 5,
    creditAmount: 5,
    method: 'Cash',
    status: 'approved',
    allocations: [],
    offsetAllocations: [],
    createdAt: Date.now(),
  };
  const debts = calculatePendingDebtsBetweenMembers([expense], [payment], 'B', 'A');
  assert.equal(debts.reduce((sum, debt) => sum + debt.pendingAmount, 0), 25);
});

test('reciprocal debts are offset before an outgoing transfer becomes credit', () => {
  assert.deepEqual(calculatePairPaymentAmounts(30, 100, 50), {
    automaticOffset: 30,
    directDebtAfterOffset: 0,
    creditAmount: 50,
  });
  assert.deepEqual(calculatePairPaymentAmounts(100, 20, 50), {
    automaticOffset: 20,
    directDebtAfterOffset: 80,
    creditAmount: 0,
  });
});

test('admin settlement clears only pair remainders within the configured limit', () => {
  const expense = makeExpense(); // B owes A ₹20; C owes A ₹120.
  const plans = planSmallBalanceSettlements([expense], [], ['C', 'B', 'A'], 25);
  assert.equal(plans.length, 1);
  assert.equal(plans[0].fromMemberId, 'B');
  assert.equal(plans[0].toMemberId, 'A');
  assert.equal(plans[0].amount, 20);
  assert.deepEqual(plans[0].allocations, [{ expenseId: expense.id, allocatedAmount: 20, remainingExpenseDebt: 0 }]);

  const adjustment: Payment = {
    id: 'admin-adjustment', roomId: 'room', seasonId: 'season',
    fromMemberId: plans[0].fromMemberId, toMemberId: plans[0].toMemberId,
    amount: plans[0].amount, method: 'Admin settlement', status: 'approved',
    allocations: plans[0].allocations, offsetAllocations: plans[0].offsetAllocations,
    isAdminAdjustment: true, approvedByMemberId: 'A', createdAt: Date.now(),
  };
  assert.equal(calculatePendingDebtsBetweenMembers([expense], [adjustment], 'B', 'A').length, 0);
  assert.equal(calculatePendingDebtsBetweenMembers([expense], [adjustment], 'C', 'A')[0]?.pendingAmount, 120);
  assert.equal(planSmallBalanceSettlements([expense], [], ['A', 'B', 'C'], 19).length, 0);
});

test('admin settlement skips a pair with an unconfirmed payment request', () => {
  const expense = makeExpense();
  const pending: Payment = {
    id: 'pending', roomId: 'room', seasonId: 'season', fromMemberId: 'B', toMemberId: 'A',
    amount: 5, method: 'UPI', status: 'pending', allocations: [], createdAt: Date.now(),
  };
  assert.equal(planSmallBalanceSettlements([expense], [pending], ['A', 'B'], 25).length, 0);
});
