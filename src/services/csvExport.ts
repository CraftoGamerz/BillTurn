import { AuditLog, Expense, Member, Payment, Season } from '../types';
import { calculateExpenseMemberShares, calculateExpensePaidAmounts, settlementEligible } from './expenseService';
import {buildDebtLookup} from './waterfallService';
import { uniqueById } from './financialSummary';
export function csvCell(value: unknown): string {
 let text = value == null ? '' : String(value);
 // Do not let spreadsheet software execute user names/titles/notes as formulas.
 if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = "'" + text;
 return '"' + text.replace(/"/g, '""') + '"';
}
export function buildHistoryCsv({ expenses, payments, members, seasons, audit, currency, scope, exportedAt }: { expenses: Expense[]; payments: Payment[]; members: Member[]; seasons: Season[]; audit: AuditLog[]; currency: string; scope: string; exportedAt: number }) {
 const rows: unknown[][] = [['record_type','id','parent_id','date_utc','session_id','member_id','from_member_id','to_member_id','amount','currency','status','detail','member_name','from_member_name','to_member_name','session_name','source_expense_date_utc']];
 const date = (n?: number) => n && Number.isFinite(n) ? new Date(n).toISOString() : '';
 const money = (n: number) => n.toFixed(2);
 const memberNames=new Map(members.map(m=>[m.id,m.displayName]));
 const seasonNames=new Map(seasons.map(s=>[s.id,s.name]));
 const expenseDates=new Map(expenses.map(e=>[e.id,e.date]));
 const name = (id:string)=>id ? memberNames.get(id) || `Former member (${id})` : '';
 const add = (type: string,id: string,parent='',when='',season='',member='',from='',to='',amount='',status='',detail='') => rows.push([type,id,parent,when,season,member,from,to,amount,currency,status,detail,name(member),name(from),name(to),seasonNames.get(season)||'',date(expenseDates.get(parent))]);
 add('metadata','export','',''+date(exportedAt),'','','','','','snapshot',`Scope: ${scope}. Distinct row types describe the same money; never sum across types. Dues are net per pair at export time. Legacy analytics-only utility shares do not create dues.`);
 for (const m of uniqueById(members).sort((a,b)=>a.id.localeCompare(b.id))) add('member',m.id,'',date(m.joinedAt),'',m.id,'','','',m.isActive?'active':'inactive',m.displayName);
 for (const s of uniqueById(seasons).sort((a,b)=>a.id.localeCompare(b.id))) add('session',s.id,'',date(s.startDate),s.id,'','','','',s.isActive?'active':'closed',s.name);
 for (const e of uniqueById(expenses).sort((a,b)=>a.date-b.date||a.id.localeCompare(b.id))) {
  add(e.kind==='loan'?'loan':'expense',e.id,'',date(e.date),e.seasonId,'','','',money(e.total),settlementEligible(e)?'ledger':'analytics_only',`${e.title}${e.note?' · '+e.note:''}`);
  add('split_detail',e.id+':split',e.id,date(e.date),e.seasonId,'','','','',e.splitMethod,JSON.stringify({items:e.items,guests:e.guests||[],payerIds:e.payerIds,payerAllocations:e.payerAllocations||[],utilityPeriodStart:e.utilityPeriodStart,utilityPeriodEnd:e.utilityPeriodEnd}));
  e.items.forEach((item,index)=>{for(const a of item.payerAllocations||[]) add('item_payment',`${e.id}:item:${index}:${a.memberId}`,e.id,date(e.date),e.seasonId,a.memberId,'','',money(a.amount),'actual_item_payment',`${index+1} · ${item.name}`);});
  for (const [id,n] of Object.entries(calculateExpenseMemberShares(e)).sort()) add('share',e.id+':'+id,e.id,date(e.date),e.seasonId,id,'','',money(n),'responsibility','Personal share (guest shares belong to sponsor)');
  for (const [id,n] of Object.entries(calculateExpensePaidAmounts(e)).sort()) add('contribution',e.id+':'+id,e.id,date(e.date),e.seasonId,id,'','',money(n),'actual_payment','Expense payer credit');
 }
 for (const p of uniqueById(payments).sort((a,b)=>a.createdAt-b.createdAt||a.id.localeCompare(b.id))) {
  add(p.isAdminAdjustment?'adjustment':'payment',p.id,'',date(p.createdAt),p.seasonId,'',p.fromMemberId,p.toMemberId,money(p.amount),p.status,`${p.method}${p.note?' · '+p.note:''}`);
  if (p.status==='approved') {
   for (const [type,allocations] of [['allocation',p.allocations||[]],['set_off',p.offsetAllocations || []]] as const) {
    const grouped = new Map<string,number>(); for(const a of allocations) grouped.set(a.expenseId,(grouped.get(a.expenseId)||0)+Math.round(a.allocatedAmount*100));
    for(const [id,cents] of [...grouped].sort()) add(type,p.id+':'+id,id,date(p.approvedAt||p.createdAt),p.seasonId,'',type==='set_off'?p.toMemberId:p.fromMemberId,type==='set_off'?p.fromMemberId:p.toMemberId,money(cents/100),'approved',`Payment ${p.id}${type==='set_off'?' · Non-cash reciprocal offset':''}`);
   }
  }
 }
 const ids = [...new Set([...members.map(m=>m.id),...expenses.flatMap(e=>[...Object.keys(calculateExpenseMemberShares(e)),...e.payerIds]),...payments.flatMap(p=>[p.fromMemberId,p.toMemberId])])].sort();
 const debts=buildDebtLookup(uniqueById(expenses),uniqueById(payments).filter(p=>p.status==='approved'));
 const cents=(from:string,to:string)=>Math.round(debts(from,to).reduce((sum,d)=>sum+d.pendingAmount,0)*100);
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){
  const left=ids[i],right=ids[j];
  const out=cents(left,right),incoming=cents(right,left);
  const [from,to]=out>incoming?[left,right]:[right,left];
  if(out!==incoming)add('net_due',from+'__'+to,'',date(exportedAt),'','',from,to,money(Math.abs(out-incoming)/100),'outstanding','Across all accessible sessions');
  const offset=Math.min(out,incoming);
  if(offset)add('current_set_off',left+'__'+right,'',date(exportedAt),'','',left,right,money(offset/100),'non_cash','Already netted in net_due rows; not a payment');
 }
 for(const a of uniqueById(audit).sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id))) add('history',a.id,'',date(a.timestamp),'',a.memberId,'','','',a.action,a.details||'');
 return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
