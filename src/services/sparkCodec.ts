import {Expense,ExpenseItem,Payment,Member,Room} from '../types';
import {calculateExpenseMemberShares,calculateExpenseTotal,aggregateItemPayers,calculateItemTotal} from './expenseService';
import {expenseItemIssues} from './expenseValidation';
import {assertItemFunding,assertExpenseAmounts,assertExpenseOptions,expenseTitleIssue,stableSerialize} from './expensePolicy';
import {expenseAudience} from './expensePrivacy';
import {paymentPlan} from './settlementPolicy';

export const SPARK_PARTICIPANTS=8;
export const SPARK_ITEMS=100;
export type SparkItem = {
 id:string;roomId:string;sparkVersion:1;groupId:string;itemIndex:number;createdBy:string;
 createdAt:number;date:number;seasonId:string;title:string;note:string;name:string;
 totalCents:number;sharesCents:Record<string,number>;paidCents:Record<string,number>;
 involvedMemberIds:string[];sourceJson:string;isUtility:boolean;kind:string;
 utilityPeriodStart:string;utilityPeriodEnd:string;serverCreatedAt?:any;
};
const cents=(n:number)=>Math.round(n*100);
const mapMoney=(v:Record<string,number>)=>Object.fromEntries(Object.entries(v).map(([id,n])=>[id,cents(n)]));
const sum=(v:Record<string,number>)=>Object.values(v).reduce((a,b)=>a+b,0);
const same=(a:Record<string,number>,b:Record<string,number>)=>stableSerialize(a)===stableSerialize(b);
const time=(v:any,fallback:number)=>v?.toMillis?.()??(typeof v?.seconds==='number'?v.seconds*1000: fallback);

export function encodeSparkExpense(input:any,room:Room,members:Member[],uid:string,groupId:string,createdAt=Date.now()):SparkItem[]{
 const titleError=expenseTitleIssue(input.title);if(titleError)throw new Error(titleError);
 if(!Array.isArray(input.items)||input.items.length<1||input.items.length>SPARK_ITEMS)throw new Error('Use between 1 and 100 items per expense.');
 const active=new Set(members.filter(m=>m.isActive).map(m=>m.id));
 assertExpenseOptions(input.splitMethod,input.guests||[],active,input.note||'',input.isUtility?{periodStart:input.utilityPeriodStart,periodEnd:input.utilityPeriodEnd}:undefined);
 const allowed=new Set([...active,...(input.guests||[]).map((g:any)=>g.id)]);
 const issues=expenseItemIssues(input.items,allowed);if(issues.length)throw new Error(issues[0]);
 const total=calculateExpenseTotal(input.items);
 assertExpenseAmounts(input.total,total,input.payerIds,active,input.payerAllocations);
 assertItemFunding(input.items,active,input.payerAllocations);
 if(!input.items.every((i:ExpenseItem)=>i.payerAllocations?.length))throw new Error('Choose who paid for each item before saving.');
 const expense={...input,id:groupId,roomId:room.id,createdBy:uid,createdAt} as Expense;
 const audience=expenseAudience(expense);
 return input.items.map((item:ExpenseItem,index:number)=>{
  const shares=mapMoney(calculateExpenseMemberShares({items:[item],guests:input.guests||[]}));
  const paid=Object.fromEntries((item.payerAllocations||[]).map(a=>[a.memberId,cents(a.amount)]));
  if(Object.keys(shares).length>SPARK_PARTICIPANTS||Object.keys(paid).length>SPARK_PARTICIPANTS)throw new Error('Use at most 8 people and 8 payers per item.');
  const amount=cents(calculateItemTotal(item));if(sum(shares)!==amount||sum(paid)!==amount)throw new Error('Item shares and payments must match.');
  const sourceJson=JSON.stringify({item,guests:input.guests||[]});if(sourceJson.length>50000)throw new Error('This item has too many details. Split it into separate items.');
  return {id:`${groupId}__${index}`,roomId:room.id,sparkVersion:1,groupId,itemIndex:index,createdBy:uid,createdAt,date:input.date,
   seasonId:room.activeSeasonId,title:input.title.trim(),note:input.note||'',name:item.name,totalCents:amount,sharesCents:shares,paidCents:paid,
   involvedMemberIds:audience,sourceJson,isUtility:!!input.isUtility,kind:input.kind||'expense',utilityPeriodStart:input.utilityPeriodStart||'',utilityPeriodEnd:input.utilityPeriodEnd||''};
 });
}

