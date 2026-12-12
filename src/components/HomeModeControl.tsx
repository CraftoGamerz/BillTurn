import React, { useRef, useState } from 'react';
import { View, Text, Switch, ActivityIndicator } from 'react-native';
import { House } from 'lucide-react-native';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { useAppTheme } from '../theme/useAppTheme';
import { useToastStore } from './Toast';
import { formatError } from '../utils/errorHelpers';
import {AnimatedPressable} from './AnimatedPressable';

export function HomeModeControl({compact=false}:{compact?:boolean}) {
  const member=useBillTurnStore(s=>s.currentMember),room=useBillTurnStore(s=>s.currentRoom);
  const [busy,setBusy]=useState(false);const saving=useRef(false);const {palette}=useAppTheme();
  const allowed=!!member && (!!room?.ownerIds.includes(member.userId)||member.canManageHomeMode!==false);
  const toggle=async (value:boolean)=>{
    if(!member||!allowed||saving.current)return;saving.current=true;setBusy(true);
    try {await useBillTurnStore.getState().updateMemberHomeMode(member.id,value);useToastStore.getState().show(value?'Home Mode on · excluded from default meals.':'Home Mode off · included in default meals.','success');}
    catch(error){useToastStore.getState().show(formatError(error),'error');}finally{saving.current=false;setBusy(false);}
  };
  if(compact)return <AnimatedPressable accessibilityRole="switch" accessibilityState={{checked:member?.homeMode===true,disabled:!allowed||busy,busy}} accessibilityLabel={`Home Mode ${member?.homeMode?'on':'off'}${!allowed?' · managed by room creator':''}`} accessibilityHint="Toggle whether you are at home and excluded from default meals" disabled={!allowed||busy} onPress={()=>void toggle(!member?.homeMode)} style={{width:44,height:44,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:member?.homeMode?palette.primary:'transparent',opacity:allowed?1:0.5}}>
    {busy?<ActivityIndicator size="small" color={palette.accent}/>:<House size={20} color={member?.homeMode?'#FFFFFF':'#DBE3F7'}/>}
    {member?.homeMode&&!busy&&<View style={{position:'absolute',right:6,bottom:6,width:6,height:6,borderRadius:3,backgroundColor:'#74D6A3'}}/>}
  </AnimatedPressable>;
  return <View style={{flexDirection:'row',alignItems:'center',gap:10,padding:12,marginBottom:12,borderRadius:16,backgroundColor:palette.card,borderWidth:1,borderColor:palette.subtleBorder}}>
    <House size={21} color={palette.accent}/><View style={{flex:1,minWidth:0}}><Text style={{color:'#F5F7FF',fontWeight:'700'}}>Home Mode</Text><Text style={{color:'#B0BDD7',fontSize:12,marginTop:4}}>{busy?'Saving…':!allowed?'Managed by the room creator':member?.homeMode?'At home · excluded from default meals':'Using the mess · included in meals'}</Text></View>
    <Switch accessibilityLabel="Home Mode" accessibilityState={{disabled:!allowed||busy,busy}} disabled={!allowed||busy} value={member?.homeMode===true} trackColor={{false:palette.border,true:palette.primary}} thumbColor="#FFFFFF" onValueChange={value=>void toggle(value)}/>
  </View>;
}
