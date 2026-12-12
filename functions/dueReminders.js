const { financialSummary } = require('./lib/src/services/financialSummary');
const { reminderDue, reminderCopy, REMINDER_INTERVAL } = require('./lib/src/services/reminderPolicy');
const { featureEnabled } = require('./lib/src/services/featurePolicy');
const rows = snap => snap.docs.map(d => ({ ...d.data(), id: d.id }));
/** Daily scan; per-member leases make duplicate/overlapping scheduler deliveries quiet. */
async function sendDueReminders(db, messaging, now = Date.now()) {
 let cursor; let sent = 0; let failed = 0;
 const global = (await db.doc('appConfig/controls').get()).data()?.features;
 if (!featureEnabled('reminders',global)) return {sent, failed};
 for (;;) {
  let query = db.collection('rooms').orderBy('__name__').limit(50);
  if (cursor) query = query.startAfter(cursor);
  const page = await query.get(); if (page.empty) break;
  for (const roomDoc of page.docs) {
   const room = roomDoc.data(); if(room.isDeleted || !featureEnabled('reminders',global,room.roomRules?.features)) continue;
   const ref = roomDoc.ref;
   const [memberDocs,expenseDocs,paymentDocs,stateDocs,tokenDocs] = await Promise.all(['members','expenses','payments','reminderState','pushTokens'].map(c=>ref.collection(c).limit(10001).get()));
   // Never send an incorrect reminder from truncated financial history.
   if([memberDocs,expenseDocs,paymentDocs,stateDocs,tokenDocs].some(s=>s.size>10000)) continue;
   const tokens=new Map(tokenDocs.docs.map(d=>[d.id,d.data().token]));
   const members=rows(memberDocs).map(m=>({...m,pushToken:tokens.has(m.id)?tokens.get(m.id):m.pushToken})),expenses=rows(expenseDocs),payments=rows(paymentDocs);
   const states=new Map(stateDocs.docs.map(d=>[d.id,d.data()]));
   for(const member of members) {
    if(!member.isActive || member.dueRemindersEnabled===false || !member.pushToken) continue;
    const summary=financialSummary(expenses,payments,member.id,members);
    const dates=summary.relationships.filter(r=>r.owed>0).flatMap(r=>r.outgoing.filter(d=>d.pendingAmount>0).map(d=>d.date));
    const oldest=Math.max(member.joinedAt||1,Math.min(...dates));
    if(!Number.isFinite(oldest) || !reminderDue(now,states.get(member.id)?.lastAttemptAt,oldest,summary.owedToOthers)) continue;
    const stateRef=ref.collection('reminderState').doc(member.id),memberRef=ref.collection('members').doc(member.id);
    const claimed=await db.runTransaction(async tx=>{
     const [freshRoom,freshMember,control,state,privateToken]=await Promise.all([tx.get(ref),tx.get(memberRef),tx.get(db.doc('appConfig/controls')),tx.get(stateRef),tx.get(ref.collection('pushTokens').doc(member.id))]);
     const r=freshRoom.data(),m=freshMember.data();
     if(!r || r.isDeleted || !m?.isActive || m.dueRemindersEnabled===false || (privateToken.exists?privateToken.data().token:m.pushToken)!==member.pushToken || (r.financialRevision||0)!==(room.financialRevision||0) || !featureEnabled('reminders',control.data()?.features,r.roomRules?.features) || !reminderDue(now,state.data()?.lastAttemptAt,oldest,summary.owedToOthers)) return false;
     tx.set(stateRef,{lastAttemptAt:now},{merge:true}); return true;
    });
    if(!claimed) continue;
    // A reserved attempt is not retried until the next interval: avoids spam on ambiguous delivery failures.
    try {
     await messaging.send({token:member.pushToken,notification:{title:'A friendly dues nudge',body:reminderCopy(Math.floor(now/REMINDER_INTERVAL))},data:{roomId:ref.id,action:'Unpaid Reminder'},android:{priority:'normal',notification:{channelId:'unpaid-reminders-quiet',tag:'billturn-dues-'+ref.id}}});
     await stateRef.set({lastSentAt:now},{merge:true}); sent++;
    } catch(error) {
     failed++;
     if(['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(error.code)) await db.runTransaction(async tx=>{const tokenRef=ref.collection('pushTokens').doc(member.id);const [current,privateToken]=await Promise.all([tx.get(memberRef),tx.get(tokenRef)]);if(privateToken.exists){if(privateToken.data().token===member.pushToken)tx.update(tokenRef,{token:null});}else if(current.data()?.pushToken===member.pushToken)tx.update(memberRef,{pushToken:null});});
    }
   }
  }
  cursor=page.docs[page.docs.length-1]; if(page.size<50) break;
 }
 return {sent, failed};
}
module.exports={sendDueReminders};
