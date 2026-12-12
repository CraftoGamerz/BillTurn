import { Expense, ExpenseGuest, Member, PayerAllocation } from '../types';
import { aggregateItemPayers, calculatePayerAllocations, roundMoney } from './expenseService';

const finiteTimestamp = (value: number | undefined, fallback = 0) =>
  Number.isFinite(value) ? Number(value) : fallback;

/** Returns the start of the device-local calendar day for an expense timestamp. */
export function localDayStart(timestamp: number): number {
  const date = new Date(finiteTimestamp(timestamp));
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * History order is based on the effective expense day. Inside one day, the most
 * recently created record is first, so a newly entered backdated expense sits at
 * the top of that day's history without jumping into today's records.
 */
export function compareExpensesByHistoryOrder(a: Expense, b: Expense): number {
  const dayDifference = localDayStart(b.date) - localDayStart(a.date);
  if (dayDifference !== 0) return dayDifference;

  const aCreatedAt = finiteTimestamp(a.createdAt, finiteTimestamp(a.date));
  const bCreatedAt = finiteTimestamp(b.createdAt, finiteTimestamp(b.date));
  if (bCreatedAt !== aCreatedAt) return bCreatedAt - aCreatedAt;

  const effectiveTimeDifference = finiteTimestamp(b.date) - finiteTimestamp(a.date);
  if (effectiveTimeDifference !== 0) return effectiveTimeDifference;

  return b.id.localeCompare(a.id);
}

/**
 * Resolves persisted payer amounts for display. Older records did not always
 * store payerAllocations, so their established equal-payer fallback is retained.
 */
export function resolveExpensePayerAllocations(expense: Expense): PayerAllocation[] {
  if (expense.items.length && expense.items.every(i => i.payerAllocations !== undefined)) return aggregateItemPayers(expense.items);
  const stored = expense.payerAllocations || [];
  if (!stored.length) {
    return calculatePayerAllocations(expense.total, expense.payerIds, 'equal');
  }

  const payerIds = Array.from(new Set(expense.payerIds));

  return payerIds.map((memberId) => {
    const amount = stored
      .filter((entry) => entry.memberId === memberId)
      .reduce((sum, entry) => sum + Math.max(0, entry.amount || 0), 0);
    return {
      memberId,
      amount: roundMoney(amount),
    };
  });
}

/** Resolves both room members and expense-local guest participants. */
export function resolveExpenseParticipantLabel(expense: Expense, members: Member[], participantId: string): string {
  const member = members.find((entry) => entry.id === participantId);
  if (member) return member.displayName;

  const guest: ExpenseGuest | undefined = expense.guests?.find((entry) => entry.id === participantId);
  if (guest) return `Guest: ${guest.name}`;

  return 'Unknown participant';
}
