import React, { useEffect, useState } from 'react';
import { Modal, Text, View, ScrollView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { Button } from './Button';
import { PanelBackdrop, usePanelBackdrop, SmartBottomPanel, PanelScrollView } from './SmartBottomPanel';
import { useAppTheme } from '../theme/useAppTheme';
import { useBillTurnStore } from '../store/useBillTurnStore';
export const useTourStore = create<{ visible: boolean; open: () => void }>(set => ({ visible: false, open: () => set({ visible: true }) }));
let dismissedInProcess = false;
const steps = [
 ['Welcome to BillTurn', 'Your room shares costs, not confusion. This quick tour is optional.'],
 ['Your money, your share', 'Use + to add an expense or payment. The person who pays gets credit; each participant keeps only their own share.'],
 ['Settle with confidence', 'Payments shows what is owed after mutual dues cancel out. A payment counts when the recipient approves it.'],
 ['Make it yours', 'Profile has your financial breakdown, More and Action Center. Settings has themes, exports and room-wide controls. Drag a panel handle down to close it.'],
];
export function AppTour() {
 const { palette } = useAppTheme();
  const panelProgress = usePanelBackdrop();
 const ready = useBillTurnStore(s => !!s.currentMember && !s.isLoading && s.financialReady);
 const visible = useTourStore(s => s.visible);
 const [step, setStep] = useState(0);
 useEffect(() => { let live = true; if (ready) void AsyncStorage.getItem('billturn:tour:v1').then(seen => { if (!seen && live && !dismissedInProcess) useTourStore.getState().open(); }).catch(() => undefined); return () => { live = false; }; }, [ready]);
 useEffect(() => { if (visible) setStep(0); }, [visible]);
 const finish = () => { dismissedInProcess = true; useTourStore.setState({ visible: false }); void AsyncStorage.setItem('billturn:tour:v1','done').catch(() => undefined); };
 return <Modal visible={ready && visible} transparent animationType="none" onRequestClose={finish}>
  <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'transparent' }}>
   <PanelBackdrop progress={panelProgress} />
        <SmartBottomPanel progress={panelProgress} visible={ready && visible} onClose={finish} style={{ maxHeight: '80%', backgroundColor: palette.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 40 }}>
    <PanelScrollView><Text style={{ color: palette.accent, marginBottom: 12 }}>QUICK TOUR · {step+1} / {steps.length}</Text>
    <Text accessibilityRole="header" style={{ color: '#F5F7FF', fontSize: 24, fontWeight: '600', marginBottom: 12 }}>{steps[step][0]}</Text>
    <Text style={{ color: '#B0BDD7', fontSize: 16, lineHeight: 24, marginBottom: 24 }}>{steps[step][1]}</Text>
    <Button title={step === steps.length-1 ? 'Done' : 'Next'} onPress={() => step === steps.length-1 ? finish() : setStep(s => s+1)} />
    <Button title="Skip tour" variant="outline" onPress={finish} style={{ marginTop: 10 }} /></PanelScrollView>
   </SmartBottomPanel>
  </View>
 </Modal>;
}
