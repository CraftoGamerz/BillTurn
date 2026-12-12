import React,{useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Modal,Text,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {useTourStore} from './AppTour';
import {activityHistory} from '../services/activityHistory';
import {isRoomOwner} from '../services/expensePrivacy';
import {useAppTheme} from '../theme/useAppTheme';
import {Button} from './Button';
import {PanelBackdrop,SmartBottomPanel,PanelScrollView,usePanelBackdrop} from './SmartBottomPanel';
import {ActionCenterSheet} from './ActionCenterSheet';
export function AwayUpdatesPrompt(){
 const {expenses,payments,auditLogs,members,currentRoom,currentMember,financialReady,financialRefreshing,syncStatus}=useBillTurnStore();
 const tour=useTourStore(s=>s.visible),{palette}=useAppTheme(),progress=usePanelBackdrop();
 const [visit,setVisit]=useState(Date.now()),[updates,setUpdates]=useState<ReturnType<typeof activityHistory>>([]),[historyOpen,setHistoryOpen]=useState(false);
 const checked=useRef(''),showing=useRef(false),ready=useRef(false);
 const key=currentMember?`billturn:away-visit:${currentMember.id}`:'';
 const history=useMemo(()=>activityHistory(expenses,payments,auditLogs,members),[expenses,payments,auditLogs,members]);
 ready.current=financialReady&&syncStatus==='live';showing.current=updates.length>0;
 useEffect(()=>{setUpdates([]);checked.current='';let last=AppState.currentState;const sub=AppState.addEventListener('change',state=>{if(state==='active'&&last!=='active')setVisit(Date.now());if(state!=='active'&&last==='active'&&key&&ready.current&&!showing.current)void AsyncStorage.setItem(key,String(Date.now())).catch(()=>undefined);last=state;});return()=>sub.remove();},[key]);
 useEffect(()=>{const token=key+':'+visit;if(!key||!isRoomOwner(currentRoom,currentMember)||!financialReady||financialRefreshing||syncStatus!=='live'||tour||checked.current===token)return;let live=true;void AsyncStorage.getItem(key).then(value=>{if(!live)return;checked.current=token;const since=Number(value)||0;const unseen=since?history.filter(h=>h.when>since&&h.when<=visit):[];if(unseen.length)setUpdates(unseen);else void AsyncStorage.setItem(key,String(visit)).catch(()=>undefined);}).catch(()=>undefined);return()=>{live=false;};},[key,visit,history,financialReady,financialRefreshing,syncStatus,tour,currentRoom,currentMember]);
 const dismiss=()=>{setUpdates([]);if(key)void AsyncStorage.setItem(key,String(visit)).catch(()=>undefined);};
 const visible=updates.length>0&&!tour&&financialReady&&isRoomOwner(currentRoom,currentMember);
 return <><Modal visible={visible} transparent animationType="none" onRequestClose={dismiss}><View style={{flex:1,justifyContent:'flex-end'}}><PanelBackdrop progress={progress}/><SmartBottomPanel visible={visible} progress={progress} onClose={dismiss} style={{maxHeight:'80%',padding:20,paddingBottom:34,borderTopLeftRadius:22,borderTopRightRadius:22,backgroundColor:palette.surface}}><PanelScrollView><Text style={{color:'#F5F7FF',fontSize:23,fontWeight: '600',marginBottom:10}}>While you were away</Text><Text style={{color:'#B0BDD7',marginBottom:16}}>{updates.length} room updates since your last visit</Text>{updates.slice(0,20).map(h=><View key={h.id} style={{paddingVertical:12,borderBottomWidth:1,borderColor:palette.border,gap:5}}><Text style={{color:'#F5F7FF',fontWeight:'700'}}>{h.title}</Text><Text style={{color:'#B0BDD7'}}>{h.detail}</Text><Text style={{color:palette.accent,fontSize:12}}>{new Date(h.when).toLocaleString()}</Text></View>)}<Button title="Got it" onPress={dismiss} style={{marginTop:16}}/><Button title="View full history" variant="outline" onPress={()=>{dismiss();setHistoryOpen(true);}} style={{marginTop:10}}/></PanelScrollView></SmartBottomPanel></View></Modal><ActionCenterSheet visible={historyOpen} onClose={()=>setHistoryOpen(false)}/></>;
}
