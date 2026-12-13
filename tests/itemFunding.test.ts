import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateItemPayers,calculateExpenseDebtTransfers,calculateExpensePaidAmounts,calculateExpenseTotal,normalizeExpenseItems} from '../src/services/expenseService';
import {validateExpense} from '../functions/server';
import {financialSummary} from '../src/services/financialSummary';
import {buildHistoryCsv} from '../src/services/csvExport';
import {paymentPlan} from '../src/services/settlementPolicy';
import {buildDebtLookup,calculatePendingDebtsBetweenMembers} from '../src/services/waterfallService';
import {csvSaveWorkflow} from '../src/services/csvSaveWorkflow';
import {Expense,ExpenseItem,Member,Room} from '../src/types';
const line=(name:string,amount:number,consumers:string[],payers:{memberId:string;amount:number}[]):ExpenseItem=>({name,foodId:null,basePrice:amount,amountMode:'split-total',consumers:consumers.map(memberId=>({memberId,extraAmount:0})),payerAllocations:payers});
const make=(items:ExpenseItem[]):Expense=>({id:'e',roomId:'r',seasonId:'s',createdBy:'uA',createdAt:Date.now(),date:Date.now(),title:'Trip',splitMethod:'manual',isUtility:false,items,total:calculateExpenseTotal(items),payerAllocations:aggregateItemPayers(items),payerIds:aggregateItemPayers(items).map(a=>a.memberId)});
const members=['A','B','C','D'].map(id=>({id,roomId:'r',userId:'u'+id,isActive:true,role:'member',displayName:id})) as Member[];
const room={id:'r',ownerIds:['uA'],activeSeasonId:'s'} as Room;
const input=(e:Expense)=>{const {id,roomId,seasonId,createdBy,createdAt,...rest}=e;return rest;};
test('item cash never funds unrelated clothes; total credit stays with actual payer',()=>{
 const e=make([line('Food',300,['A','B'],[{memberId:'A',amount:300}]),line('Clothes',898,['C','D'],[{memberId:'C',amount:898}])]);
 assert.deepEqual(calculateExpenseDebtTransfers(e),[{debtorMemberId:'B',creditorMemberId:'A',amount:150},{debtorMemberId:'D',creditorMemberId:'C',amount:449}]);
 assert.deepEqual(calculateExpensePaidAmounts(e),{A:300,C:898});
 const valid=validateExpense(input(e),room,members,'uA');assert.deepEqual(valid.items,e.items.map(i=>normalizeExpenseItems([i])[0]));
 const csv=buildHistoryCsv({expenses:[e,e],payments:[],members,seasons:[],audit:[],currency:'₹',scope:'test',exportedAt:Date.now()});
 assert.equal(csv.split('\n').filter(l=>l.startsWith('"item_payment"')).length,2);
});
test('different-item obligations preserve relationships and reciprocal debts net only between the same pair',()=>{
 const e=make([line('A pays B',100,['B'],[{memberId:'A',amount:100}]),line('B pays C',100,['C'],[{memberId:'B',amount:100}])]);
 assert.deepEqual(calculateExpenseDebtTransfers(e),[{debtorMemberId:'B',creditorMemberId:'A',amount:100},{debtorMemberId:'C',creditorMemberId:'B',amount:100}]);
 assert.equal(financialSummary([e],[],'B',members,'s').paidForOthers,100);
 const reciprocal=make([...e.items,line('B pays A',40,['A'],[{memberId:'B',amount:40}])]);
 assert.equal(calculateExpenseDebtTransfers(reciprocal).find(t=>t.debtorMemberId==='B')?.amount,60);
 const plan=paymentPlan([reciprocal],[],'B','A',20);
 const payment:any={id:'p',fromMemberId:'B',toMemberId:'A',amount:20,status:'approved',allocations:plan.allocations,offsetAllocations:plan.offsetAllocations,createdAt:Date.now()};
 assert.equal(calculatePendingDebtsBetweenMembers([reciprocal],[payment],'B','A')[0].pendingAmount,40);
});
test('multiple item payers, unequal shares, guests and remainder cents conserve money',()=>{
 const item=line('Meal',10.01,['A','B','guest_1'],[{memberId:'A',amount:3},{memberId:'C',amount:7.01}]);
 item.assignedAmounts=[{memberId:'A',amount:2},{memberId:'B',amount:3},{memberId:'guest_1',amount:5.01}];
 const e={...make([item]),guests:[{id:'guest_1',name:'Guest',sponsorMemberId:'D'}]};
 const transfers=calculateExpenseDebtTransfers(e);assert.equal(transfers.reduce((n,t)=>n+Math.round(t.amount*100),0),801);assert.ok(!transfers.some(t=>t.debtorMemberId==='A'));
 const cents=make([line('Tiny',.01,['A','B','C'],[{memberId:'C',amount:.01}])]);assert.deepEqual(calculateExpenseDebtTransfers(cents),[{debtorMemberId:'A',creditorMemberId:'C',amount:.01}]);
});
test('API rejects forged item funding, mixed provenance and mismatched aggregate credit',()=>{
 const e=make([line('Tea',30,['A','B'],[{memberId:'A',amount:30}])]);
 for(const a of [[{memberId:'outsider',amount:30}],[{memberId:'A',amount:15},{memberId:'A',amount:15}],[{memberId:'A',amount:31}],[{memberId:'A',amount:30.001}],[{memberId:'A',amount:-1}],[]])assert.throws(()=>validateExpense({...input(e),items:[{...e.items[0],payerAllocations:a}]},room,members,'uA'));
 assert.throws(()=>validateExpense({...input(e),items:[{...e.items[0],payerAllocations:[{memberId:'A',amount:30,ownerId:'uB'}]}]},room,members,'uA'),/Unexpected/);
 assert.throws(()=>validateExpense({...input(e),payerIds:['B'],payerAllocations:[{memberId:'B',amount:30}]},room,members,'uA'),/match the item/);
 const legacy={...e.items[0]};delete legacy.payerAllocations;
 assert.throws(()=>validateExpense({...input(e),items:[legacy]},room,members,'uA',e),/Keep the recorded/);
 const mixed=make([e.items[0],legacy]);assert.throws(()=>validateExpense({...input(mixed),payerAllocations:[{memberId:'A',amount:60}]},room,members,'uA'));
});
test('CSV chooses destination first, cancellation never fetches, and failures never report saved',async()=>{
 const calls:string[]=[];
 assert.equal(await csvSaveWorkflow(async()=>{calls.push('load');return 'csv';},async()=>{calls.push('choose');return {granted:true,directoryUri:'folder'};},async(folder,csv)=>{calls.push('write');assert.equal(folder,'folder');assert.equal(csv,'csv');}),true);assert.deepEqual(calls,['choose','load','write']);
 assert.equal(await csvSaveWorkflow(async()=>{throw Error('must not fetch');},async()=>({granted:false}),async()=>{throw Error('must not write');}),false);
 await assert.rejects(csvSaveWorkflow(async()=>{throw Error('read denied');},async()=>({granted:true,directoryUri:'folder'}),async()=>{}),/read denied/);
 await assert.rejects(csvSaveWorkflow(async()=>'csv',async()=>({granted:true,directoryUri:'folder'}),async()=>{throw Error('disk full');}),/disk full/);
});
import { sameItemScope, subItemConsumers } from '../src/services/draftItems';
test('sub-items scope identical catalogue choices and inherit only selected people',()=>{
 const parent={...line('Rice',100,['A','C'],[{memberId:'A',amount:100}]),foodId:'rice',lineId:'parent'};
 parent.consumers[0]={memberId:'A',quantity:5,extraAmount:20};
 const child={...parent,lineId:'child',parentLineId:'parent'};
 assert.equal(sameItemScope(parent,'rice','parent'),false);
 assert.equal(sameItemScope(child,'rice','parent'),true);
 assert.equal(sameItemScope(child,'rice',null),false);
 assert.deepEqual(subItemConsumers(parent),[{memberId:'A',quantity:1,extraAmount:0},{memberId:'C',quantity:1,extraAmount:0}]);
 assert.equal(parent.consumers[0].quantity,5);
});
import {selectItemPayer} from '../src/services/itemPayerSelection';
test('first payer choice replaces implicit self; later choices toggle multiple payers',()=>{
 let ids=selectItemPayer(['A'],'B',true);
 assert.deepEqual(ids,['B']);
 ids=selectItemPayer(ids,'C',false);assert.deepEqual(ids,['B','C']);
 ids=selectItemPayer(ids,'B',false);assert.deepEqual(ids,['C']);
 assert.deepEqual(selectItemPayer(['A'],'A',true),['A']);
 assert.deepEqual(selectItemPayer(['A'],'A',false),[]);
 assert.deepEqual(selectItemPayer(['A','B'],'C',false),['A','B','C']);
});

