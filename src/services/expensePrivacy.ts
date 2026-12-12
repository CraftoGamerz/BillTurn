import { Expense, Member, Payment, Room } from '../types';

export const isRoomOwner = (room: Room | null, member: Member | null) =>
  !!room && !!member?.isActive && room.ownerIds.includes(member.userId);
export const isRoomAdmin = (room:Room|null,member:Member|null)=>
  isRoomOwner(room,member)||!!(member?.isActive&&member.role==='admin');

export const canViewAllHistory = (room: Room | null, member: Member | null) =>
  isRoomOwner(room, member) || !!(member?.isActive && member.role === 'admin' && member.canViewAllExpenses);

export function expenseAudience(expense: Expense): string[] {
  const realId = (id: string) => expense.guests?.find(g => g.id === id)?.sponsorMemberId || id;
  return [...new Set([
    `${expense.roomId}_${expense.createdBy}`,
    ...expense.payerIds,
    ...expense.items.flatMap(item => item.consumers.map(c => realId(c.memberId))),
  ])].filter(id => id && !id.startsWith('guest_')).sort();
}

export function paymentAudience(payment: Payment, expenses: Expense[]): string[] {
  const ids = new Set([...(payment.allocations || []), ...(payment.offsetAllocations || [])].map(a => a.expenseId));
  return [...new Set([payment.fromMemberId, payment.toMemberId,
    ...expenses.filter(e => ids.has(e.id)).flatMap(expenseAudience),
  ])].sort();
}
