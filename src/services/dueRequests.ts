import { Expense, Member, Payment } from '../types';
import { financialSummary, uniqueById } from './financialSummary';
/** Virtual requests never claim a payment happened and create no duplicate notifications. */
export function automaticDueRequests(expenses: Expense[], payments: Payment[], memberId: string, members: Member[]) {
  return financialSummary(expenses,payments,memberId,members).relationships.flatMap(r=>{
    if (!members.some(m=>m.id===r.memberId && m.isActive)) return [];
    const from = r.owed>0 ? memberId : r.memberId, to = r.owed>0 ? r.memberId : memberId;
    const due = Math.round((r.owed||r.receivable)*100);
    const pending = uniqueById(payments).filter(p=>p.status==='pending' && p.fromMemberId===from && p.toMemberId===to).reduce((n,p)=>n+Math.round(p.amount*100),0);
    const amount = Math.max(0,due-pending)/100;
    return amount>0 ? [{id:`due:${from}:${to}`,fromMemberId:from,toMemberId:to,amount,name:r.name,payable:from===memberId}] : [];
  });
}
