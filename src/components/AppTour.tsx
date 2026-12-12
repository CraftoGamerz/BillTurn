import React, { useEffect, useState } from 'react';
import { Modal, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Bell,Users,ReceiptText,WalletCards} from 'lucide-react-native';
import Animated,{FadeInDown,useReducedMotion} from 'react-native-reanimated';
import {requestNotificationPermission} from '../services/notifications';
import {ShareLinks} from './ShareLinks';
import { create } from 'zustand';
import { Button } from './Button';
import { PanelBackdrop, usePanelBackdrop, SmartBottomPanel, PanelScrollView } from './SmartBottomPanel';
import { useAppTheme } from '../theme/useAppTheme';
import { useBillTurnStore } from '../store/useBillTurnStore';
export const useTourStore = create<{ visible: boolean; open: () => void }>(set => ({ visible: false, open: () => set({ visible: true }) }));
const dismissed = new Set<string>();
const steps = [
 ['Welcome to BillTurn', 'Invite your roommates now or use My rooms later. Star a room to open it by default.'],
 ['Split a meal', 'For a ₹400 meal shared by four, each share is ₹100. If you pay ₹250, you get ₹150 back.'],
 ['Review a payment', 'Open Payments to confirm money you received. Your balance updates on approval.'],
 ['Stay informed', 'Allow payment, task and update alerts. You can change these in Settings.'],
];
export function AppTour() {
 const { palette } = useAppTheme();
  const panelProgress = usePanelBackdrop();
 const ready = useBillTurnStore(s => !!s.currentMember && !s.isLoading && s.financialReady);
 const visible = useTourStore(s => s.visible);
 const [step, setStep] = useState(0);
 const uid=useBillTurnStore(s=>s.user?.uid);
 const key='billturn:tour:v2:'+uid;
 const reduced=useReducedMotion();
 const Icon=[Users,ReceiptText,WalletCards,Bell][step];
 const [permission,setPermission]=useState('');
 useEffect(()=>{
   let live=true;
   useTourStore.setState({visible:false});
   if(ready&&uid&&!dismissed.has(key))void AsyncStorage.getItem(key).then(seen=>{
     if(live&&!seen&&!dismissed.has(key))useTourStore.getState().open();
   }).catch(()=>undefined);
   return ()=>{live=false;};
 },[ready,key,uid]);
 useEffect(()=>{if(visible){setStep(0);setPermission('');}},[visible]);
 const finish=()=>{dismissed.add(key);useTourStore.setState({visible:false});void AsyncStorage.setItem(key,'done').catch(()=>undefined);};
 return <Modal visible={ready && visible} transparent animationType="none" onRequestClose={finish}>
  <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'transparent' }}>
   <PanelBackdrop progress={panelProgress} />
        <SmartBottomPanel progress={panelProgress} visible={ready && visible} onClose={finish} style={{ maxHeight: '80%', backgroundColor: palette.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 40 }}>
    <PanelScrollView>
      <View style={{flexDirection:'row',gap:6,marginBottom:20}}>
        {steps.map(([title],i)=><View key={title} style={{flex:1,height:4,borderRadius:3,backgroundColor:i<=step?palette.accent:palette.border}}/>)}
      </View>
      <Animated.View key={step} entering={reduced?undefined:FadeInDown.duration(160)}>
        <View style={{flexDirection:'row',alignItems:'center',gap:10,marginBottom:14}}>
          <Icon size={24} color={palette.accent}/>
          <Text accessibilityRole="header" style={{flex:1,fontSize:21,fontWeight:'700',color:'#F5F7FF'}}>{steps[step][0]}</Text>
        </View>
        <Text style={{color:'#B0BDD7',fontSize:16,lineHeight:24,marginBottom:14}}>{steps[step][1]}</Text>
        {step===0&&<ShareLinks/>}
        {step===3&&<Button variant="outline" style={{marginBottom:12}} title={permission||'Enable notifications'} disabled={!!permission}
          onPress={async()=>{
            const granted=await requestNotificationPermission();
            setPermission(granted?'Notifications enabled':'Off in Android settings');
            if(granted)void useBillTurnStore.getState().refreshPushToken().catch(()=>undefined);
          }}/>}
      </Animated.View>
      <View style={{flexDirection:'row',gap:10}}>
        {step>0&&<Button title="Previous" variant="outline" style={{flex:1}} onPress={()=>setStep(step-1)}/>}
        <Button title={step===steps.length-1?'Done':'Next'} style={{flex:1}} onPress={()=>step===steps.length-1?finish():setStep(step+1)}/>
      </View>
      {step<steps.length-1&&<Button title="Skip tour" variant="outline" onPress={finish} style={{marginTop:10}}/>}
    </PanelScrollView>
   </SmartBottomPanel>
  </View>
 </Modal>;
}
