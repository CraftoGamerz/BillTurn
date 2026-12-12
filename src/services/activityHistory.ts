import {AuditLog,Expense,Member,Payment} from '../types';
import {uniqueById} from './financialSummary';
export function activityHistory(expenses:Expense[],payments:Payment[],audit:AuditLog[],members:Member[]) {
 const name=(id:string)=>members.find(m=>m.id===id)?.displayName||'A roommate';
 const financialActions=new Set(['Add Expense','Create Payment','Approve Payment','Reject Payment','Cancel Payment','approved Payment','rejected Payment','cancelled Payment','Lend Money']);
 return [
  ...uniqueById(expenses).map(e=>({id:'expense:'+e.id,when:e.createdAt,title:e.kind==='loan'?'Money lent':'Expense added',detail:e.title,target:'Expenses'})),
  ...uniqueById(payments).map(p=>({id:'payment:'+p.id,when:p.approvedAt||p.reviewedAt||p.createdAt,title:p.isAdminAdjustment?'Admin settlement':`Payment ${p.status}`,detail:`${name(p.fromMemberId)} → ${name(p.toMemberId)}`,target:'Payments'})),
  ...uniqueById(audit).filter(a=>!financialActions.has(a.action)).map(a=>({id:'audit:'+a.id,when:a.timestamp,title:`Activity note · ${a.action}`,detail:a.details||name(a.memberId),target:/payment|settle/i.test(a.action)?'Payments':/task/i.test(a.action)?'Tasks':'Expenses'})),
 ].sort((a,b)=>b.when-a.when||a.id.localeCompare(b.id));
}
