import { Expense, ExpenseGuest, ExpenseItem, PayerAllocation, RoomRules } from '../types';
import { aggregateItemPayers, calculateItemTotal } from './expenseService';

export function assertItemFunding(items: ExpenseItem[], active: Set<string>, allocations: PayerAllocation[]) {
  if (!items.some(i => i.payerAllocations !== undefined)) return;
  for (const item of items) {
    const a = item.payerAllocations;
    if (!Array.isArray(a) || !a.length || a.length > 500 || new Set(a.map(v => v.memberId)).size !== a.length || a.some(v => !active.has(v.memberId) || !Number.isFinite(v.amount) || v.amount < 0 || v.amount > MAX_EXPENSE_AMOUNT || Math.abs(v.amount * 100 - Math.round(v.amount * 100)) > 0.000001) || a.reduce((s, v) => s + Math.round(v.amount * 100), 0) !== Math.round(calculateItemTotal(item) * 100)) throw new Error('Choose who paid for every item. Their amounts must match that item’s total.');
  }
  const sums = aggregateItemPayers(items);
  if (sums.length !== allocations.length || sums.some(a => !allocations.some(b => b.memberId === a.memberId && Math.round(b.amount * 100) === Math.round(a.amount * 100)))) throw new Error('Expense contributions must match the item payments.');
}

export const MAX_EXPENSE_AMOUNT = 10000000;
export const MAX_TITLE_LENGTH = 120;
export function expenseTitleIssue(title: string): string | null {
  if (typeof title !== 'string' || !title.trim()) return 'Add a title before saving this expense.';
  if (/[\r\n\u2028\u2029]/.test(title)) return 'Titles must be a single line.';
  if (title.trim().length > MAX_TITLE_LENGTH) return `Keep the title to ${MAX_TITLE_LENGTH} characters or fewer.`;
  return null;
}
export function editWindowHours(rules?: Partial<RoomRules>): number {
  const hours = rules?.expenseEditWindowHours;
  return Number.isInteger(hours) && hours! >= 1 && hours! <= 8760 ? hours! : 24;
}
export function expenseWindowOpen(expense: Pick<Expense, 'createdAt'>, rules?: Partial<RoomRules>, now = Date.now()): boolean {
  return Number.isFinite(expense.createdAt) && expense.createdAt > 0 && now >= expense.createdAt - 300000 && now < expense.createdAt + editWindowHours(rules) * 3600000;
}
export function assertExpenseWindow(expense: Pick<Expense, 'createdAt'>, rules?: Partial<RoomRules>, now = Date.now()) {
  if (!expenseWindowOpen(expense, rules, now)) throw new Error(`The ${editWindowHours(rules)}-hour edit/remove window has ended for this expense.`);
}
export function assertExpenseAmounts(total: number, computed: number, payers: string[], activeIds: Set<string>, allocations?: PayerAllocation[]) {
  if (!Number.isFinite(total) || total <= 0 || total > MAX_EXPENSE_AMOUNT || !Number.isFinite(computed) || Math.round(total * 100) !== Math.round(computed * 100)) throw new Error('Enter a valid expense total matching the items (maximum 10,000,000).');
  if (!payers.length || new Set(payers).size !== payers.length || payers.some(id => !activeIds.has(id))) throw new Error('Choose unique, active payers.');
  if (allocations && (allocations.length !== payers.length || new Set(allocations.map(a => a.memberId)).size !== payers.length || allocations.some(a => !payers.includes(a.memberId) || !Number.isFinite(a.amount) || a.amount < 0 || a.amount > MAX_EXPENSE_AMOUNT) || allocations.reduce((sum, a) => sum + Math.round(a.amount * 100), 0) !== Math.round(total * 100))) throw new Error('Each payer must have one valid amount, and contributions must match the total.');
}

export function assertExpenseOptions(splitMethod: string, guests: ExpenseGuest[], activeIds: Set<string>, note?: string, utility?: { periodStart: string; periodEnd: string }) {
  if (!['equal', 'manual', 'auto-remaining'].includes(splitMethod)) throw new Error('Choose a valid payer split method.');
  if (note !== undefined && (typeof note !== 'string' || note.length > 500)) throw new Error('Keep expense notes to 500 characters.');
  if (guests.length > 100 || new Set(guests.map(g => g.id)).size !== guests.length || guests.some(g => !g.id.startsWith('guest_') || !g.name.trim() || g.name.length > 80 || /[\r\n]/.test(g.name) || !activeIds.has(g.sponsorMemberId))) throw new Error('Review guest names and their active sponsors.');
  if (utility) {
    const valid = (value: string) => { const d = new Date(`${value}T12:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value; };
    if (!valid(utility.periodStart) || !valid(utility.periodEnd) || utility.periodStart > utility.periodEnd) throw new Error('Choose a valid bill period in YYYY-MM-DD format.');
  }
}

export function expenseRequestFingerprint(expense: Expense): string {
  const { id, createdAt, ...payload } = expense;
  return stableSerialize(payload);
}

export function stableSerialize(value: any): string {
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).filter(key => value[key] !== undefined).sort().map(key => `${JSON.stringify(key)}:${stableSerialize(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

// Receipt survives expense removal. Replaying an old request acknowledges the
// original commit instead of re-creating or overwriting any financial document.
export function checkExpenseReceipt(receipt: any, userId: string, fingerprint: string): boolean {
  if (!receipt) return false;
  if (receipt.createdBy !== userId || receipt.fingerprint !== fingerprint) throw new Error('This draft was already submitted with different details. Close it and start a new expense.');
  return true;
}
