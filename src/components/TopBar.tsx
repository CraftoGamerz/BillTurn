import React, { useState } from 'react';
import Svg,{Defs,RadialGradient,Stop,Rect} from 'react-native-svg';
import { useSeasonTheme, useAppTheme } from '../theme/useAppTheme';
import { attentionCount as countAttention } from '../services/attentionPolicy';
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sun, Snowflake, Bell, MoreHorizontal } from 'lucide-react-native';
import { AnimatedPressable } from './AnimatedPressable';
import {HomeModeControl} from './HomeModeControl';
import { MoreMenuSheet } from './MoreMenuSheet';
import { ActionCenterSheet } from './ActionCenterSheet';
import { useBillTurnStore } from '../store/useBillTurnStore';

function RefreshIndicator(){
  const syncing=useBillTurnStore(s=>s.financialReady && s.financialRefreshing);
  const [show,setShow]=useState(false);
  const {palette}=useAppTheme();
  React.useEffect(()=>{
    if(!syncing){setShow(false);return;}
    const timer=setTimeout(()=>setShow(true),280);
    return ()=>clearTimeout(timer);
  },[syncing]);
  return show&&syncing?<ActivityIndicator accessibilityLabel="Refreshing balances" size="small" color={palette.secondary}/>:null;
}

/** Static top brand bar shown on every screen: "BillTurn" banner + ⋯ advanced-options menu. */
export const TopBar: React.FC = () => {
  const {styles,palette} = useAppTheme(baseStyles);
  const insets = useSafeAreaInsets();
  const season=useSeasonTheme();
  const [menuVisible, setMenuVisible] = useState(false);
  const [actionCenterVisible, setActionCenterVisible] = useState(false);
  const member = useBillTurnStore((state) => state.currentMember);
  const payments = useBillTurnStore((state) => state.payments);
  const tasks = useBillTurnStore((state) => state.tasks);
  const ready = useBillTurnStore(s=>s.financialReady);
  const attentionCount = countAttention(payments,tasks,member?.id||'',ready);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.inner}>
        {season==='Summer' && <View pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,width:'100%',overflow:'hidden'}}>
          <Svg height="100%" width="100%">
            <Defs><RadialGradient id="sunlight" cx="36%" cy="48%" rx="60%" ry="190%">
              <Stop offset="0" stopColor="#FFBD42" stopOpacity={0.32}/><Stop offset="0.48" stopColor="#FF702E" stopOpacity={0.14}/><Stop offset="1" stopColor="#FC5420" stopOpacity={0}/>
            </RadialGradient></Defs>
            <Rect width="100%" height="100%" fill="url(#sunlight)"/>
          </Svg>
        </View>}
        <View style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:10}}>
          <Text style={styles.brand} numberOfLines={1} adjustsFontSizeToFit>BillTurn</Text>
          <RefreshIndicator/>
          {season==='Summer' && <Sun size={22} color={palette.accent} fill="#FFB638"/>}
          {season==='Winter' && <Snowflake size={20} color={palette.accent}/>}
        </View>
        <View style={styles.actions}>
          <HomeModeControl compact />
          <AnimatedPressable
            style={styles.actionBtn}
            onPress={() => setActionCenterVisible(true)}
            scaleTo={0.96}
            accessibilityRole="button"
            accessibilityLabel={attentionCount ? `Open action center, ${attentionCount} item${attentionCount === 1 ? '' : 's'} need attention` : 'Open action center'}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Bell size={20} color={attentionCount ? palette.accent : '#DBE3F7'} />
            {attentionCount > 0 && <View style={styles.attentionBadge}><Text style={styles.attentionBadgeText}>{attentionCount > 9 ? '9+' : attentionCount}</Text></View>}
          </AnimatedPressable>
          <AnimatedPressable
            style={styles.actionBtn}
            onPress={() => setMenuVisible(true)}
            scaleTo={0.96}
            accessibilityRole="button"
            accessibilityLabel="Open more options"
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <MoreHorizontal size={22} color="#DBE3F7" />
          </AnimatedPressable>
        </View>
      </View>
      <ActionCenterSheet visible={actionCenterVisible} onClose={() => setActionCenterVisible(false)} />
      <MoreMenuSheet visible={menuVisible} onClose={() => setMenuVisible(false)} />
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    backgroundColor: '#080D1C',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  inner: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  brand: {
    color: '#F5F7FF',
    fontSize: 21, flexShrink: 1,
    lineHeight: 23,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  actionBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  attentionBadge: { position: 'absolute', top: 1, right: 0, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 3, backgroundColor: '#BE2546', borderWidth: 1, borderColor: '#080D1C', alignItems: 'center', justifyContent: 'center' },
  attentionBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700' },
});
