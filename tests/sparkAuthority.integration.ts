import test from 'node:test';
import assert from 'node:assert/strict';
import {sparkAction} from '../src/services/sparkActions';
import {decodeSparkExpenses} from '../src/services/sparkCodec';
import {stableSerialize} from '../src/services/expensePolicy';
const host=process.env.FIRESTORE_EMULATOR_HOST;
if(!host||! /^(127\.0\.0\.1|localhost):\d+$/.test(host))throw new Error('Local emulator required');
const project='demo-billturn',root=`http://${host}/v1/projects/${project}/databases/(default)/documents`;
const room=`spark-${Date.now()}`,member=(uid:string)=>`${room}_${uid}`;
const stamp=()=>({__stamp:true});
const wire=(v:any):any=>v===null?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:typeof v==='bigint'?{integerValue:v.toString()}:typeof v==='number'?(Number.isSafeInteger(v)?{integerValue:String(v)}:{doubleValue:v}):v?.toMillis?{timestampValue:new Date(v.toMillis()).toISOString()}:Array.isArray(v)?{arrayValue:{values:v.map(wire)}}:{mapValue:{fields:fields(v)}};
const fields=(v:any):any=>Object.fromEntries(Object.entries(v).map(([k,n])=>[k,wire(n)]));
const unwire=(v:any):any=>'stringValue'in v?v.stringValue:'doubleValue'in v?v.doubleValue:'integerValue'in v?Number(v.integerValue):'booleanValue'in v?v.booleanValue:'nullValue'in v?null:'timestampValue'in v?{toMillis:()=>Date.parse(v.timestampValue)}:'arrayValue'in v?(v.arrayValue.values||[]).map(unwire):Object.fromEntries(Object.entries(v.mapValue?.fields||{}).map(([k,n])=>[k,unwire(n)]));
const token=(uid:string)=>{const b=(v:any)=>Buffer.from(JSON.stringify(v)).toString('base64url');return `${b({alg:'none'})}.${b({sub:uid,user_id:uid,aud:project,iss:`https://securetoken.google.com/${project}`,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,firebase:{sign_in_provider:'custom',identities:{}}})}.`;};
async function req(path:string,uid:string,method='GET',body?:any){const res=await fetch(`${root}${path}`,{method,headers:{Authorization:`Bearer ${uid==='system'?'owner':token(uid)}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const value=await res.json();if(!res.ok)throw Object.assign(new Error(JSON.stringify(value)),{status:res.status});return value;}
const snap=(v:any)=>({exists:!!v.name,id:v.name?.split('/').pop(),data:()=>unwire({mapValue:{fields:v.fields||{}}})});
function database(uid:string){
 const reference=(path:string):any=>({id:path.split('/').pop(),path,collection:(n:string)=>collection(`${path}/${n}`),get:async()=>{try{return snap(await req('/'+path,uid));}catch(e:any){if(e.status===404)return {exists:false,id:path.split('/').pop(),data:()=>undefined};throw e;}}});
 const collection=(path:string,filter?:any):any=>({doc:(id='generated'+Date.now())=>reference(`${path}/${id}`),where:(field:string,op:string,value:any)=>collection(path,{fieldFilter:{field:{fieldPath:field},op:'ARRAY_CONTAINS',value:wire(value)}}),get:async()=>{const parts=path.split('/'),id=parts.pop(),prefix=parts.length?'/'+parts.join('/'):'';const rows=await req(prefix+':runQuery',uid,'POST',{structuredQuery:{from:[{collectionId:id}],...(filter?{where:filter}:{})}});return {docs:rows.filter((r:any)=>r.document).map((r:any)=>snap(r.document))};}});
 return {collection,runTransaction:async(work:any)=>{const writes:any[]=[];const tx={get:(r:any)=>r.get(),set:(r:any,v:any)=>put(r,v,false),update:(r:any,v:any)=>put(r,v,true),delete:(r:any)=>writes.push({delete:`projects/${project}/databases/(default)/documents/${r.path}`})};const put=(r:any,v:any,update:boolean)=>{const plain:any={},transforms:any[]=[];for(const [k,n]of Object.entries(v)){if((n as any)?.__stamp)transforms.push({fieldPath:k,setToServerValue:'REQUEST_TIME'});else plain[k]=n;}writes.push({update:{name:`projects/${project}/databases/(default)/documents/${r.path}`,fields:fields(plain)},...(update?{updateMask:{fieldPaths:Object.keys(plain)},currentDocument:{exists:true}}:{}),...(transforms.length?{updateTransforms:transforms}:{})});};const result=await work(tx);if(writes.length)await req(':commit',uid,'POST',{writes});return result;}};
}
const call=(uid:string,action:string,payload:any)=>sparkAction(database(uid),stamp,uid,room,action,payload);
const seed=(path:string,v:any)=>req('/'+path,'system','PATCH',{fields:fields(v)});
const item=(payer='alice')=>({name:'Meal',foodId:null,basePrice:300,amountMode:'split-total',consumers:['alice','bob','creator'].map(uid=>({memberId:member(uid),extraAmount:0})),payerAllocations:[{memberId:member(payer),amount:300}]});
const input=(payer='alice')=>({title:'Lunch',date:Date.now(),items:[item(payer)],payerIds:[member(payer)],payerAllocations:[{memberId:member(payer),amount:300}],total:300,splitMethod:'manual',guests:[],isUtility:false});
const group=(uid:string,key:string)=>`${member(uid)}__${key}`;
const key='abcdefghijklmnop';
test.before(async()=>{await seed(`rooms/${room}`,{id:room,name:'Spark test',ownerIds:['creator'],activeSeasonId:'s',currency:'INR',createdAt:1});for(const uid of ['creator','alice','bob'])await seed(`rooms/${room}/members/${member(uid)}`,{id:member(uid),roomId:room,userId:uid,role:uid==='creator'?'admin':'member',isActive:true,displayName:uid,homeMode:false});});
test('ordinary member saves immediately; creator saves without separate admin approval; retries do not duplicate',async()=>{
 for(const uid of ['alice','creator']){const payload={requestId:key,expense:input(uid)};await call(uid,'createExpense',payload);await call(uid,'createExpense',payload);const saved=await database(uid).collection('rooms').doc(room).collection('expenses').doc(group(uid,key)+'__0').get();assert.equal(saved.data().totalCents,30000);assert.equal(saved.data().createdBy,uid);}
});
test('a second pending payment with the same details is rejected, while the original can retry',async()=>{
 const payload={requestId:member('alice')+'__distinctretry001',toMemberId:member('bob'),amount:7,method:'Cash',note:'duplicate guard'};
 await call('alice','createPayment',payload);
 await assert.rejects(call('alice','createPayment',{...payload,requestId:member('alice')+'__distinctretry002'}),/already awaiting approval/);
 assert.equal((await call('alice','createPayment',payload)).id,payload.requestId);
 await call('alice','transitionPayment',{id:payload.requestId,status:'cancelled'});
});
test('creator can delete an expired pre-settlement expense and a lender can remove their own eligible loan',async()=>{
 const expense=await call('alice','createExpense',{requestId:key+'expired',expense:input()});
 const path=`rooms/${room}/expenses/${expense.id}__0`;
 const original=(await database('system').collection('rooms').doc(room).collection('expenses').doc(expense.id+'__0').get()).data();
 const old=Date.now()-172800000;
 await seed(path,{...original,createdAt:old,serverCreatedAt:{toMillis:()=>old}});
 await assert.rejects(call('alice','deleteExpense',{id:expense.id}));
 await call('creator','deleteExpense',{id:expense.id});
 const loan=await call('alice','createLoan',{requestId:key+'removeLoan',toMemberId:member('bob'),amount:8,note:'Test'});
 await assert.rejects(call('bob','deleteLoan',{id:loan.id}));
 await call('alice','deleteLoan',{id:loan.id});
});
test('outsider, mismatched payer totals and forged participant are rejected',async()=>{
 await assert.rejects(call('outsider','createExpense',{requestId:key,expense:input()}));
 await assert.rejects(call('alice','createExpense',{requestId:key+'2',expense:{...input(),total:1}}));
 const bad=input();bad.items[0].consumers[0].memberId='differentRoom_eve';await assert.rejects(call('alice','createExpense',{requestId:key+'3',expense:bad}));
});
test('actual database rules reject forged author, cent totals, negative shares, mass assignment and foreign member even inside atomic write',async()=>{
 const ref=database('alice').collection('rooms').doc(room),original=(await ref.collection('expenses').doc(group('alice',key)+'__0').get()).data();
 for(const patch of [{createdBy:'bob'},{totalCents:1},{sharesCents:{[member('alice')]:-1,[member('bob')]:30001}},{role:'admin'},{paidCents:{foreign:30000}},{paidCents:{[member('alice')]:30000.5}},{sharesCents:{[member('alice')]:9223372036854775807n,[member('bob')]:9223372036854775807n,[member('creator')]:30002n}}]){
  const id=group('alice','forged'+Math.random().toString(36).slice(2));
  await assert.rejects(database('alice').runTransaction(async(tx:any)=>{const r=await tx.get(ref),rate=database('alice').collection('_sparkRateLimits').doc('alice'),rs=await tx.get(rate);tx.set(rate,{...rs.data(),count:rs.data().count+1,lastWrite:stamp()});tx.update(ref,{financialRevision:r.data().financialRevision+1});tx.set(ref.collection('sparkGroups').doc(id),{createdBy:'alice',createdAt:stamp(),fingerprint:'bad'});tx.set(ref.collection('expenses').doc(id+'__0'),{...original,id:id+'__0',groupId:id,serverCreatedAt:stamp(),...patch});}), (e:any)=>e.status===403);
 }
});
test('sender cannot self-approve; recipient can approve and money cannot be overwritten',async()=>{
 const later={...input(),title:'Second meal'};
 const second=await call('alice','createExpense',{requestId:key+'later',expense:later});
 const id=member('bob')+'__payment123456789';await call('bob','createPayment',{requestId:id,toMemberId:member('alice'),amount:50,method:'Cash'});
 await assert.rejects(call('bob','transitionPayment',{id,status:'approved'}));
 await call('alice','transitionPayment',{id,status:'approved'});
 const p=await database('alice').collection('rooms').doc(room).collection('payments').doc(id).get();assert.equal(p.data().status,'approved');
 const edit=async(id:string,date:number)=>{
  const row=await database('alice').collection('rooms').doc(room).collection('expenses').doc(id+'__0').get();
  const current=decodeSparkExpenses([row.data()])[0];
  return call('alice','updateExpense',{id,expectedRevision:stableSerialize(current),expense:{...later,title:'Edited meal',date}});
 };
 await assert.rejects(edit(group('alice',key),later.date),/covers this expense/);
 await assert.rejects(edit(second.id,1),/redirect/);
 await edit(second.id,later.date);
 assert.equal((await database('alice').collection('rooms').doc(room).collection('expenses').doc(second.id+'__0').get()).data().title,'Edited meal');
 await assert.rejects(database('bob').runTransaction(async(tx:any)=>tx.update(database('bob').collection('rooms').doc(room).collection('payments').doc(id),{amount:5000})),(e:any)=>e.status===403);
});
test('cross-user read/update/delete and privileged counter reset are denied',async()=>{
 const db=database('outsider'),r=db.collection('rooms').doc(room),id=group('alice',key)+'__0';
 await assert.rejects(r.collection('expenses').doc(id).get());
 await assert.rejects(db.runTransaction(async(tx:any)=>tx.delete(r.collection('expenses').doc(id))));
 await assert.rejects(database('alice').runTransaction(async(tx:any)=>tx.update(database('alice').collection('_sparkRateLimits').doc('alice'),{count:0,lastWrite:stamp()})));
});
test('large supported item and batch boundaries save without rule evaluation overflow',async()=>{
 const ids=Array.from({length:8},(_,i)=>'person'+i);
 for(const uid of ids)await seed(`rooms/${room}/members/${member(uid)}`,{id:member(uid),roomId:room,userId:uid,role:'member',isActive:true,displayName:uid,homeMode:false});
 const big:any={...input(),items:[{...item(),basePrice:8,consumers:ids.map(uid=>({memberId:member(uid),extraAmount:0})),payerAllocations:ids.map(uid=>({memberId:member(uid),amount:1}))}],payerIds:ids.map(member),payerAllocations:ids.map(uid=>({memberId:member(uid),amount:1})),total:8};
 await call('creator','createExpense',{requestId:key+'manypeople',expense:big});
 const all=await database('creator').collection('rooms').doc(room).collection('expenses').get();const previous=decodeSparkExpenses(all.docs.map((d:any)=>({...d.data(),id:d.id}))).find(e=>e.id===group('creator',key+'manypeople'))!;
 await call('creator','updateExpense',{id:previous.id,expectedRevision:stableSerialize(previous),expense:{...big,note:'Updated'}});
 const updatedRows=await database('creator').collection('rooms').doc(room).collection('expenses').get();const updated=decodeSparkExpenses(updatedRows.docs.map((d:any)=>({...d.data(),id:d.id}))).find(e=>e.id===previous.id)!;
 const twice=ids.map(uid=>({memberId:member(uid),amount:2}));await call('creator','updateExpense',{id:updated.id,expectedRevision:stableSerialize(updated),expense:{...big,total:16,items:[{...big.items[0],basePrice:16,payerAllocations:twice}],payerAllocations:twice}});
 const many={...input('creator'),items:Array.from({length:100},()=>item('creator')),total:30000,payerAllocations:[{memberId:member('creator'),amount:30000}]};
 await call('creator','createExpense',{requestId:key+'manyitems',expense:many});
});
test('legacy pending transfer can be reviewed safely and self Home Mode respects owner permission',async()=>{
 const id='legacyPending';await seed(`rooms/${room}/payments/${id}`,{id,roomId:room,seasonId:'s',fromMemberId:member('bob'),toMemberId:member('creator'),amount:10,method:'Cash',note:'',status:'pending',createdAt:Date.now(),allocations:[{expenseId:'old',allocatedAmount:999}],involvedMemberIds:[member('bob'),member('creator')]});
 await call('creator','transitionPayment',{id,status:'approved'});const p=await database('creator').collection('rooms').doc(room).collection('payments').doc(id).get();assert.equal(p.data().sparkCashVersion,1);assert.deepEqual(p.data().allocations,[]);
 await call('bob','setHomeMode',{memberId:member('bob'),homeMode:true});
 await assert.rejects(call('bob','setHomeMode',{memberId:member('creator'),homeMode:true}));
 const mr=database('system').collection('rooms').doc(room).collection('members').doc(member('bob'));const old=await mr.get();await seed(mr.path,{...old.data(),canManageHomeMode:false});
 await assert.rejects(call('bob','setHomeMode',{memberId:member('bob'),homeMode:false}));
});
test('room feature pause affects members immediately but creator retains control; global pause applies to creator too',async()=>{
 const r=database('system').collection('rooms').doc(room),old=(await r.get()).data();
 await seed(r.path,{...old,roomRules:{features:{expenses:false}}});await assert.rejects(call('alice','createExpense',{requestId:key+'paused',expense:input()}));
 await call('creator','createExpense',{requestId:key+'ownerEnabled',expense:input('creator')});
 await seed('appConfig/controls',{features:{expenses:false}});await assert.rejects(call('creator','createExpense',{requestId:key+'globalPaused',expense:input('creator')}));
 await seed('appConfig/controls',{features:{}});await seed(r.path,{...(await r.get()).data(),roomRules:{features:{}}});
});
test('assigned task completion and lending work without a Cloud Function',async()=>{
 await seed(`rooms/${room}/tasks/task`,{id:'task',roomId:room,title:'Cooking',rotationMemberIds:[member('alice'),member('bob')],currentTurnMemberId:member('alice'),rotationStartDate:1,lastUpdated:1,status:'pending'});
 await assert.rejects(call('bob','advanceTask',{id:'task',expectedUpdatedAt:1,automatic:false}));
 await call('alice','advanceTask',{id:'task',expectedUpdatedAt:1,automatic:false});
 const loan={requestId:key+'loan',toMemberId:member('bob'),amount:75,note:'Bus fare'};await call('creator','createLoan',loan);await call('creator','createLoan',loan);
 const e=await database('creator').collection('rooms').doc(room).collection('expenses').doc(group('creator',loan.requestId)+'__0').get();assert.equal(e.data().kind,'loan');assert.equal(e.data().paidCents[member('creator')],7500);
});
test('unauthenticated reads and writes never reach financial records',async()=>{
 const path=`/rooms/${room}/expenses/${group('alice',key)}__0`;
 assert.equal((await fetch(root+path)).status,403);
 assert.equal((await fetch(root+path,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:fields({totalCents:1})})})).status,403);
});
test('delegated admin without private-history access cannot alter private item metadata',async()=>{
 await seed(`rooms/${room}/members/${member('promoted')}`,{id:member('promoted'),roomId:room,userId:'promoted',role:'admin',isActive:true});
 const db=database('promoted'),r=db.collection('rooms').doc(room),target=r.collection('expenses').doc(group('alice',key)+'__0');
 await assert.rejects(target.get(),(e:any)=>e.status===403);
 await assert.rejects(db.runTransaction(async(tx:any)=>{const roomSnap=await tx.get(r);tx.set(db.collection('_sparkRateLimits').doc('promoted'),{window:stamp(),lastWrite:stamp(),count:1});tx.update(r,{financialRevision:roomSnap.data().financialRevision+1});tx.update(target,{sourceJson:'{}'});}),(e:any)=>e.status===403);
});
test('shared database rate window returns 429 and rules reject direct bypass',async()=>{
 await seed('_sparkRateLimits/alice',{window:{toMillis:()=>Date.now()},lastWrite:{toMillis:()=>Date.now()},count:60});
 await assert.rejects(call('alice','setHomeMode',{memberId:member('alice'),homeMode:true}),(e:any)=>e.status===429);
 await assert.rejects(database('alice').runTransaction(async(tx:any)=>tx.update(database('alice').collection('_sparkRateLimits').doc('alice'),{count:61,lastWrite:stamp()})),(e:any)=>e.status===403);
});
