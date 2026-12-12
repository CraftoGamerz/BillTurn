import { Expense, Payment, PendingItemDebt, PaymentAllocation } from '../types';
import { calculateExpenseDebtTransfers, settlementEligible } from './expenseService';

export interface PairPaymentAmounts {
  automaticOffset: number;
  directDebtAfterOffset: number;
  creditAmount: number;
}

/**
 * Plans the money direction for a payment between two members. Reciprocal
 * expense debts cancel each other, but an actual transfer never reduces debt
 * owed to the payer. Any amount beyond the payer's net debt becomes credit
 * owed back to them.
 */
export function calculatePairPaymentAmounts(
  payerOwesRecipient: number,
  recipientOwesPayer: number,
  requestedAmount: number,
): PairPaymentAmounts {
  const forwardCents = Math.max(0, Math.round(payerOwesRecipient * 100));
  const reverseCents = Math.max(0, Math.round(recipientOwesPayer * 100));
  const requestedCents = Math.max(0, Math.round(requestedAmount * 100));
  const offsetCents = Math.min(forwardCents, reverseCents);
  const directDebtCents = Math.max(0, forwardCents - offsetCents);
  return {
    automaticOffset: offsetCents / 100,
    directDebtAfterOffset: directDebtCents / 100,
    creditAmount: Math.max(0, requestedCents - directDebtCents) / 100,
  };
}

/**
 * Calculates pending itemized debts owed from debtorMemberId to creditorMemberId.
 * For each expense:
 * 1. Calculate debtor's total share of the expense items.
 * 2. Calculate creditor's contribution fraction or share.
 * 3. Deduct already approved payment allocations.
 * 4. Sort resulting pending items by date ASCENDING (oldest first).
 */
export function calculatePendingDebtsBetweenMembers(
  expenses: Expense[],
  approvedPayments: Payment[],
  debtorMemberId: string,
  creditorMemberId: string
): PendingItemDebt[] {
  expenses = [...new Map(expenses.map(e => [e.id, e])).values()];
  approvedPayments = [...new Map(approvedPayments.map(p => [p.id, p])).values()];
  return resolveDebts(expenses, approvedPayments, debtorMemberId, creditorMemberId);
}

// Index one snapshot for multi-person views. Keep no ledger data across edits or room switches.
export function buildDebtLookup(expenses: Expense[], payments: Payment[]) {
  type Bucket = { expenses: Expense[]; amounts: Map<Expense, number>; payments: Payment[] };
  const pairs = new Map<string, Map<string, Bucket>>();
  function pair(from: string, to: string) {
    let row = pairs.get(from);
    if (!row) pairs.set(from, row = new Map());
    let bucket = row.get(to);
    if (!bucket) row.set(to, bucket = { expenses: [], amounts: new Map(), payments: [] });
    return bucket;
  }
  for (const expense of new Map(expenses.map(e => [e.id, e])).values()) {
    if (!settlementEligible(expense)) continue;
    for (const transfer of calculateExpenseDebtTransfers(expense)) {
      const bucket = pair(transfer.debtorMemberId, transfer.creditorMemberId);
      if (bucket.amounts.has(expense)) continue;
      bucket.expenses.push(expense);
      bucket.amounts.set(expense, transfer.amount);
    }
  }
  for (const payment of new Map(payments.map(p => [p.id, p])).values()) {
    if (payment.status !== 'approved') continue;
    const { fromMemberId: from, toMemberId: to } = payment;
    pair(from, to).payments.push(payment);
    if (from !== to) pair(to, from).payments.push(payment);
  }
  return (from: string, to: string) => {
    const bucket = pairs.get(from)?.get(to);
    return bucket ? resolveDebts(bucket.expenses, bucket.payments, from, to, bucket.amounts) : [];
  };
}

