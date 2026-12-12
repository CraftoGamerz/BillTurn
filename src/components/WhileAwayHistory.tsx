import React,{useEffect,useMemo,useState} from 'react';
import {Text,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {activityHistory} from '../services/activityHistory';
import {useAppTheme} from '../theme/useAppTheme';
import {Button} from './Button';
import {AnimatedPressable} from './AnimatedPressable';
export function WhileAwayHistory({visible,onNavigate}:{visible:boolean;onNavigate:(screen:string)=>void}) {
 const {expenses,payments,auditLogs,members,currentMember,financialReady}=useBillTurnStore();const {palette}=useAppTheme();const [since,setSince]=useState<number|null>(null),[limit,setLimit]=useState(15);
 const history=useMemo(()=>activityHistory(expenses,payments,auditLogs,members),[expenses,payments,auditLogs,members]);
 useEffect(()=>{let live=true;if(!visible||!currentMember||!financialReady)return;const key=`billturn:history-seen:${currentMember.id}`;setSince(null);setLimit(15);const openedAt=Date.now();void AsyncStorage.getItem(key).then(value=>{if(live){setSince(Number(value)||0);return AsyncStorage.setItem(key,String(openedAt));}}).catch(()=>{if(live)setSince(0);});return()=>{live=false;};},[visible,currentMember?.id,financialReady]);
 if(!financialReady)return <Text style={{color:'#B0BDD7'}}>Checking your latest updates…</Text>;
 if(since===null)return null;
 const newCount=since?history.filter(h=>h.when>since).length:0;
 return <View style={{marginTop:16,gap:8}}><Text accessibilityRole="header" style={{color:'#F5F7FF',fontWeight: '600',fontSize:17}}>While you were away</Text><Text style={{color:'#B0BDD7',fontSize:12}}>{since?`${newCount} updates since your last visit`:'Recent room history'} · Only history you can access</Text>
 {history.slice(0,limit).map(h=><AnimatedPressable key={h.id} accessibilityRole="button" onPress={()=>onNavigate(h.target)} style={{paddingVertical:12,borderBottomWidth:1,borderColor:palette.border,gap:4}}><Text style={{color:'#F5F7FF',fontWeight:'700'}}>{since>0&&h.when>since?'● ':''}{h.title}</Text><Text style={{color:'#B0BDD7',lineHeight:18}}>{h.detail}</Text><Text style={{color:palette.accent,fontSize:11}}>{new Date(h.when).toLocaleString()}</Text></AnimatedPressable>)}
 {!history.length&&<Text style={{color:'#B0BDD7'}}>No activity yet. New expenses, loans, payments and Admin changes appear here.</Text>}
 {history.length>limit&&<Button title="Earlier updates" variant="outline" onPress={()=>setLimit(n=>n+20)}/>}
 </View>;
}
