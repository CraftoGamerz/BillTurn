import { Expense, ExpenseItem, Payment, RoomRules } from '../types';
import { calculateConsumerCost, calculateExpenseDebtTransfers, calculateExpenseMemberShares, calculateExpensePaidAmounts, calculateItemTotal, calculateMemberNet, settlementEligible } from './expenseService';
import { allocateWaterfallPayment, calculatePairPaymentAmounts, calculatePendingDebtsBetweenMembers } from './waterfallService';
import { expenseWindowOpen } from './expensePolicy';

export const cents = (n: number) => Math.round(n * 100);
export const uniqueRecords = <T extends { id: string }>(records: T[]): T[] => [...new Map(records.map(r => [r.id, r])).values()];
export const settlementExpenses = (expenses: Expense[]) => uniqueRecords(expenses).filter(settlementEligible);
export const pairLockId = (a: string, b: string) => [a, b].sort().join('__');

export function paymentCancellationOpen(payment: Payment, rules?: Partial<RoomRules>, now = Date.now()) {
  return payment.status === 'pending' && expenseWindowOpen(payment, rules, now);
}
export function paymentPlan(expenses: Expense[], payments: Payment[], from: string, to: string, amount: number) {
  if (from === to || !Number.isFinite(amount) || amount <= 0 || amount > 10000000 || cents(amount) <= 0) throw new Error('Choose another member and a valid positive payment amount.');
  const sources = settlementExpenses(expenses);
  const approved = uniqueRecords(payments).filter(p => p.status === 'approved');
  const forward = calculatePendingDebtsBetweenMembers(sources, approved, from, to);
  const reverse = calculatePendingDebtsBetweenMembers(sources, approved, to, from);
  const forwardTotal = forward.reduce((s, d) => s + cents(d.pendingAmount), 0) / 100;
  const reverseTotal = reverse.reduce((s, d) => s + cents(d.pendingAmount), 0) / 100;
  const { automaticOffset, creditAmount } = calculatePairPaymentAmounts(forwardTotal, reverseTotal, amount);
  return { allocations: allocateWaterfallPayment(forward, automaticOffset + amount).allocations,
    offsetAllocations: allocateWaterfallPayment(reverse, automaticOffset).allocations, creditAmount };
}

/** Optional overrides redistribute the existing full line cost; they never add a second charge. */
export function reassignItem(item: ExpenseItem, memberId: string, nextAmount: number, balancingId: string): ExpenseItem {
  if (memberId === balancingId || !item.consumers.some(c => c.memberId === memberId) || !item.consumers.some(c => c.memberId === balancingId)) throw new Error('Choose two different consumers of this item.');
  if (!Number.isFinite(nextAmount) || nextAmount < 0 || nextAmount > 10000000) throw new Error('Enter a valid assigned amount.');
  const before = cents(calculateConsumerCost(item, memberId));
  const delta = cents(nextAmount) - before;
  const balancing = cents(calculateConsumerCost(item, balancingId)) - delta;
  if (balancing < 0) throw new Error('The other person does not have enough assigned amount to transfer.');
  return { ...item, assignedAmounts: item.consumers.map(c => ({ memberId: c.memberId, amount: c.memberId === memberId ? cents(nextAmount) / 100 : c.memberId === balancingId ? balancing / 100 : calculateConsumerCost(item, c.memberId) })) };
}

export function groupingIssues(items: ExpenseItem[]): string[] {
  const ids = items.map(i => i.lineId).filter(Boolean);
  if (new Set(ids).size !== ids.length) return ['Item IDs must be unique.'];
  for (const item of items) {
    if (item.parentLineId && (!item.lineId || item.parentLineId === item.lineId || !items.some(p => p.lineId === item.parentLineId && !p.parentLineId))) return ['Sub-items need an existing top-level parent.'];
    if (item.assignedAmounts) {
      const a = item.assignedAmounts;
      const ids = item.consumers.map(c => c.memberId);
      if (a.length !== ids.length || new Set(a.map(v => v.memberId)).size !== ids.length || a.some(v => !ids.includes(v.memberId) || !Number.isFinite(v.amount) || v.amount < 0 || v.amount > 10000000) || a.reduce((s, v) => s + cents(v.amount), 0) !== cents(calculateItemTotal({ ...item, assignedAmounts: undefined }))) return ['Assigned amounts must match the item total and its selected people.'];
    }
  }
  return [];
}

/** Expense contributions have no item-specific cash provenance: label this as allocated funding. */
export function itemFunding(expense: Expense): Record<string, number>[] {
  if (expense.items.every(i => i.payerAllocations !== undefined)) return expense.items.map(i => Object.fromEntries(i.payerAllocations!.map(a => [a.memberId, a.amount])));
  const remaining = Object.entries(calculateExpensePaidAmounts(expense)).map(([id, amount]) => ({ id, value: cents(amount) }));
  let total = remaining.reduce((s, v) => s + v.value, 0);
  return expense.items.map(item => {
    const amount = cents(calculateItemTotal(item));
    const allocations = remaining.map(v => ({ id: v.id, value: Math.floor(amount * v.value / Math.max(1, total)) }));
    let left = amount - allocations.reduce((sum, a) => sum + a.value, 0);
    const order = remaining.map((v, i) => ({ i, fraction: amount * v.value / Math.max(1, total) - allocations[i].value })).sort((a, b) => b.fraction - a.fraction || a.i - b.i);
    for (const { i } of order) if (left > 0 && allocations[i].value < remaining[i].value) { allocations[i].value++; left--; }
    allocations.forEach((a, i) => { remaining[i].value -= a.value; });
    total -= amount;
    return Object.fromEntries(allocations.map(a => [a.id, a.value / 100]));
  });
}

