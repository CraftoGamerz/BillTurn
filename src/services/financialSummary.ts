import { Expense, Member, Payment } from '../types';
import { calculateExpenseMemberShares, calculateExpensePaidAmounts, roundMoney, settlementEligible } from './expenseService';
import { calculatePendingDebtsBetweenMembers } from './waterfallService';
export function uniqueById<T extends { id: string }>(rows: T[]): T[] { return [...new Map(rows.map(r => [r.id, r])).values()]; }
export function financialSummary(expenses: Expense[], payments: Payment[], memberId: string, members: Member[] = [], seasonId?: string, seasonStart=0) {
 const sources = uniqueById(expenses).filter(settlementEligible);
 const approved = uniqueById(payments).filter(p => p.status === 'approved');
 const entries = sources.filter(e=>e.kind!=='loan' && (!seasonId || e.seasonId===seasonId)).map(e => { const share = calculateExpenseMemberShares(e)[memberId] || 0; const paid = calculateExpensePaidAmounts(e)[memberId] || 0; return { id: e.id, title: e.title, date: e.date, seasonId: e.seasonId, share, paid, forOthers: roundMoney(e.items.every(i=>i.payerAllocations!==undefined) ? e.items.reduce((sum,item)=>sum+Math.max(0,(item.payerAllocations||[]).filter(a=>a.memberId===memberId).reduce((n,a)=>n+a.amount,0)-(calculateExpenseMemberShares({items:[item],guests:e.guests})[memberId]||0)),0) : Math.max(0,paid-share)) }; }).filter(e => e.share || e.paid);
 const ids = new Set([...members.map(m=>m.id), ...sources.flatMap(e => [...Object.keys(calculateExpenseMemberShares(e)), ...e.payerIds]), ...approved.flatMap(p => [p.fromMemberId,p.toMemberId])]);
 ids.delete(memberId);
 const relationships = [...ids].sort().map(id => {
   const outgoing = calculatePendingDebtsBetweenMembers(sources, approved, memberId, id);
   const incoming = calculatePendingDebtsBetweenMembers(sources, approved, id, memberId);
   const out = Math.round(outgoing.reduce((n,d)=>n+d.pendingAmount,0)*100);
   const into = Math.round(incoming.reduce((n,d)=>n+d.pendingAmount,0)*100);
   return { memberId: id, name: members.find(m=>m.id===id)?.displayName || 'Former member', owed: Math.max(0,out-into)/100, receivable: Math.max(0,into-out)/100, setOff: Math.min(out,into)/100, outgoing, incoming };
 }).filter(r => r.owed || r.receivable || r.setOff);
 const transactions = approved.filter(p => (p.fromMemberId===memberId || p.toMemberId===memberId) && (!seasonId || p.seasonId===seasonId || (!p.seasonId && p.createdAt>=seasonStart)));
 const sum = (values: number[]) => values.reduce((a,b)=>a+Math.round(b*100),0)/100;
 return { entries, relationships, transactions,
  totalSpent: sum(entries.map(e=>e.share)), personallyPaid: sum(entries.map(e=>e.paid)), paidForOthers: sum(entries.map(e=>e.forOthers)),
  owedToOthers: sum(relationships.map(r=>r.owed)), owedByOthers: sum(relationships.map(r=>r.receivable)),
  cashSent: sum(transactions.filter(p=>!p.isAdminAdjustment && p.fromMemberId===memberId).map(p=>p.amount)),
  cashReceived: sum(transactions.filter(p=>!p.isAdminAdjustment && p.toMemberId===memberId).map(p=>p.amount)),
  adjusted: sum(transactions.filter(p=>p.isAdminAdjustment).map(p=>p.amount)),
  recordedSetOff: sum(transactions.flatMap(p=>(p.offsetAllocations || []).map(a=>a.allocatedAmount))),
  currentSetOff: sum(relationships.map(r=>r.setOff)),
 };
}
export function personalAverage(expenses: Expense[], memberId: string) {
 const shares = uniqueById(expenses).filter(e=>e.kind!=='loan').map(e => calculateExpenseMemberShares(e)[memberId] || 0).filter(n=>n>0);
 return { count: shares.length, average: shares.length ? roundMoney(shares.reduce((n,a)=>n+Math.round(a*100),0)/100/shares.length) : 0 };
}