/** Database-validated cent maps are authoritative. Never trust presentation JSON for balances. */
export function decodeSparkExpenses(records:any[]):Expense[]{
 const legacy=records.filter(r=>r.sparkVersion!==1),groups=new Map<string,SparkItem[]>();
 for(const row of records.filter(r=>r.sparkVersion===1)){const list=groups.get(row.groupId)||[];list.push(row);groups.set(row.groupId,list);}
 for(const [id,rows] of groups){
  rows.sort((a,b)=>a.itemIndex-b.itemIndex);const first=rows[0];const guests=new Map<string,any>();
  const items=rows.map(row=>{
   const paid=Object.entries(row.paidCents).map(([memberId,amount])=>({memberId,amount:amount/100}));
   const fallback:ExpenseItem={foodId:null,name:row.name,basePrice:row.totalCents/100,amountMode:'split-total',consumers:Object.keys(row.sharesCents).map(memberId=>({memberId,extraAmount:0,quantity:1})),assignedAmounts:Object.entries(row.sharesCents).map(([memberId,amount])=>({memberId,amount:amount/100})),payerAllocations:paid};
   try{
    const source=JSON.parse(row.sourceJson);const people=new Set([...Object.keys(row.sharesCents),...(source.guests||[]).map((g:any)=>g.id)]);
    if(!(source.guests||[]).some((g:any)=>guests.has(g.id)&&stableSerialize(guests.get(g.id))!==stableSerialize(g))&&!expenseItemIssues([source.item],people).length&&cents(calculateItemTotal(source.item))===row.totalCents&&same(mapMoney(calculateExpenseMemberShares({items:[source.item],guests:source.guests||[]})),row.sharesCents)){
     for(const guest of source.guests||[])guests.set(guest.id,guest);
     return {...source.item,payerAllocations:paid};
    }
   }catch{}
   return fallback;
  });
  const payers=aggregateItemPayers(items);
  legacy.push({id,roomId:first.roomId,title:first.title,note:first.note,date:first.date,createdAt:time(first.serverCreatedAt,first.createdAt),createdBy:first.createdBy,seasonId:first.seasonId,
   items,payerAllocations:payers,payerIds:payers.map(a=>a.memberId),splitMethod:'manual',total:rows.reduce((n,r)=>n+r.totalCents,0)/100,
   guests:[...guests.values()],involvedMemberIds:[...new Set(rows.flatMap(r=>r.involvedMemberIds))],isUtility:first.isUtility,
   ...(first.isUtility?{utilitySettlementVersion:1,utilityPeriodStart:first.utilityPeriodStart,utilityPeriodEnd:first.utilityPeriodEnd}:{}),
   ...(first.kind==='loan'?{kind:'loan'}:{}),sparkRowIds:rows.map(r=>r.id),sparkVersion:1});
 }
 return legacy;
}

/** A recipient approves the transfer, not client-supplied allocations. Rebuild those deterministically. */
export function decodeSparkPayments(records:any[],expenses:Expense[]):Payment[]{
 const result:Payment[]=records.filter(p=>p.sparkCashVersion!==1);
 const fresh=records.filter(p=>p.sparkCashVersion===1).sort((a,b)=>time(a.reviewedAtServer,a.createdAt)-time(b.reviewedAtServer,b.createdAt)||a.id.localeCompare(b.id));
 for(const p of fresh){
  const approvedAt=time(p.reviewedAtServer,p.approvedAt||p.createdAt);
  const base={...p,allocations:[],offsetAllocations:[],creditAmount:0,settlementVersion:2,approvedAt} as Payment;
  result.push(p.status==='approved'?{...base,...paymentPlan(expenses.filter(e=>e.createdAt<=approvedAt),result,p.fromMemberId,p.toMemberId,p.amount)}:base);
 }
 return result;
}

/** Replaying must preserve both the cash and reverse side of each accepted settlement. */
export function assertRepaymentSafeEdit(expenses:Expense[],payments:Payment[],replacement:Expense){
 const approved=payments.filter(p=>p.status==='approved');
 if(!approved.length)return;
 if(approved.some(p=>[...p.allocations,...(p.offsetAllocations||[])].some(a=>a.expenseId===replacement.id&&a.allocatedAmount>0)))
  throw new Error('A confirmed payment covers this expense. Add a correction instead.');
 const proposed=expenses.map(e=>e.id===replacement.id?replacement:e);
 const replay=new Map(decodeSparkPayments(approved,proposed).map(p=>[p.id,p]));
 const signature=(p:Payment)=>stableSerialize([p.allocations,p.offsetAllocations||[],p.creditAmount||0]);
 if(approved.some(p=>signature(p)!==signature(replay.get(p.id)!)))
  throw new Error('This change would redirect a confirmed payment. Keep the original repayment order.');
}
