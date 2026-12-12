import { AuditLog, Expense, Payment } from '../types';
import { expenseAudience, paymentAudience } from './expensePrivacy';

export function privacyMigration(expenses: Expense[], payments: Payment[], logs: AuditLog[]) {
  const audiences = new Map(expenses.map(e => [e.id, new Set(expenseAudience(e))]));
  payments.forEach(p => [...(p.allocations || []), ...(p.offsetAllocations || [])].forEach(a => {
    const audience = audiences.get(a.expenseId);
    audience?.add(p.fromMemberId); audience?.add(p.toMemberId);
  }));
  return [
    ...expenses.map(e => ({ collection: 'expenses', id: e.id, involvedMemberIds: [...audiences.get(e.id)!].sort() })),
    ...payments.map(p => ({ collection: 'payments', id: p.id, involvedMemberIds: [...new Set([...(p.approvedByMemberId ? [p.approvedByMemberId] : []), ...paymentAudience(p, expenses)])].sort() })),
    ...logs.map(log => ({ collection: 'auditLogs', id: log.id, involvedMemberIds: [...new Set([log.memberId, ...(log.involvedMemberIds || [])])].filter(Boolean).sort() })),
  ];
}
