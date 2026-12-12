import { Payment, Task } from '../types';
import { uniqueById } from './financialSummary';
// A payable balance alone is not an unread notification or incoming payment.
export function attentionCount(payments: Payment[], tasks: Task[], memberId: string, ready: boolean) {
  if (!ready || !memberId) return 0;
  return uniqueById(payments).filter(p=>p.status==='pending' && p.toMemberId===memberId).length
    + uniqueById(tasks).filter(t=>t.status==='pending' && t.currentTurnMemberId===memberId).length;
}