export function overdueSettings(rules?: Partial<RoomRules>) {
  return { days: rules?.overdueDays ?? 21, recoveryPercent: rules?.overdueRecoveryPercent ?? 20 };
}

export function validateOverdueSettings(rules: Partial<RoomRules>) {
  const { days, recoveryPercent } = overdueSettings(rules);
  if (!Number.isInteger(days) || days < 1 || days > 3650 || !Number.isInteger(recoveryPercent) || recoveryPercent < 1 || recoveryPercent > 100) throw new Error('Overdue days must be 1–3650 and recovery percent 1–100.');
}

/** Replay source/acceptance events without rescanning every expense at every event. */
export function deriveOverdue(expenses: Expense[], payments: Payment[], memberId: string, rules?: Partial<RoomRules>, now = Date.now()) {
  const { days, recoveryPercent } = overdueSettings(rules);
  const ageMs = days * 86400000;
  type Event = { at: number; order: number; run: () => void; accepted?: boolean };
  const events: Event[] = [];
  const debts = new Map<string, number>();
  const agedKeys = new Set<string>();
  const aged = new Map<string, number>();
  let netCents = 0;
  let active = false;
  let baseline = new Map<string, number>();
  let relieved = new Map<string, number>();
  const adjust = (key: string, delta: number) => {
    debts.set(key, (debts.get(key) || 0) + delta);
    if (agedKeys.has(key)) {
      const remaining = Math.max(0, debts.get(key) || 0);
      if (remaining) aged.set(key, remaining); else aged.delete(key);
    }
  };
  const source = (key: string, amount: number, createdAt: number, date: number) => {
    events.push({ at: createdAt, order: 0, run: () => adjust(key, amount) });
    events.push({ at: Math.max(createdAt, date + ageMs + 1), order: 2, run: () => {
      agedKeys.add(key); adjust(key, 0);
    } });
  };
  settlementExpenses(expenses).forEach(e => {
    const paid = calculateExpensePaidAmounts(e)[memberId] || 0;
    const share = calculateExpenseMemberShares(e)[memberId] || 0;
    events.push({ at: e.createdAt, order: 0, run: () => { netCents += cents(paid) - cents(share); } });
    calculateExpenseDebtTransfers(e).filter(t => t.debtorMemberId === memberId).forEach(t => source(t.creditorMemberId + '/' + e.id, cents(t.amount), e.createdAt, e.date));
  });
  uniqueRecords(payments).filter(p => p.status === 'approved').forEach(p => {
    const at = p.approvedAt ?? p.createdAt;
    const outgoing = p.fromMemberId === memberId;
    const incoming = p.toMemberId === memberId;
    if (!outgoing && !incoming) return;
    if (incoming) {
      const credit = p.creditAmount ?? Math.max(0, p.amount - p.allocations.reduce((s, a) => s + a.allocatedAmount, 0));
      if (credit > 0) source(p.fromMemberId + '/credit_' + p.id, cents(credit), at, p.createdAt);
    }
    events.push({ at, order: 1, accepted: !p.isAdminAdjustment, run: () => {
      netCents += outgoing ? cents(p.amount) : -cents(p.amount);
      const allocations = outgoing ? p.allocations : p.offsetAllocations || [];
      allocations.forEach(a => adjust((outgoing ? p.toMemberId : p.fromMemberId) + '/' + a.expenseId, -cents(a.allocatedAmount)));
    } });
  });
  events.push({ at: now, order: 3, run: () => {} });
  events.sort((a, b) => a.at - b.at || a.order - b.order);
  for (let i = 0; i < events.length && events[i].at <= now;) {
    const at = events[i].at;
    let accepted = false;
    do { const event = events[i++]; event.run(); accepted ||= !!event.accepted; } while (i < events.length && events[i].at === at);
    if (netCents >= 0 || !aged.size) { active = false; baseline.clear(); relieved.clear(); continue; }
    if (active) {
      if (accepted) {
        const original = [...baseline.values()].reduce((s, n) => s + n, 0);
        const remaining = [...baseline].reduce((s, [id, n]) => s + Math.min(n, aged.get(id) || 0), 0);
        if (original > 0 && (original - remaining) * 100 >= original * recoveryPercent) { active = false; relieved = new Map(aged); }
      }
    } else if ([...aged].some(([id, n]) => n > (relieved.get(id) || 0))) {
      active = true; baseline = new Map(aged);
    }
  }
  return { active, overdueAmount: [...aged.values()].reduce((s, n) => s + n, 0) / 100, net: netCents / 100, days, recoveryPercent };
}
