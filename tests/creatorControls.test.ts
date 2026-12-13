import {sparkAction} from '../src/services/sparkActions';
import test from 'node:test';import assert from 'node:assert/strict';
import {readCreatorCsv,setCreatorHomeMode} from '../src/services/creatorControls';
import {featureEnabled} from '../src/services/featurePolicy';
function fixture() {
 const room:any={ownerIds:['a'],activeSeasonId:'s',currency:'₹',financialRevision:1};
 const members:any={r_a:{id:'r_a',roomId:'r',userId:'a',isActive:true,role:'member',displayName:'A',joinedAt:1},r_b:{id:'r_b',roomId:'r',userId:'b',isActive:true,role:'admin',displayName:'B',joinedAt:1}};
 const expense:any={id:'e',roomId:'r',seasonId:'s',createdBy:'a',title:'Meal',date:1000,createdAt:1000,total:100,splitMethod:'equal',payerIds:['r_a'],payerAllocations:[{memberId:'r_a',amount:100}],items:[{name:'Meal',basePrice:50,consumers:[{memberId:'r_a',extraAmount:0},{memberId:'r_b',extraAmount:0}]}]};
 let cached=false,overflow=false,revisionReads=0,race=false;
 const snap=(id:string,data:any)=>({id,exists:!!data,metadata:{fromCache:cached},data:()=>data});
 const ref:any={id:'r',get:async()=>{revisionReads++;return snap('r',{...room,financialRevision:race&&revisionReads===1?0:room.financialRevision});},collection:(name:string)=>({doc:(id:string)=>({id,get:async()=>snap(id,members[id])}),limit:(n:number)=>{assert.equal(n,10001);return {get:async()=>({metadata:{fromCache:cached},size:overflow?10001:1,docs:(name==='members'?Object.values(members):name==='expenses'?[expense]:name==='seasons'?[{id:'s',name:'Current',startDate:1}]:[]).map((row:any)=>({id:row.id,data:()=>row}))})};}})};
 const writes:any[]=[];const db:any={runTransaction:async(fn:any)=>fn({get:(r:any)=>r.get(),update:(r:any,data:any)=>writes.push({id:r.id,...data})})};
 return {ref,db,room,members,writes,setCached:()=>cached=true,setOverflow:()=>overflow=true,setRace:()=>race=true};
}
test('verified creator authority outranks delegated role and only writes Home Mode',async()=>{
 const f=fixture();await setCreatorHomeMode(f.db,f.ref,'a','r_b',true);assert.deepEqual(f.writes,[{id:'r_b',homeMode:true}]);
 await assert.rejects(setCreatorHomeMode(f.db,f.ref,'b','r_a',true),/creator/);await assert.rejects(setCreatorHomeMode(f.db,f.ref,'a','foreign',true),/active member/);await assert.rejects(setCreatorHomeMode(f.db,f.ref,'a','r_b','yes' as any),/valid/);
 f.members.r_a.isActive=false;await assert.rejects(setCreatorHomeMode(f.db,f.ref,'a','r_b',true),/creator/);
});
test('creator CSV uses fresh coherent original records; nonowner, cache and oversized reads reject',async()=>{
 const f=fixture();f.setRace();const csv=await readCreatorCsv(f.ref,'a');assert.match(csv,/Creator · complete room history/);assert.ok(csv.includes('"expense","e"'));assert.ok(csv.includes('"net_due","r_b__r_a"'));assert.ok(csv.includes('50.00'));await assert.rejects(readCreatorCsv(f.ref,'b'),/creator/);
 const cache=fixture();cache.setCached();await assert.rejects(readCreatorCsv(cache.ref,'a'),/Connect/);
 const oversized=fixture();oversized.setOverflow();await assert.rejects(readCreatorCsv(oversized.ref,'a'),/too large/);
});
test('owner can recover CSV and bypass room restrictions; member/delegated admin and global financial controls stay protected',()=>{
 assert.equal(featureEnabled('exports',{exports:false},{exports:false},true),true);assert.equal(featureEnabled('exports',{exports:false},{exports:false},false),false);
 assert.equal(featureEnabled('payments',{}, {payments:false},true),true);assert.equal(featureEnabled('payments',{}, {payments:false},false),false);assert.equal(featureEnabled('payments',{payments:false},{payments:true},true),false);
 assert.equal(featureEnabled('reminders',{}, {reminders:false},true),false);
});

test('admin CSV follows history visibility and rejects access revoked during export', async()=>{
 const f=fixture();
 const actor=f.members.r_b;
 let pause=false,reads=0;
 const room={...f.ref,collection:(name:string)=>{
   const collection=f.ref.collection(name);
   const get=async()=>collection.limit(10001).get();
   return {...collection,get,where:(key:string,op:string,id:string)=>{
     assert.deepEqual([key,op,id],['involvedMemberIds','array-contains','r_b']);
     return {get:async()=>({docs:[]})};
   }};
 }};
 const db={collection:(name:string)=>({doc:()=>name==='rooms'?room:{get:async()=>({data:()=>({features:{exports:!(pause&&reads++>0)}})})}})};
 const run=()=>sparkAction(db,()=>null,'b','r','exportCsv',{});
 const scoped=await run();
 assert.match(scoped.csv,/My authorized history/);
 assert.doesNotMatch(scoped.csv,/"expense","e"/);
 actor.canViewAllExpenses=true;
 const full=await run();
 assert.match(full.csv,/Complete room history/);
 assert.match(full.csv,/"expense","e"/);
 pause=true;
 await assert.rejects(run(),/paused/);
});
