import test from 'node:test';import assert from 'node:assert/strict';
import {readFinancialSnapshot} from '../src/services/financialSnapshot';
import {attentionCount} from '../src/services/attentionPolicy';
import {automaticDueRequests} from '../src/services/dueRequests';
import {contextualPicks} from '../src/services/catalogueRanking';
import {financialSummary,personalAverage} from '../src/services/financialSummary';
import {loanExpense} from '../src/services/lendingPolicy';
import {buildHistoryCsv} from '../src/services/csvExport';
import {authenticatedRequest} from '../src/services/sessionPolicy';
import {formatError} from '../src/utils/errorHelpers';
const a:any={id:'a',isActive:true,userId:'u',displayName:'A'},b:any={id:'b',isActive:true,userId:'v',displayName:'B'},room:any={id:'r',activeSeasonId:'new'};
const meal=(id:string,seasonId='new',payer='a',total=100):any=>({id,roomId:'r',seasonId,title:'Meal',date:1000,createdAt:1000,total,payerIds:[payer],payerAllocations:[{memberId:payer,amount:total}],items:[{name:'Food',foodId:'food',basePrice:total/2,consumers:['a','b'].map(memberId=>({memberId,extraAmount:0}))}],splitMethod:'manual'});
test('coherent server read retries changed revisions and rejects cached or deleted snapshots',async()=>{
 let calls=0;const scopes:string[]=[];const ref:any={get:async()=>{const revision=++calls===1?1:2;return {exists:true,metadata:{},data:()=>({activeSeasonId:'s',financialRevision:revision})};},collection:(name:string)=>({where:(_f:string,_op:string,id:string)=>{scopes.push(id);return {get:async()=>({docs:[{id:name,data:()=>({revision:calls})}],metadata:{}})};},get:async()=>({docs:[],metadata:{}})})};
 const result=await readFinancialSnapshot(ref,'a',false);assert.equal(calls,4);assert.equal(result.expenses[0].id,'expenses');assert.deepEqual(scopes,['a','a','a','a']);
 ref.get=async()=>({exists:true,metadata:{fromCache:true},data:()=>({activeSeasonId:'s'})});await assert.rejects(readFinancialSnapshot(ref,'a',false),/Connect/);
 ref.get=async()=>({exists:false});await assert.rejects(readFinancialSnapshot(ref,'a',false),/no longer/);
});
test('automatic requests net reciprocal dues, subtract pending once and never create payable badges',()=>{
 const expenses=[meal('1'),meal('2','new','b',20)];const payment:any={id:'p',fromMemberId:'b',toMemberId:'a',amount:15,status:'pending'};
 const requests=automaticDueRequests(expenses,[payment,payment],'b',[a,b]);assert.equal(requests.length,1);assert.equal(requests[0].amount,25);assert.equal(requests[0].payable,true);assert.equal(attentionCount([payment],[],'b',true),0);assert.equal(attentionCount([payment,payment],[],'a',true),1);assert.equal(attentionCount([payment],[],'a',false),0);
 assert.equal(automaticDueRequests([meal('1'),meal('2','new','b')],[],'a',[a,b]).length,0);
});
test('current-session spending excludes loans and old consumption while carrying unpaid dues',()=>{
 const loan=loanExpense(room,a,b,75,'Bus fare',2000);loan.id='loan';const expenses=[meal('old','old'),meal('new'),loan];
 const s=financialSummary(expenses,[],'a',[a,b],'new');assert.equal(s.totalSpent,50);assert.equal(s.personallyPaid,100);assert.equal(s.owedByOthers,175);assert.equal(personalAverage(expenses,'b').count,2);
 assert.equal(financialSummary(expenses,[],'b',[a,b],'new').owedToOthers,175);
});
test('lending rejects self, inactive borrower, negative/fractional/non-numeric amounts',()=>{
 for(const amount of [-1,0,Infinity,NaN,1.001,10000001,'100'] as any[])assert.throws(()=>loanExpense(room,a,b,amount,'',1));
 assert.throws(()=>loanExpense(room,a,a,10,'',1));assert.throws(()=>loanExpense(room,a,{...b,isActive:false},10,'',1));
 const loan=loanExpense(room,a,b,1.01,'',1);assert.deepEqual(loan.payerIds,['a']);assert.equal(loan.items[0].consumers[0].memberId,'b');assert.equal(loan.seasonId,'new');
});
test('weekday Smart Pick favors recent weekly patterns over old popularity and excludes future/loans',()=>{
 const when=new Date(2026,9,9,12).getTime();const foods=['food','tea','future'].map(id=>({id,name:id,isActive:true,roomId:'r',category:'Food',defaultPrice:1}));
 const recent={...meal('recent'),date:when-7*86400000};const old=Array.from({length:30},(_,i)=>({...meal('old'+i),date:when-90*86400000,items:[{...meal('x').items[0],foodId:'tea'}]}));
 const picks=contextualPicks(foods,[recent,recent,...old,{...meal('future'),date:when+86400000,items:[{...meal('x').items[0],foodId:'future'}]}],when,'a');assert.equal(picks[0].food.id,'food');assert.equal(picks[0].reason,'Same day last week');
 assert.equal(picks[0].score,contextualPicks(foods,[recent],when,'a')[0].score);
});
test('CSV records original sessions, names, source dates and reverse set-off direction without duplicate sources',()=>{
 const loan={...loanExpense(room,a,b,75,'',2000),id:'loan'};const payment:any={id:'p',fromMemberId:'b',toMemberId:'a',amount:5,method:'Cash',status:'approved',createdAt:3000,allocations:[],offsetAllocations:[{expenseId:'e',allocatedAmount:10},{expenseId:'e',allocatedAmount:5}]};
 const csv=buildHistoryCsv({expenses:[meal('e','old'),loan,loan],payments:[payment,payment],members:[a,b],seasons:[{id:'old',name:'Previous'} as any],audit:[],currency:'₹',scope:'Authorized history',exportedAt:4000});
 const rows=csv.split('\r\n');assert.equal(rows.filter(l=>l.startsWith('"loan",')).length,1);const offset=rows.find(l=>l.startsWith('"set_off",'))!;assert.ok(offset.includes('"a","b","15.00"'));assert.ok(offset.includes('1970-01-01T00:00:01.000Z'));assert.ok(csv.includes('"Previous"'));assert.ok(csv.includes('"split_detail"'));
});
test('403, HTML 404 and 429 keep auth and never retry writes; malformed success stays unconfirmed',async()=>{
 let calls=0,expires=0;const auth={currentUser:{getIdToken:async()=> 'token'}};
 for(const status of [403,404,429])await assert.rejects(authenticatedRequest(auth,async()=>{calls++;return {status,ok:false,json:async()=>{throw Error('HTML');}};},async()=>{expires++;}));
 assert.equal(calls,3);assert.equal(expires,0);await assert.rejects(authenticatedRequest(auth,async()=>({status:200,ok:true,json:async()=>({})}),async()=>{}),/confirmed/);
});
test('missing backend, missing record and server failure are not reported as a lost connection',async()=>{
 const auth={currentUser:{getIdToken:async()=> 'token'}};let expires=0;
 const attempt=(status:number,body:any)=>authenticatedRequest(auth,async()=>({status,ok:false,json:async()=>{if(!body)throw new Error('HTML');return body;}}),async()=>{expires++;});
 try{await attempt(404,null);assert.fail('should reject');}catch(e:any){assert.equal(e.code,'service-not-deployed');assert.equal(e.status,404);assert.match(formatError(e),/server setup is incomplete/);assert.doesNotMatch(formatError(e),/No connection/);}
 try{await attempt(404,{error:{code:'not-found',message:'Expense no longer exists.'}});assert.fail('should reject');}catch(e:any){assert.equal(e.code,'not-found');assert.equal(formatError(e),'Expense no longer exists.');}
 try{await attempt(503,{error:{code:'unavailable',message:'Temporarily unavailable.'}});assert.fail('should reject');}catch(e:any){assert.match(formatError(e),/service/i);assert.doesNotMatch(formatError(e),/No connection/);}
 assert.equal(expires,0);assert.match(formatError(new TypeError('Network request failed')),/No connection/);
});
