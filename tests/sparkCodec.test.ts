import test from 'node:test';
import assert from 'node:assert/strict';
import {assertRepaymentSafeEdit,encodeSparkExpense,decodeSparkExpenses,decodeSparkPayments} from '../src/services/sparkCodec';
import {calculateExpenseDebtTransfers,calculateExpenseMemberShares,calculateExpensePaidAmounts} from '../src/services/expenseService';
import {financialSummary} from '../src/services/financialSummary';
import {buildHistoryCsv} from '../src/services/csvExport';
const room:any={id:'r',activeSeasonId:'s',ownerIds:['a']};
const members:any[]=['a','b','c','d'].map(uid=>({id:'r_'+uid,userId:uid,isActive:true,displayName:uid,roomId:'r'}));
const item=(name:string,amount:number,ids:string[],payer:string)=>({name,foodId:null,basePrice:amount,amountMode:'split-total',consumers:ids.map(id=>({memberId:'r_'+id,extraAmount:0})),payerAllocations:[{memberId:'r_'+payer,amount}]});
const expense=(items:any[],guests:any[]=[])=>{const by:any={};for(const i of items)for(const a of i.payerAllocations)by[a.memberId]=(by[a.memberId]||0)+a.amount;return {title:'Trip',date:1000,total:items.reduce((n,i)=>n+i.basePrice,0),items,payerIds:Object.keys(by),payerAllocations:Object.entries(by).map(([memberId,amount])=>({memberId,amount})),splitMethod:'manual',guests};};
const encode=(input:any,id='g',created=1000)=>encodeSparkExpense(input,room,members,'a',id,created);
test('Spark grouping keeps item payer ownership and canonical shares without duplicate CSV entries',()=>{
 const input=expense([item('Food',300,['a','b','c'],'a'),item('Clothes',80,['c','d'],'d')]);const rows=encode(input);const e=decodeSparkExpenses(rows)[0];
 assert.equal(e.total,380);assert.deepEqual(calculateExpensePaidAmounts(e),{r_a:300,r_d:80});assert.deepEqual(calculateExpenseMemberShares(e),{r_a:100,r_b:100,r_c:140,r_d:40});
 assert.deepEqual(calculateExpenseDebtTransfers(e),[{debtorMemberId:'r_b',creditorMemberId:'r_a',amount:100},{debtorMemberId:'r_c',creditorMemberId:'r_a',amount:100},{debtorMemberId:'r_c',creditorMemberId:'r_d',amount:40}]);
 const csv=buildHistoryCsv({expenses:[e,e],payments:[],members,seasons:[],audit:[],currency:'INR',scope:'test',exportedAt:1});assert.equal(csv.split('\n').filter(l=>l.startsWith('"expense"')).length,1);assert.equal(csv.split('\n').filter(l=>l.startsWith('"item_payment"')).length,2);
});
test('presentation JSON cannot forge shares or payer credit',()=>{
 const rows=encode(expense([item('Tea',30,['a','b'],'a')]));for(const sourceJson of ['not-json',JSON.stringify({item:item('Forged',99999,['b'],'b')}),JSON.stringify({item:{...item('Tea',30,['a','b'],'a'),payerAllocations:[{memberId:'r_b',amount:99999}]}})]){
  const e=decodeSparkExpenses([{...rows[0],sourceJson}])[0];assert.deepEqual(calculateExpenseMemberShares(e),{r_a:15,r_b:15});assert.deepEqual(calculateExpensePaidAmounts(e),{r_a:30});
 }
});
test('unequal guest shares and fractional remainder survive canonical reconstruction',()=>{
 const line:any=item('Meal',10.01,['a','b'],'a');line.consumers.push({memberId:'guest_1',extraAmount:0});line.assignedAmounts=[{memberId:'r_a',amount:2},{memberId:'r_b',amount:3},{memberId:'guest_1',amount:5.01}];line.payerAllocations=[{memberId:'r_a',amount:3},{memberId:'r_c',amount:7.01}];
 const e=decodeSparkExpenses(encode(expense([line],[{id:'guest_1',name:'Guest',sponsorMemberId:'r_d'}])))[0];assert.deepEqual(calculateExpenseMemberShares(e),{r_a:2,r_b:3,r_d:5.01});assert.equal(e.guests?.[0].name,'Guest');
 const tiny=decodeSparkExpenses(encode(expense([item('Tiny',.01,['a','b','c'],'c')])))[0];assert.equal(Object.values(calculateExpenseMemberShares(tiny)).reduce((a,b)=>a+b,0),.01);
});
test('approved facts allocate partial payments and offsets once; pending cash never reduces dues',()=>{
 const expenses=decodeSparkExpenses([...encode(expense([item('A pays',300,['a','b','c'],'a')]),'g1'),...encode(expense([item('B pays',40,['a'],'b')]),'g2')]);
 const records:any[]=[{id:'p1',sparkCashVersion:1,status:'approved',fromMemberId:'r_b',toMemberId:'r_a',amount:20,createdAt:2000,reviewedAtServer:{toMillis:()=>3000},allocations:[{expenseId:'g1',allocatedAmount:99999}]},{id:'p2',sparkCashVersion:1,status:'pending',fromMemberId:'r_b',toMemberId:'r_a',amount:40,createdAt:4000}];
 const decoded=decodeSparkPayments(records,expenses);assert.equal(financialSummary(expenses,decoded,'r_b',members).owedToOthers,40);assert.equal(financialSummary(expenses,decoded,'r_c',members).owedToOthers,100);
 const approved=decodeSparkPayments(records.map(p=>({...p,status:'approved'})),expenses);assert.equal(financialSummary(expenses,approved,'r_b',members).owedToOthers,0);
});
test('later expenses cannot consume old unallocated payments; legacy records keep their accounting',()=>{
 const expenses=decodeSparkExpenses(encode(expense([item('Later',30,['b'],'a')]),'new',10000));const old:any={id:'legacy',status:'approved',amount:1,allocations:[{expenseId:'old',allocatedAmount:1}]};
 const p=decodeSparkPayments([old,{id:'p',sparkCashVersion:1,status:'approved',fromMemberId:'r_b',toMemberId:'r_a',amount:10,createdAt:2000,reviewedAtServer:{toMillis:()=>3000}}],expenses);
 assert.equal(p[0],old);assert.deepEqual(p[1].allocations,[]);assert.equal(p[1].creditAmount,10);
});

test('partial repayment protects oldest source and reverse offsets without freezing newer expenses',()=>{
 const line=(id:string,date:number,payer='a')=>decodeSparkExpenses(encode({...expense([item('Rice',100,[payer==='a'?'b':'a'],payer)]),date},id))[0];
 const entries=[line('later',200),line('old',100)];
 const settle=(expenses:any[])=>decodeSparkPayments([{id:'p',createdAt:2000,sparkCashVersion:1,status:'approved',fromMemberId:'r_b',toMemberId:'r_a',amount:30}],expenses);
 const payments=settle(entries);
 assert.equal(payments[0].allocations[0].expenseId,'old');
 assert.throws(()=>assertRepaymentSafeEdit(entries,payments,entries[1]),/covers/);
 assert.doesNotThrow(()=>assertRepaymentSafeEdit(entries,payments,line('later',210)));
 assert.throws(()=>assertRepaymentSafeEdit(entries,payments,line('later',10)),/redirect/);
 const reverse=line('reverse',110,'b');
 const both=[...entries,reverse];
 assert.throws(()=>assertRepaymentSafeEdit(both,settle(both),reverse),/covers/);
});
