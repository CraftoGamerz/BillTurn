import {Expense,Member,Room,Payment} from '../types';
import {assertRepaymentSafeEdit,encodeSparkExpense,decodeSparkExpenses,decodeSparkPayments} from './sparkCodec';
import {stableSerialize,assertExpenseWindow} from './expensePolicy';
import {isRoomOwner,isRoomAdmin,canViewAllHistory} from './expensePrivacy';
import {actionFeature,featureEnabled,restrictionMessage} from './featurePolicy';
import {buildHistoryCsv} from './csvExport';
import {loanExpense} from './lendingPolicy';
import {planSmallBalanceSettlements} from './waterfallService';
import {ApiError} from './apiError';
const rows=(s:any)=>s.docs.map((d:any)=>({...d.data(),id:d.id}));
const data=(s:any)=>({...s.data(),id:s.id});
const denied=()=>{throw new ApiError('permission-denied','Admin has restricted this action.',403);};
const identifier=(v:any)=>{if(typeof v!=='string'||! /^[A-Za-z0-9_-]{1,240}$/.test(v))throw new Error('Invalid record identifier.');return v;};
const millis=(v:any)=>v?.toMillis?.()||0;
const allowedActions=['createExpense','updateExpense','deleteExpense','createPayment','transitionPayment','createLoan','deleteLoan','setHomeMode','advanceTask','exportCsv','deleteSeason','deleteRoom','anonymizeGuests','settlePairRemainder'];