test('batch dues match individual debts after edits, offsets, credits and replays',()=>{
 const e=make([line('Meal',400,['A','B','C','D'],[{memberId:'A',amount:250},{memberId:'B',amount:150}])]);
 const reverse={...make([line('Taxi',50,['A'],[{memberId:'C',amount:50}])]),id:'taxi'};
 const payment={id:'p',status:'approved',fromMemberId:'C',toMemberId:'A',createdAt:10,amount:66,allocations:[{expenseId:e.id,allocatedAmount:60}],offsetAllocations:[{expenseId:'taxi',allocatedAmount:15}],creditAmount:6} as import('../src/types').Payment;
 const payments=[payment,payment,{...payment,id:'request',status:'pending' as const}];
 for(const expenses of [[reverse,e,e],[e,reverse],[reverse],[]]){
   const lookup=buildDebtLookup(expenses,payments);
   for(const a of members)for(const b of members){
     assert.deepEqual(lookup(a.id,b.id),calculatePendingDebtsBetweenMembers(expenses,payments,a.id,b.id));
   }
 }
});

test('failed CSV verification discards the new placeholder without writing data',async()=>{
 let calls=0;
 await assert.rejects(csvSaveWorkflow(async()=>'',async()=>({granted:true,directoryUri:'file'}),
   async()=>{throw Error('unexpected write');},async()=>{calls++;}),/No export data/);
 assert.equal(calls,1);
});
test('CSV nets both directions once and preserves equal offsets and duplicate filtering',()=>{
 const first=make([line('Meal',400,['A','B','C','D'],[{memberId:'A',amount:250},{memberId:'B',amount:150}])]);
 const second={...make([line('Ride',100,['A'],[{memberId:'C',amount:100}])]),id:'ride'};
 const expenses=[first,first,second];
 const csv=buildHistoryCsv({expenses,members,payments:[],seasons:[],audit:[],currency:'INR',scope:'test',exportedAt:7});
 const rows=csv.split('\r\n');
 const due=rows.filter(r=>r.startsWith('"net_due"'));
 const expected=members.flatMap(m=>financialSummary(expenses,[],m.id,members).relationships.filter(r=>r.owed).map(r=>[m.id,r.memberId,r.owed.toFixed(2)]));
 assert.equal(due.length,expected.length);
 for(const [from,to,amount] of expected)assert.ok(due.some(r=>r.includes('"'+from+'","'+to+'","'+amount+'"')));
 assert.equal(rows.filter(r=>r.startsWith('"current_set_off"')).length,1);
});