function resolveDebts(expenses: Expense[], approvedPayments: Payment[], debtorMemberId: string,
  creditorMemberId: string, amounts?: Map<Expense, number>): PendingItemDebt[] {
  const pendingDebts: PendingItemDebt[] = [];

  // Map of allocated amounts per expense from approved payments
  const allocatedPerExpense: Record<string, number> = {};
  // A payment can also net an expense owed in the opposite direction. These
  // allocations belong to the creditor-to-debtor payment record, but reduce
  // this debtor's original expense debt once that payment is approved.
  const offsetPerExpense: Record<string, number> = {};
  approvedPayments.forEach((p) => {
    if (p.status === 'approved' && p.fromMemberId === debtorMemberId && p.toMemberId === creditorMemberId) {
      p.allocations.forEach((alloc) => {
        allocatedPerExpense[alloc.expenseId] = (allocatedPerExpense[alloc.expenseId] || 0) + alloc.allocatedAmount;
      });
    }
    if (p.status === 'approved' && p.fromMemberId === creditorMemberId && p.toMemberId === debtorMemberId) {
      (p.offsetAllocations || []).forEach((alloc) => {
        offsetPerExpense[alloc.expenseId] = (offsetPerExpense[alloc.expenseId] || 0) + alloc.allocatedAmount;
      });
    }
  });

  // First net every participant's contribution against their own consumption.
  // Only a true positive remainder is allowed to make somebody a creditor.
  expenses.forEach((expense) => {
    if (!settlementEligible(expense)) return;
    const originalOwedToCreditor = amounts ? amounts.get(expense) : calculateExpenseDebtTransfers(expense).find(
      (entry) => entry.debtorMemberId === debtorMemberId
        && entry.creditorMemberId === creditorMemberId
    )?.amount;
    if (originalOwedToCreditor === undefined) return;

    const alreadyPaid = (allocatedPerExpense[expense.id] || 0) + (offsetPerExpense[expense.id] || 0);
    const remainingDebt = Math.max(0, Math.round((originalOwedToCreditor - alreadyPaid) * 100) / 100);

    if (remainingDebt > 0) {
      pendingDebts.push({
        sourceSeasonId: expense.seasonId,
        expenseId: expense.id,
        expenseTitle: expense.title,
        date: expense.date,
        debtorMemberId,
        creditorMemberId,
        originalShareAmount: originalOwedToCreditor,
        alreadyPaidAmount: alreadyPaid,
        pendingAmount: remainingDebt,
        description: `Owed for "${expense.title}" (${new Date(expense.date).toLocaleDateString()})`,
      });
    }
  });

  // An approved overpayment is a room credit: the original recipient now owes
  // that surplus back to the payer. Keep it as a synthetic settlement item so
  // it can be repaid through the same normal payment flow.
  approvedPayments.forEach((payment) => {
    if (payment.status !== 'approved' || payment.fromMemberId !== creditorMemberId || payment.toMemberId !== debtorMemberId) return;
    const allocated = payment.allocations.reduce((sum, allocation) => sum + allocation.allocatedAmount, 0);
    const originalCredit = Math.max(0, Math.round(((payment.creditAmount ?? (payment.amount - allocated)) * 100)) / 100);
    if (originalCredit <= 0) return;
    const creditId = `credit_${payment.id}`;
    const repaid = (allocatedPerExpense[creditId] || 0) + (offsetPerExpense[creditId] || 0);
    const remaining = Math.max(0, Math.round((originalCredit - repaid) * 100) / 100);
    if (remaining > 0) {
      pendingDebts.push({
        sourceSeasonId: payment.seasonId,
        expenseId: creditId,
        expenseTitle: 'Overpayment credit',
        date: payment.createdAt,
        debtorMemberId,
        creditorMemberId,
        originalShareAmount: originalCredit,
        alreadyPaidAmount: repaid,
        pendingAmount: remaining,
        description: `Credit from overpayment on ${new Date(payment.createdAt).toLocaleDateString()}`,
      });
    }
  });

  // Sort by date ascending (oldest first)
  return pendingDebts.sort((a, b) => a.date - b.date || a.expenseId.localeCompare(b.expenseId));
}

export interface AdminSettlementPlan {
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  allocations: PaymentAllocation[];
  offsetAllocations: PaymentAllocation[];
}

/** Builds admin write-off records for net pair remainders at or below a limit.
 * Pairs with an unconfirmed payment are deliberately skipped so an approval
 * cannot later apply the same balance twice. */
