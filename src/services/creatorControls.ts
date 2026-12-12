import {decodeSparkExpenses,decodeSparkPayments} from './sparkCodec';
import {buildHistoryCsv} from './csvExport';
import {canViewAllHistory,isRoomOwner} from './expensePrivacy';
import {Member,Room} from '../types';

/** Client checks improve feedback; owner-only Firestore rules independently authorize the write. */
export async function setCreatorHomeMode(db:any,roomRef:any,uid:string,targetId:string,homeMode:boolean) {
 if(typeof homeMode!=='boolean'||typeof targetId!=='string'||!targetId||targetId.includes('/'))throw new Error('Choose a valid member and Home Mode value.');
 return db.runTransaction(async(tx:any)=>{
  const actorRef=roomRef.collection('members').doc(`${roomRef.id}_${uid}`),targetRef=roomRef.collection('members').doc(targetId);
  const [roomSnap,actorSnap,targetSnap]=await Promise.all([tx.get(roomRef),tx.get(actorRef),tx.get(targetRef)]);
  const room={...roomSnap.data(),id:roomRef.id} as Room,actor={...actorSnap.data(),id:actorRef.id} as Member,target=targetSnap.data();
  if(!roomSnap.exists||room.isDeleted||!actorSnap.exists||actor.userId!==uid||!isRoomOwner(room,actor))throw new Error('Only this room’s creator can manage Home Mode directly.');
  if(!targetSnap.exists||target.roomId!==roomRef.id||!target.isActive)throw new Error('Choose an active member of this room.');
  tx.update(targetRef,{homeMode});return {homeMode};
 });
}

/** Fresh authorized reads, never displayed/cached amounts. Export is read-only creator recovery. */
export async function readCreatorCsv(roomRef:any,uid:string) {
 const actorRef=roomRef.collection('members').doc(`${roomRef.id}_${uid}`);
 const rows=(s:any)=>s.docs.map((d:any)=>({...d.data(),id:d.id}));
 const checked=(roomSnap:any,memberSnap:any)=>{
  const room={...roomSnap.data(),id:roomRef.id} as Room,member={...memberSnap.data(),id:actorRef.id} as Member;
  if(!roomSnap.exists||room.isDeleted||!memberSnap.exists||member.userId!==uid||!isRoomOwner(room,member))throw new Error('Only this room’s creator can export its complete history directly.');
  return {room,member};
 };
 const signature=(r:Room,m:Member)=>JSON.stringify([r.ownerIds,m.userId,m.isActive,m.role,m.canViewAllExpenses,canViewAllHistory(r,m)]);
 for(let attempt=0;attempt<3;attempt++){
  const [before,actorBefore]=await Promise.all([roomRef.get({source:'server'}),actorRef.get({source:'server'})]);const current=checked(before,actorBefore);
  const snapshots=await Promise.all(['expenses','payments','members','seasons','auditLogs'].map(name=>roomRef.collection(name).limit(10001).get({source:'server'})));
  if(snapshots.some(s=>s.size>10000||s.docs.length>10000))throw new Error('This history is too large for one export. Export it through your administration tools.');
  const [after,actorAfter]=await Promise.all([roomRef.get({source:'server'}),actorRef.get({source:'server'})]);const final=checked(after,actorAfter);
  if([before,actorBefore,...snapshots,after,actorAfter].some(s=>s.metadata?.fromCache||s.metadata?.hasPendingWrites))throw new Error('Connect to verify the latest history before exporting.');
  if((before.data().financialRevision||0)!==(after.data().financialRevision||0)||current.room.activeSeasonId!==final.room.activeSeasonId||current.room.currency!==final.room.currency||signature(current.room,current.member)!==signature(final.room,final.member))continue;
  const [rawExpenses,rawPayments,members,seasons,audit]=snapshots.map(rows);
  const expenses=decodeSparkExpenses(rawExpenses),payments=decodeSparkPayments(rawPayments,expenses);
  return buildHistoryCsv({expenses,payments,members,seasons,audit,currency:final.room.currency,scope:'Creator · complete room history',exportedAt:Date.now()});
 }
 throw new Error('Your room changed during export. Please try again.');
}