/** Native Firestore transactions are untrusted proposals; firestore.rules authorizes every write. */
export async function sparkAction(db:any,stamp:()=>any,uid:string,roomId:string,action:string,payload:any):Promise<any>{
 identifier(roomId);if(!allowedActions.includes(action))throw new Error('Unsupported room action.');
 const ref=db.collection('rooms').doc(roomId),actorId=`${roomId}_${uid}`,actorRef=ref.collection('members').doc(actorId);
 const [rs,ms,controls]=await Promise.all([ref.get({source:'server'}),actorRef.get({source:'server'}),db.collection('appConfig').doc('controls').get({source:'server'})]);
 const room=data(rs) as Room,actor=data(ms) as Member;
 if(!rs.exists||room.isDeleted||!ms.exists||!actor.isActive||actor.userId!==uid)denied();
 const feature=actionFeature(action);if(feature&&!featureEnabled(feature,controls.data()?.features,room.roomRules?.features,isRoomOwner(room,actor)))throw new Error(restrictionMessage(feature));
 const full=canViewAllHistory(room,actor);
 const query=(name:string)=>full?ref.collection(name):ref.collection(name).where('involvedMemberIds','array-contains',actorId);
 const read=async()=>{
  for(let i=0;i<3;i++){
   const before=await ref.get({source:'server'});const [e,p]=await Promise.all([query('expenses').get({source:'server'}),query('payments').get({source:'server'})]);const after=await ref.get({source:'server'});
   if((before.data()?.financialRevision||0)!==(after.data()?.financialRevision||0))continue;
   const raw=rows(e),expenses=decodeSparkExpenses(raw),payments=decodeSparkPayments(rows(p),expenses);
   return {raw,expenses,payments,revision:after.data()?.financialRevision||0};
  }throw new Error('Your room changed. Please retry.');
 };
 const write=async(work:(tx:any,r:any,member:Member)=>Promise<any>,revision?:number)=>db.runTransaction(async(tx:any)=>{
  const rateRef=db.collection('_sparkRateLimits').doc(uid);
  const [freshRoom,freshMember,rate]=await Promise.all([tx.get(ref),tx.get(actorRef),tx.get(rateRef)]);
  const r=data(freshRoom),m=data(freshMember) as Member;
  if(!freshRoom.exists||r.isDeleted||!m.isActive||m.userId!==uid)denied();
  if(revision!==undefined&&(r.financialRevision||0)!==revision)throw new Error('Your room changed. Refresh and retry.');
  const now=Date.now(),old=rate.data(),current=old&&now-millis(old.window)<60000;
  if(current&&old.count>=60)throw new ApiError('resource-exhausted','Please wait a minute before trying again.',429);
  const result=await work(tx,r,m);
  tx.set(rateRef,{window:current?old.window:stamp(),lastWrite:stamp(),count:current?old.count+1:1});
  tx.update(ref,{financialRevision:(r.financialRevision||0)+1});
  return result;
 });
 const ensureRoster=async(encoded:ReturnType<typeof encodeSparkExpense>)=>{
  // Roster is an owner-managed set of known room identities; non-owners may append one verified active identity.
  const required=[...new Set(encoded.flatMap(e=>[...Object.keys(e.sharesCents),...Object.keys(e.paidCents),...e.involvedMemberIds]))];
  const alreadyKnown=new Set<string>(rs.data()?.sparkMemberIds||[]);
  for(const id of required.filter(id=>!alreadyKnown.has(id))){
   await db.runTransaction(async(tx:any)=>{const r=await tx.get(ref);const known=r.data()?.sparkMemberIds||[];if(known.includes(id))return;
    const member=await tx.get(ref.collection('members').doc(id));if(!member.exists||!member.data().isActive)throw new Error('A selected person is no longer active.');
    tx.update(ref,{sparkMemberIds:[...known,id],sparkAddedMemberId:id});});
  }
 };
 if(action==='exportCsv'){
  const snapshot=await read();const [members,seasons,audit]=await Promise.all([ref.collection('members').get({source:'server'}),ref.collection('seasons').get({source:'server'}),query('auditLogs').get({source:'server'})]);
  const [after,memberAfter,latestControls]=await Promise.all([ref.get({source:'server'}),actorRef.get({source:'server'}),db.collection('appConfig').doc('controls').get({source:'server'})]);
  if(!featureEnabled('exports',latestControls.data()?.features,after.data()?.roomRules?.features,isRoomOwner(data(after) as Room,data(memberAfter) as Member)))throw new Error(restrictionMessage('exports'));
  if(!after.exists||after.data()?.currency!==room.currency||!memberAfter.exists||memberAfter.data()?.userId!==uid||!memberAfter.data()?.isActive||after.data()?.isDeleted||canViewAllHistory(data(after) as Room,data(memberAfter) as Member)!==full||(after.data()?.financialRevision||0)!==snapshot.revision)throw new Error('Your room changed during export. Please retry.');
  return {csv:buildHistoryCsv({...snapshot,members:rows(members),seasons:rows(seasons),audit:rows(audit),currency:room.currency,scope:full?'Complete room history':'My authorized history',exportedAt:Date.now()})};
 }
 if(action==='setHomeMode'){
  if(typeof payload.homeMode!=='boolean')throw new Error('Choose Home Mode on or off.');const target=ref.collection('members').doc(identifier(payload.memberId));
  return write(async(tx,r,m)=>{const targetSnap=await tx.get(target);if(!targetSnap.exists||!targetSnap.data().isActive)throw new Error('This member is no longer active.');
   if(!isRoomOwner(r,m)&&(target.id!==actorId||m.canManageHomeMode===false))denied();tx.update(target,{homeMode:payload.homeMode});return {homeMode:payload.homeMode};});
 }
 if(action==='deleteRoom')return write(async(tx,r,m)=>{if(!isRoomOwner(r,m))denied();tx.update(ref,{isDeleted:true});return {deleted:true};});
 if(action==='deleteSeason'){
  if(!isRoomAdmin(room,actor))denied();const id=identifier(payload.id),snapshot=await read();
  if(id===room.activeSeasonId||snapshot.expenses.some(e=>e.seasonId===id)||snapshot.payments.some(p=>p.seasonId===id))throw new Error('Only an empty inactive session can be removed.');
  return write(async(tx)=>{tx.delete(ref.collection('seasons').doc(id));return {deleted:true};},snapshot.revision);
 }
 if(action==='advanceTask'&&payload.automatic)return {advanced:false};
 if(action==='advanceTask')return write(async(tx,r,m)=>{
  const taskRef=ref.collection('tasks').doc(identifier(payload.id));const snap=await tx.get(taskRef),task=snap.data();if(!task)throw new Error('Task no longer exists.');
  if(!isRoomAdmin(r,m)&&task.currentTurnMemberId!==actorId)denied();
  if((task.lastUpdated??task.rotationStartDate)!==payload.expectedUpdatedAt)throw new Error('This task already changed. Refresh it.');
  if(payload.automatic) return {advanced:false}; // Local reminders prompt the assigned person; no privileged background scheduler.
  const next=(task.rotationMemberIds.indexOf(task.currentTurnMemberId)+1)%task.rotationMemberIds.length;
  tx.update(taskRef,{currentTurnMemberId:task.rotationMemberIds[next],rotationStartDate:Date.now(),lastUpdated:Date.now(),previousTurnIndex:task.rotationMemberIds.indexOf(task.currentTurnMemberId),status:'pending'});return {advanced:true};
 });
 if(action==='createExpense'||action==='createLoan'){
  const requestId=identifier(payload.requestId);if(requestId.length<16)throw new Error('Reopen this form to save safely.');
  const groupId=`${actorId}__${requestId}`;identifier(groupId);
  const members=rows(await ref.collection('members').get({source:'server'})) as Member[];
  let input=payload.expense;
  if(action==='createLoan'){
   input=loanExpense(room,actor,members.find(m=>m.id===payload.toMemberId),payload.amount,payload.note,Date.now());
   input.items[0].payerAllocations=input.payerAllocations;
  }
  const encoded=encodeSparkExpense(input,room,members,uid,groupId);
  await ensureRoster(encoded);
  const receiptRef=ref.collection('sparkGroups').doc(groupId),fingerprint=stableSerialize(action==='createLoan'?payload:input);
  if(fingerprint.length>250000)throw new Error('This expense has too many details. Split it into smaller expenses; your draft is kept.');
  return write(async(tx,r)=>{
   const receipt=await tx.get(receiptRef);if(receipt.exists){if(receipt.data().fingerprint!==fingerprint)throw new Error('This draft was already saved with different details. Reopen it.');return {id:groupId};}
   if(r.activeSeasonId!==room.activeSeasonId)throw new Error('The active session changed. Reopen this expense.');
   tx.set(receiptRef,{createdBy:uid,createdAt:stamp(),fingerprint});
   encoded.forEach(e=>tx.set(ref.collection('expenses').doc(e.id),{...e,serverCreatedAt:stamp()}));
   return {id:groupId};
  });
 }
 if(action==='updateExpense'||action==='deleteExpense'||action==='deleteLoan'||action==='anonymizeGuests'){
  const snapshot=await read();const previous=snapshot.expenses.find(e=>e.id===payload.id) as any;
  if(action==='anonymizeGuests'){
   if(!isRoomAdmin(room,actor))denied();
   if(typeof payload.name!=='string'||!payload.name.trim()||payload.name.length>80)throw new Error('Enter a valid guest name.');
   const normalize=(n:string)=>n.trim().replace(/\s+/g,' ').toLowerCase(),name=normalize(payload.name);
   const matches=snapshot.expenses.filter(e=>e.seasonId===room.activeSeasonId&&e.guests?.some(g=>normalize(g.name)===name));
   if(matches.some((e:any)=>!e.sparkRowIds))throw new Error('This name appears in protected older history. Those guest details need an administrator migration; no financial data was changed.');
   const ids=new Set(matches.flatMap((e:any)=>e.sparkRowIds as string[]));
   const changes=snapshot.raw.filter((row:any)=>ids.has(row.id)).map((row:any)=>{const source=JSON.parse(row.sourceJson);source.guests=(source.guests||[]).map((g:any)=>normalize(g.name)===name?{...g,name:'Deleted guest',historyDeleted:true}:g);return {id:row.id,sourceJson:JSON.stringify(source)};});
   if(changes.length>400)throw new Error('Too many guest records for one update.');
   return write(async(tx)=>{changes.forEach((row:any)=>tx.update(ref.collection('expenses').doc(row.id),{sourceJson:row.sourceJson}));return {count:matches.length};},snapshot.revision);
  }
  if(previous?.kind==='loan'&&action==='updateExpense')throw new Error('Loan records cannot be edited as expenses. Record a repayment in Payments.');
  if(!previous)throw new ApiError('not-found','Expense no longer exists.',404);
  if((action==='deleteLoan')!==(previous.kind==='loan'))throw new Error('Use the action for this record type.');
  if(action==='deleteLoan' ? previous.createdBy!==uid&&!isRoomOwner(room,actor) : !isRoomAdmin(room,actor)&&previous.createdBy!==uid)denied();
  if(action==='updateExpense'||!isRoomOwner(room,actor))assertExpenseWindow(previous,room.roomRules);
  if(!previous.sparkRowIds)throw new Error('This older financial record is preserved read-only. New expenses support the free-plan editor.');
  if(action!=='updateExpense'&&snapshot.payments.some(p=>p.status==='approved'&&p.approvedAt!>=previous.createdAt))throw new Error('Expenses recorded before a confirmed payment are locked. Add a new correction entry instead.');
  if(action==='deleteExpense'&&!isRoomAdmin(room,actor))denied();
  if(action==='deleteExpense'||action==='deleteLoan')return write(async(tx)=>{previous.sparkRowIds.forEach((id:string)=>tx.delete(ref.collection('expenses').doc(id)));return {id:previous.id};},snapshot.revision);
  if(payload.expectedRevision!==stableSerialize(previous))throw new Error('Expense changed. Reopen it before editing.');
  const members=rows(await ref.collection('members').get({source:'server'})) as Member[];
  const encoded=encodeSparkExpense(payload.expense,room,members,previous.createdBy,previous.id,previous.createdAt);
  if(encoded.length!==previous.sparkRowIds.length)throw new Error('Keep the same number of items when editing. Add new items as a separate expense.');
  assertRepaymentSafeEdit(snapshot.expenses,snapshot.payments,decodeSparkExpenses(encoded)[0]);
  await ensureRoster(encoded);
  return write(async(tx)=>{
   const originals=await Promise.all(previous.sparkRowIds.map((id:string)=>tx.get(ref.collection('expenses').doc(id))));
   encoded.forEach((e,i)=>tx.set(ref.collection('expenses').doc(previous.sparkRowIds[i]),{...e,id:previous.sparkRowIds[i],createdAt:originals[i].data().createdAt,serverCreatedAt:originals[i].data().serverCreatedAt}));return {id:previous.id};
  },snapshot.revision);
 }
 if(action==='createPayment'||action==='settlePairRemainder'){
  let from=actorId,to=identifier(payload.toMemberId),amount=payload.amount,id:string,note=payload.note||'',method=payload.method;
  const adjustment=action==='settlePairRemainder';let revision:number|undefined;
  if(adjustment){
   if(!isRoomAdmin(room,actor)||!full)denied();const snapshot=await read();revision=snapshot.revision;
   const plan=planSmallBalanceSettlements(snapshot.expenses,snapshot.payments,[payload.fromMemberId,to],Math.min(payload.limit,1))[0];if(!plan)return null;
   from=plan.fromMemberId;to=plan.toMemberId;amount=plan.amount;method='Admin settlement';note='Non-cash remainder adjustment';id=`${actorId}__${ref.collection('payments').doc().id}`;
  }else{id=identifier(payload.requestId);if(!id.startsWith(`${actorId}__`))throw new Error('Reopen the payment form.');}
  if(from===to||typeof amount!=='number'||amount<=0||amount>10000000||Math.abs(amount*100-Math.round(amount*100))>0.000001||typeof method!=='string'||!method.trim()||method.length>50||typeof note!=='string'||note.length>500)throw new Error('Check the payment amount, recipient and method.');
  const paymentRef=ref.collection('payments').doc(id);
  if(!adjustment){
   for(let attempt=0;attempt<3;attempt++){
    const before=await ref.get({source:'server'});
    const existing=rows(await ref.collection('payments').where('involvedMemberIds','array-contains',actorId).get({source:'server'})) as Payment[];
    const after=await ref.get({source:'server'});
    if((before.data()?.financialRevision||0)!==(after.data()?.financialRevision||0))continue;
    if(existing.some(p=>p.id===id)){revision=after.data()?.financialRevision||0;break;}
    const duplicate=existing.find(p=>p.id!==id&&p.status==='pending'&&p.fromMemberId===from&&p.toMemberId===to&&p.amount===amount&&p.method===method.trim()&&(p.note||'')===note.trim());
    if(duplicate)throw new Error('An identical payment is already awaiting approval. Review it in Payments.');
    revision=after.data()?.financialRevision||0;
    break;
   }
   if(revision===undefined)throw new Error('Your room changed. Please retry this payment.');
  }
  return write(async(tx,r)=>{
   const [old,recipient]=await Promise.all([tx.get(paymentRef),tx.get(ref.collection('members').doc(to))]);
   if(old.exists){const p=data(old);if(p.amount!==amount||p.toMemberId!==to)throw new Error('This payment request already exists with different details.');return p;}
   if(!recipient.exists||!recipient.data().isActive)throw new Error('Recipient is no longer active.');
   const p:any={id,roomId,seasonId:r.activeSeasonId,fromMemberId:from,toMemberId:to,amount,method:method.trim(),note:note.trim(),status:adjustment?'approved':'pending',createdAt:Date.now(),allocations:[],offsetAllocations:[],creditAmount:0,involvedMemberIds:[...new Set([from,to,actorId])],sparkCashVersion:1,
    ...(adjustment?{isAdminAdjustment:true,approvedByMemberId:actorId,reviewedAtServer:stamp()}:{} )};
   tx.set(paymentRef,p);if(adjustment)tx.update(ref,{sparkLastApprovalAt:stamp(),sparkLastPaymentId:id});return p;
  },revision);
 }
 if(action==='transitionPayment')return write(async(tx)=>{
  const paymentRef=ref.collection('payments').doc(identifier(payload.id));const snap=await tx.get(paymentRef);if(!snap.exists)throw new Error('Payment no longer exists.');const p=data(snap);
  const status=payload.status;if(!['approved','rejected','cancelled'].includes(status))throw new Error('Invalid payment action.');
  if(actorId!==(status==='cancelled'?p.fromMemberId:p.toMemberId))denied();
  if(p.status===status)return p;if(p.status!=='pending')throw new Error('This payment was already reviewed.');
  tx.update(paymentRef,{status,reviewedAtServer:stamp(),...(p.sparkCashVersion!==1?{sparkCashVersion:1,allocations:[],offsetAllocations:[],creditAmount:0}:{})});if(status==='approved')tx.update(ref,{sparkLastApprovalAt:stamp(),sparkLastPaymentId:p.id});return {...p,status};
 });
 throw new Error('Unsupported room action.');
}
