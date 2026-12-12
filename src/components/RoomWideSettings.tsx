import {Check} from 'lucide-react-native';
import React, { useState } from 'react';
import { Text, View, Switch } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { useFeatureStore } from '../store/useFeatureStore';
import { FEATURE_LABELS, Feature, featureEnabled } from '../services/featurePolicy';
import { useAppTheme } from '../theme/useAppTheme';
import { Card } from './Card';
import { Button } from './Button';
import { useToastStore } from './Toast';
import { formatError } from '../utils/errorHelpers';
import { seasonNames } from '../theme/palettes';
export function RoomWideSettings() {
 const {currentMember:member,currentRoom:room,roomRules:rules,seasons,updateRoomRules} = useBillTurnStore();
 const global = useFeatureStore(s=>s.features);
 const [busy,setBusy] = useState(false);
 const {palette} = useAppTheme(); const navigation = useNavigation<any>();
 const owner = !!member && !!room?.ownerIds.includes(member.userId);
 const toggle = async (key:Feature,value:boolean)=>{
  setBusy(true); try { await updateRoomRules({features:{[key]:value}}); useToastStore.getState().show('Room setting updated for everyone.','success'); }
  catch(error){useToastStore.getState().show(formatError(error),'error');} finally{setBusy(false);}
 };
 const controls = [['Room and member controls','controls'],['Catalogue & prices','food'],['Sessions & room default','seasons']];
 return <Card>
  <Text accessibilityRole="header" style={{color:'#F5F7FF',fontSize:18,fontWeight: '600'}}>Room-wide settings</Text>
  <Text style={{color:'#B0BDD7',fontSize:12,lineHeight:18,marginVertical:8}}>You control this room as its creator. Action switches restrict members; you keep room management and export access. Reminders apply to everyone. App-wide service pauses are separate.</Text>
  <Text style={{color:palette.accent,fontWeight:'700',marginTop:10}}>Seasonal theme for everyone</Text>
  <Text style={{color:'#B0BDD7',fontSize:12,marginVertical:8}}>An admin can choose the room theme. Personal snow preferences stay on each device.</Text>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:12}}>{seasonNames.map(name=><Button key={name} title={name} icon={rules.seasonTheme===name?<Check size={16} color='#FFF'/>:undefined} accessibilityLabel={rules.seasonTheme===name?name+', selected':name} variant={rules.seasonTheme===name?'primary':'outline'} disabled={(!owner&&member?.role!=='admin')||busy} onPress={async()=>{if(busy)return;setBusy(true);try{await updateRoomRules({seasonTheme:name});}finally{setBusy(false);}}} />)}</View>
  {(Object.keys(FEATURE_LABELS) as Feature[]).map(key=><View key={key} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:56,borderBottomWidth:1,borderColor:palette.subtleBorder}}>
   <View style={{flex:1,minWidth:0}}><Text style={{color:'#F5F7FF',fontWeight:'600'}}>{FEATURE_LABELS[key]}</Text>{global[key]===false&&<Text style={{color:palette.accent,fontSize:12}}>Paused by app admin</Text>}</View>
   <Switch accessibilityLabel={FEATURE_LABELS[key]+(key==='reminders'?' for everyone':' for members')} disabled={!owner||busy} value={rules.features?.[key]!==false} onValueChange={value=>void toggle(key,value)} trackColor={{false:palette.border,true:palette.primary}} thumbColor="#FFFFFF" />
  </View>)}
  <Text style={{color:'#B0BDD7',fontSize:13,lineHeight:22,marginVertical:12}}>{room?.name} · {room?.currency}{'\n'}Default session: {seasons.find(s=>s.id===room?.activeSeasonId)?.name||'Loading…'}{'\n'}Spending warning: {room?.currency}{rules.spendingLimit} · High-value marker: {room?.currency}{rules.approvalThreshold}{'\n'}Edit/remove window: {rules.expenseEditWindowHours??24} hours{'\n'}Overdue after: {rules.overdueDays??21} days · Recovery: {rules.overdueRecoveryPercent??20}%{'\n'}Locked categories: {rules.lockedCategories.join(', ')||'None'}</Text>
  {(owner||member?.role==='admin')&&controls.map(([title,section])=><Button key={section} title={title} variant="outline" style={{marginTop:8}} onPress={()=>navigation.navigate('Admin',{section})} />)}
 </Card>;
}
