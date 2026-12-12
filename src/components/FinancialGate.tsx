import React, { useRef } from 'react';
import { View, Text } from 'react-native';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { useAppTheme } from '../theme/useAppTheme';
import { RootSkeleton } from './RootSkeleton';
import { Button } from './Button';

/** Initial/access loading is gated; ordinary refresh preserves the last coherent authorized snapshot. */
export function FinancialGate({ children }: {children: React.ReactNode}) {
  const ready = useBillTurnStore(s=>s.financialReady);
  const error = useBillTurnStore(s=>s.financialError);
  const {palette} = useAppTheme();
  const loaded = useRef(ready);
  if (ready) loaded.current=true;
  return <View style={{flex:1}}>
    {ready&&error&&<View style={{paddingHorizontal:16,paddingVertical:8,backgroundColor:palette.raised}}><Text style={{color:palette.accent,fontSize:12}}>Could not refresh. Showing the last verified data.</Text></View>}
    {loaded.current && <View pointerEvents={ready?'auto':'none'} importantForAccessibility={ready?'auto':'no-hide-descendants'} style={{flex:1,opacity:ready?1:0}}>{children}</View>}
    {!ready && <View style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:palette.background}}>
      {error ? <View style={{padding:24,gap:16}}><Text style={{color:'#F5F7FF',fontSize:18,fontWeight:'700'}}>Balances need a fresh check</Text><Text style={{color:'#B0BDD7'}}>{error}</Text><Button title="Retry balances" onPress={()=>useBillTurnStore.getState().refreshFinancialData()} /></View> : <RootSkeleton />}
    </View>}
  </View>;
}

export function withFinancialGate(Component: React.ComponentType<any>) {
  return function VerifiedScreen(props:any) {return <FinancialGate><Component {...props}/></FinancialGate>;};
}
