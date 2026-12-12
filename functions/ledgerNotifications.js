const {featureEnabled}=require('./lib/src/services/featurePolicy');
/** Reserve one delivery attempt per immutable source. A timeout cannot cause duplicate pushes. */
async function sendLedgerNotification(db,messaging,roomId,kind,sourceId) {
 const roomRef=db.collection('rooms').doc(roomId),sourceRef=roomRef.collection(kind==='loan'?'expenses':'payments').doc(sourceId),lease=roomRef.collection('notificationDeliveries').doc(`${kind}_${sourceId}`);
 const message=await db.runTransaction(async tx=>{
  const [roomDoc,sourceDoc,old,controls]=await Promise.all([tx.get(roomRef),tx.get(sourceRef),tx.get(lease),tx.get(db.doc('appConfig/controls'))]);
  const room=roomDoc.data(),source=sourceDoc.data();if(!room||room.isDeleted||!source||old.exists)return null;
  if(kind==='loan'?source.kind!=='loan':source.status!=='pending'||source.isAdminAdjustment)return null;
  const from=kind==='loan'?source.payerIds?.[0]:source.fromMemberId,to=kind==='loan'?source.items?.[0]?.consumers?.[0]?.memberId:source.toMemberId;
  if(!from||!to||from===to)return null;
  const [sender,recipient,privateToken]=await Promise.all([tx.get(roomRef.collection('members').doc(from)),tx.get(roomRef.collection('members').doc(to)),tx.get(roomRef.collection('pushTokens').doc(to))]);
  const target=recipient.data(),token=privateToken.exists?privateToken.data().token:target?.pushToken;
  if(!target?.isActive||!token||!sender.data()?.isActive)return null;
  if(kind==='loan'&&(target.dueRemindersEnabled===false||!featureEnabled('reminders',controls.data()?.features,room.roomRules?.features)))return null;
  const actor=sender.data()?.displayName||'A roommate';
  tx.set(lease,{attemptedAt:Date.now()});
  return {token,notification:{title:kind==='loan'?'Money lent to you':'Payment to review',body:kind==='loan'?`${actor} recorded money lent to you. Check your shared history.`:`${actor} reported a payment. Open BillTurn to review it.`},data:{roomId,action:kind==='loan'?'Lend Money':'Create Payment',...(kind==='loan'?{expenseId:sourceId}:{paymentId:sourceId})},android:{priority:kind==='loan'?'normal':'high',notification:{channelId:kind==='loan'?'unpaid-reminders-quiet':'payment-requests',tag:`billturn-${kind}-${sourceId}`}}};
 });
 if(!message)return false;
 await messaging.send(message);return true;
}
module.exports={sendLedgerNotification};
