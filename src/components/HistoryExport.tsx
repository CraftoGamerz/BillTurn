import React from 'react';
import {Text} from 'react-native';
import {Download} from 'lucide-react-native';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {useFeatureStore} from '../store/useFeatureStore';
import {canViewAllHistory,isRoomOwner} from '../services/expensePrivacy';
import {featureEnabled,restrictionMessage} from '../services/featurePolicy';
import {authModule,firestoreModule} from '../services/firebase';
import {financialApi} from '../services/financialApi';
import {readCreatorCsv} from '../services/creatorControls';
import {saveCsv} from '../services/saveCsv';
import {useToastStore} from './Toast';
import {Button} from './Button';
import {Card} from './Card';

export function HistoryExport(){
  const room=useBillTurnStore(s=>s.currentRoom);
  const member=useBillTurnStore(s=>s.currentMember);
  const global=useFeatureStore(s=>s.features);
  const owner=isRoomOwner(room,member);
  const full=canViewAllHistory(room,member);
  const enabled=featureEnabled('exports',global,room?.roomRules?.features,owner);
  const save=async()=>{
    if(!room||!member?.isActive)return;
    const verify=()=>{
      const state=useBillTurnStore.getState();
      if(authModule?.().currentUser?.uid!==member.userId || state.currentRoom?.id!==room.id ||
        !state.currentMember?.isActive || state.currentMember.id!==member.id ||
        canViewAllHistory(state.currentRoom,state.currentMember)!==full ||
        isRoomOwner(state.currentRoom,state.currentMember)!==owner)
        throw new Error('Room or access changed. Reopen the export.');
      if(!featureEnabled('exports',useFeatureStore.getState().features,state.roomRules.features,owner))
        throw new Error(restrictionMessage('exports'));
    };
    const saved=await saveCsv(async()=>{
      verify();
      const csv=owner ? await readCreatorCsv(firestoreModule().collection('rooms').doc(room.id),member.userId)
        : (await financialApi(room.id,'exportCsv',{})).csv;
      verify();
      return csv;
    });
    if(saved)useToastStore.getState().show('CSV saved','success');
  };
  return <Card>
    <Text style={{color:'#F5F7FF',fontSize:17,fontWeight:'700'}}>{room?.name}</Text>
    <Text style={{color:'#B0BDD7',marginVertical:10}}>{!enabled?restrictionMessage('exports'):
      full?'Complete room history · All sessions':'Your visible history · All sessions'}</Text>
    <Button title="Save CSV" disabled={!enabled||!member?.isActive} onPress={save} icon={<Download size={17} color="#FFFFFF"/>}/>
  </Card>;
}