export function planSmallBalanceSettlements(
  expenses: Expense[],
  payments: Payment[],
  memberIds: string[],
  maximumRemainder: number,
): AdminSettlementPlan[] {
  const limitCents = Math.max(0, Math.round(maximumRemainder * 100));
  if (limitCents <= 0) return [];
  const uniqueIds = Array.from(new Set(memberIds)).sort();
  const approved = payments.filter((payment) => payment.status === 'approved');
  const pendingPairs = new Set(payments
    .filter((payment) => payment.status === 'pending')
    .map((payment) => [payment.fromMemberId, payment.toMemberId].sort().join('__')));
  const plans: AdminSettlementPlan[] = [];
  const debts = buildDebtLookup(expenses, approved);

  for (let leftIndex = 0; leftIndex < uniqueIds.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < uniqueIds.length; rightIndex += 1) {
      const leftId = uniqueIds[leftIndex];
      const rightId = uniqueIds[rightIndex];
      if (pendingPairs.has(`${leftId}__${rightId}`)) continue;
      const leftToRight = debts(leftId, rightId);
      const rightToLeft = debts(rightId, leftId);
      const leftCents = Math.round(leftToRight.reduce((sum, debt) => sum + debt.pendingAmount, 0) * 100);
      const rightCents = Math.round(rightToLeft.reduce((sum, debt) => sum + debt.pendingAmount, 0) * 100);
      if (leftCents === 0 && rightCents === 0) continue;
      const remainderCents = Math.abs(leftCents - rightCents);
      if (remainderCents > limitCents) continue;

      if (leftCents >= rightCents) {
        plans.push({
          fromMemberId: leftId,
          toMemberId: rightId,
          amount: remainderCents / 100,
          allocations: allocateWaterfallPayment(leftToRight, leftCents / 100).allocations,
          offsetAllocations: allocateWaterfallPayment(rightToLeft, rightCents / 100).allocations,
        });
      } else {
        plans.push({
          fromMemberId: rightId,
          toMemberId: leftId,
          amount: remainderCents / 100,
          allocations: allocateWaterfallPayment(rightToLeft, rightCents / 100).allocations,
          offsetAllocations: allocateWaterfallPayment(leftToRight, leftCents / 100).allocations,
        });
      }
    }
  }

  return plans.sort((left, right) => left.amount - right.amount
    || left.fromMemberId.localeCompare(right.fromMemberId)
    || left.toMemberId.localeCompare(right.toMemberId));
}

export interface WaterfallResult {
  allocations: PaymentAllocation[];
  remainingPaymentAmount: number;
  updatedDebts: PendingItemDebt[];
}

/**
 * Pure Waterfall Payment Allocation Logic:
 * Given a list of pending debts (sorted oldest first) and a payment amount,
 * deduct payment from oldest debts first down the line.
 */
/**
 * Pure Waterfall Payment Allocation Logic:
 * Given a list of pending debts (sorted oldest first) and a payment amount,
 * deduct payment from oldest debts first down the line.
 * Guarantees: sum(allocations.allocatedAmount) === paymentAmount (residual
 * cent absorbed into the last allocation).
 */
export function allocateWaterfallPayment(
  pendingDebts: PendingItemDebt[],
  paymentAmount: number
): WaterfallResult {
  let paymentLeftCents = Math.max(0, Math.round(paymentAmount * 100));
  const allocations: PaymentAllocation[] = [];
  const updatedDebts: PendingItemDebt[] = [];

  // Deep clone pending debts to avoid mutating inputs
  const sortedDebts = [...pendingDebts].sort((a, b) => a.date - b.date || a.expenseId.localeCompare(b.expenseId));

  for (const debt of sortedDebts) {
    if (paymentLeftCents <= 0) {
      updatedDebts.push({ ...debt });
      continue;
    }

    const debtCents = Math.max(0, Math.round(debt.pendingAmount * 100));
    const allocatedCents = Math.min(paymentLeftCents, debtCents);
    const roundedAlloc = allocatedCents / 100;
    const newPending = (debtCents - allocatedCents) / 100;

    allocations.push({
      expenseId: debt.expenseId,
      allocatedAmount: roundedAlloc,
      remainingExpenseDebt: newPending,
    });

    paymentLeftCents -= allocatedCents;

    if (newPending > 0) {
      updatedDebts.push({
        ...debt,
        alreadyPaidAmount: debt.alreadyPaidAmount + roundedAlloc,
        pendingAmount: newPending,
      });
    }
  }

  return {
    allocations,
    remainingPaymentAmount: paymentLeftCents / 100,
    updatedDebts,
  };
}
