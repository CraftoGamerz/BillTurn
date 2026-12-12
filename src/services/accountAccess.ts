import AsyncStorage from '@react-native-async-storage/async-storage';
import {authModule, deleteVerifiedAccount, firestoreModule} from './firebase';
import {defaultRoomKey} from './roomPolicy';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {isRoomOwner} from './expensePrivacy';
import {Member} from '../types';

function eraseProfile(batch:any, ref:any, data:Member) {
  if (data.removedAt) return;
  if (ref.id !== data.roomId+'_'+data.userId || ref.parent.parent.id !== data.roomId)
    throw new Error('Room identity changed. Refresh and try again.');
  batch.set(ref,{
    roomId:data.roomId, userId:data.userId, joinedAt:data.joinedAt,
    displayName:'Former member', gmail:'', avatarUrl:null, role:'member',
    isActive:false, homeMode:false, removedAt:firestoreModule.FieldValue.serverTimestamp(),
  });
  batch.delete(ref.parent.parent.collection('pushTokens').doc(ref.id));
}

export async function removeFromRoom(member:Member) {
  const {currentMember,currentRoom}=useBillTurnStore.getState();
  if (!currentRoom || member.roomId!==currentRoom.id || !isRoomOwner(currentRoom,currentMember)
    || currentRoom.ownerIds.includes(member.userId) || authModule().currentUser?.uid!==currentMember?.userId)
    throw new Error('Only the creator can remove a non-owner.');
  const db=firestoreModule();
  const room=db.collection('rooms').doc(member.roomId);
  await db.runTransaction(async (tx:any)=>{
    const ref=room.collection('members').doc(member.id);
    const doc=await tx.get(ref);
    if (!doc.exists || doc.data().userId!==member.userId) throw new Error('Membership changed.');
    if (doc.data().removedAt) return;
    eraseProfile(tx,ref,doc.data());
    const log=room.collection('auditLogs').doc();
    tx.set(log,{id:log.id, roomId:member.roomId, memberId:currentMember!.id,
      involvedMemberIds:[currentMember!.id,member.id], action:'Remove Member',
      details:'Permanently removed '+member.id,timestamp:Date.now()});
  });
}

export async function deleteAccount(uid:string) {
  const db=firestoreModule();
  const server={source:'server'};
  const checkOwnership=async()=>{
    const owned=await db.collection('rooms').where('ownerIds','array-contains',uid).get(server);
    if (owned.docs.some((d:any)=>!d.data().isDeleted))
      throw new Error('You still own an active room. Deleting your account would leave it without a creator.');
  };
  await checkOwnership();
  await deleteVerifiedAccount(uid,async()=>{
    const memberships=await db.collectionGroup('members').where('userId','==',uid)
      .orderBy('isActive').get(server);
    await checkOwnership();
    const keys=['billturn:tour:v2:'+uid,defaultRoomKey(uid),'billturn:last-room:'+uid,'billturn:push-owner','billturn:payment-inbox'];
    for (const doc of memberships.docs) {
      const room=doc.data().roomId;
      keys.push('billturn:expense-draft:'+room+':'+doc.id,'billturn:payment-request:'+room+':'+doc.id,
        'billturn:away-visit:'+doc.id,'billturn:history-seen:'+doc.id);
    }
    const active=memberships.docs.filter((d:any)=>!d.data().removedAt);
    // Bound multi-document rule reads. Retrying skips already anonymised profiles.
    for (let i=0;i<active.length;i+=5) {
      if (authModule().currentUser?.uid!==uid) throw new Error('Account changed.');
      const batch=db.batch();
      for (const doc of active.slice(i,i+5)) eraseProfile(batch,doc.ref,doc.data());
      await batch.commit();
    }
    await AsyncStorage.multiRemove(keys);
  });
  if (useBillTurnStore.getState().user?.uid===uid) useBillTurnStore.getState().setUser(null);
}
