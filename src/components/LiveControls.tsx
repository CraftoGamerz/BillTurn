import React, { useEffect, useRef } from 'react';
import { View, Text } from 'react-native';
import { useFeatureStore } from '../store/useFeatureStore';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { firestoreModule } from '../services/firebase';
import { FEATURE_LABELS, Feature, featureEnabled } from '../services/featurePolicy';
import { useToastStore } from './Toast';
import { formatError } from '../utils/errorHelpers';
import { useAppTheme } from '../theme/useAppTheme';
import {isRoomOwner} from '../services/expensePrivacy';
export function LiveControls() {
 const uid = useBillTurnStore(s=>s.user?.uid);
 const room = useBillTurnStore(s=>s.currentRoom);
 const member=useBillTurnStore(s=>s.currentMember);
 const global = useFeatureStore(s=>s.features);
 const previous = useRef<string|null>(null);
 const { palette } = useAppTheme();
 useEffect(()=>{
  useFeatureStore.setState({features:{},ready:false});
  if(!uid || !firestoreModule) return;
  return firestoreModule().collection('appConfig').doc('controls').onSnapshot((doc:any)=>useFeatureStore.setState({features:doc.data()?.features||{},ready:true}), (error:any)=>{useFeatureStore.setState({ready:false});useToastStore.getState().show(formatError(error),'error');});
 },[uid]);
 const paused = room ? (Object.keys(FEATURE_LABELS) as Feature[]).filter(key=>!featureEnabled(key,global,room.roomRules?.features,isRoomOwner(room,member))) : [];
 const message = paused.length ? `Admin has paused: ${paused.map(k=>FEATURE_LABELS[k].toLowerCase()).join(', ')}.` : '';
 useEffect(()=>{
  const key = room?.id || '';
  if(previous.current !== null && previous.current.startsWith(key+'|') && previous.current !== key+'|'+message) useToastStore.getState().show(message || 'Admin has restored the paused features.','info');
  previous.current = key+'|'+message;
 },[room?.id,message]);
 if(!message) return null;
 return <View style={{backgroundColor:palette.raised,paddingHorizontal:16,paddingVertical:8}}><Text accessibilityLiveRegion="polite" style={{color:palette.accent,fontSize:12,lineHeight:17}}>{message}</Text></View>;
}
