import {Card} from './Card';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Zap, ChevronDown, ReceiptText, Tag } from 'lucide-react-native';
import { AnimatedPressable } from './AnimatedPressable';
import { dailySummary } from '../services/chartMath';

function DailyBar({ratio,fill}:{ratio:number;fill:string}){
  const reduced=useReducedMotion();
  const height=useSharedValue(0);
  useEffect(()=>{
    const target=ratio*108;
    height.value=reduced?target:withTiming(target,{duration:360,easing:Easing.out(Easing.cubic),reduceMotion:ReduceMotion.System});
  },[ratio,reduced,height]);
  const style=useAnimatedStyle(()=>({height:height.value}));
  return <Animated.View style={[{backgroundColor:fill,width:'62%',maxWidth:34,borderRadius:5},style]}/>;
}

export interface DayExpenseData {
  entries?: { id: string; title: string; amount: number }[];
  key: string;
  label: string;
  dateLabel: string;
  amount: number;
  foodTotal: number;
  utilityTotal: number;
  count: number;
  topCategory: string;
  largestExpenseTitle: string;
  largestExpenseAmount: number;
}

interface DayWiseExpenseChartProps {
  roomLabel?: string;
  data: DayExpenseData[];
  currency?: string;
  scope: 'room' | 'personal';
  onScopeChange: (scope: 'room' | 'personal') => void;
  rangeDays?: 7 | 14;
  onRangeChange?: (days: 7 | 14) => void;
}

export const DayWiseExpenseChart: React.FC<DayWiseExpenseChartProps> = ({ data, currency = '₹', scope, onScopeChange, roomLabel = 'Room total', rangeDays = 7, onRangeChange }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const summary=useMemo(()=>dailySummary(data),[data]);
  const peak=data[summary.peakIndex];
  const [showScopeMenu, setShowScopeMenu] = useState(false);
  const [showEntries, setShowEntries] = useState(false);
  const [entryLimit, setEntryLimit] = useState(5);
  const lastSpendIndex = data.reduce((latest, day, index) => (day.amount > 0 ? index : latest), data.length - 1);
  const [selectedKey, setSelectedKey] = useState(data[lastSpendIndex]?.key);
  const selected = useMemo(
    () => data.find((day) => day.key === selectedKey) || data[lastSpendIndex] || data[0],
    [data, lastSpendIndex, selectedKey]
  );
  const choose=(day:DayExpenseData)=>{
    setSelectedKey(day.key);
    setShowScopeMenu(false);
    setShowEntries(true);
    setEntryLimit(5);
  };
  const reset=()=>{setShowEntries(false);setEntryLimit(5);setSelectedKey('');setShowScopeMenu(false);};
  return (
    <Card style={styles.container}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Daily spending</Text>
        </View>
        <View style={styles.headerActions}>
          {!!onRangeChange && <AnimatedPressable style={styles.rangeButton} onPress={() => {reset();onRangeChange(rangeDays === 7 ? 14 : 7);}} scaleTo={0.95} accessibilityRole="button" accessibilityLabel={`Show ${rangeDays === 7 ? '14' : '7'} day expense trend`}>
            <Text style={styles.rangeText}>{rangeDays}D</Text>
          </AnimatedPressable>}
          <AnimatedPressable style={styles.scopeButton} onPress={() => setShowScopeMenu((open) => !open)} scaleTo={0.95} accessibilityRole="button" accessibilityLabel="Choose expense trend scope">
            <Text style={styles.scopeText}>{scope === 'room' ? roomLabel : 'My share'}</Text>
            <ChevronDown size={14} color={themeColor("#8FBEFF")} style={{ transform: [{ rotate: showScopeMenu ? '180deg' : '0deg' }] }} />
          </AnimatedPressable>
          {showScopeMenu && <View style={styles.scopeMenu}>
            {([{ key: 'room', label: roomLabel }, { key: 'personal', label: 'My share' }] as const).map((option) => <AnimatedPressable key={option.key} style={[styles.scopeOption, scope === option.key && styles.scopeOptionActive]} onPress={() => { reset();onScopeChange(option.key); }} scaleTo={0.97}><Text style={[styles.scopeOptionText, scope === option.key && styles.scopeOptionTextActive]}>{option.label}</Text></AnimatedPressable>)}
          </View>}
        </View>
      </View>

      <View style={styles.summary}>
        <View style={styles.metric}>
          <Text style={styles.detailDate}>{rangeDays}-day total</Text>
          <Text style={styles.metricValue} adjustsFontSizeToFit numberOfLines={1}>{currency}{summary.total.toFixed(2)}</Text>
        </View>
        <View style={styles.metric}>
          <Text style={styles.detailDate}>Daily average</Text>
          <Text style={styles.metricValue} adjustsFontSizeToFit numberOfLines={1}>{currency}{summary.average.toFixed(2)}</Text>
        </View>
      </View>
      <View style={styles.plot}>
        {[0,54,108].map(top=><View key={top} pointerEvents="none" style={[styles.guide,{top:top+6}]}/>)}
        {data.map((day,index)=>{
          const active=day.key===selected?.key;
          return <AnimatedPressable key={day.key} style={styles.column} accessibilityRole="button"
            accessibilityState={{selected:active}} accessibilityLabel={`${day.dateLabel}, ${currency}${day.amount.toFixed(2)}, ${day.count} entries`}
            onPress={()=>choose(day)} scaleTo={0.98}>
            <View style={styles.track}>
              <DailyBar ratio={summary.ratios[index]} fill={themeColor(active?'#C4BCFF':'#8FBEFF')}/>
            </View>
            <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.dayLabel,active&&styles.dayLabelSelected]}>
              {data.length>7?day.key.split('-').pop():day.label}
            </Text>
            <View style={[styles.marker,active&&{backgroundColor:themeColor('#C4BCFF')}]}/>
          </AnimatedPressable>;
        })}
      </View>
      {peak&&<AnimatedPressable accessibilityRole="button" style={styles.peak} onPress={()=>choose(peak)}>
        <Text style={styles.scopeText}>Peak · {peak.dateLabel}</Text>
        <Text style={styles.scopeText}>{currency}{peak.amount.toFixed(2)}</Text>
        <ChevronDown size={14} color={themeColor('#8FBEFF')}/>
      </AnimatedPressable>}

      {selected && (
        <View style={styles.detailPanel}>
          <View style={styles.detailTop}>
            <View><Text style={styles.detailDate}>{selected.dateLabel}</Text><Text style={styles.detailTotal}>{currency}{selected.amount.toFixed(2)}</Text></View>
            <Text style={styles.detailCount}>{selected.count} {selected.count === 1 ? 'entry' : 'entries'}</Text>
          </View>
          <View style={styles.statGrid}>
            <View style={styles.statPill}><ReceiptText size={13} color={themeColor("#C4BCFF")} /><Text style={styles.statText}>Other {currency}{selected.foodTotal.toFixed(2)}</Text></View>
            <View style={styles.statPill}><Zap size={13} color={themeColor("#FDE68A")} /><Text style={styles.statText}>Utility {currency}{selected.utilityTotal.toFixed(2)}</Text></View>
            <View style={styles.statPill}><Tag size={13} color={themeColor("#FCA5A5")} /><Text style={styles.statText} numberOfLines={1}>{selected.topCategory || 'No category'}</Text></View>
          </View>
          <Text style={styles.detailNote} numberOfLines={1}>{selected.largestExpenseTitle ? `Largest: ${selected.largestExpenseTitle} (${currency}${selected.largestExpenseAmount.toFixed(2)})` : 'No expenses recorded on this day.'}</Text>
          {showEntries && selected.count>0 && <View style={{ marginTop: 8, gap: 8 }}>
            {(selected.entries || []).slice(0, entryLimit).map(entry => <View key={entry.id} style={{ flexDirection: 'row', gap: 8 }}><Text numberOfLines={2} style={{ flex: 1, color: themeColor("#DBE3F7"), fontSize: 12 }}>{entry.title}</Text><Text style={{ color: themeColor("#C4BCFF"), fontSize: 12 }}>{currency}{entry.amount.toFixed(2)}</Text></View>)}
            {(selected.entries?.length || 0) > entryLimit && <AnimatedPressable onPress={() => setEntryLimit(value => value + 10)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: themeColor("#C4BCFF") }}>More entries</Text></AnimatedPressable>}
            <AnimatedPressable onPress={() => setShowEntries(false)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: themeColor("#B0BDD7") }}>Hide entries</Text></AnimatedPressable>
          </View>}
        </View>
      )}
    </Card>
  );
};

const baseStyles = StyleSheet.create({
  container: { padding: 14, marginBottom: 16 },
  headerRow: { flexWrap: 'wrap', gap: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, zIndex: 3 },
  title: { color: '#F5F7FF', fontSize: 16, fontWeight: '700', marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 7, position: 'relative' },
  rangeButton: { minHeight: 40, minWidth: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7, borderRadius: 8, backgroundColor: 'rgba(196,188,255,0.1)', borderWidth: 1, borderColor: 'rgba(196,188,255,0.25)' },
  rangeText: { color: '#C4BCFF', fontSize: 10, fontWeight: '700' },
  scopeButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#121B32', borderWidth: 1, borderColor: '#394B70' },
  scopeText: { color: '#8FBEFF', fontSize: 12, fontWeight: '600' },
  scopeMenu: { position: 'absolute', top: 46, right: 0, minWidth: 98, padding: 4, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#394B70', borderRadius: 8, zIndex: 10, elevation: 8 },
  scopeOption: { height: 44, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 6 },
  scopeOptionActive: { backgroundColor: 'rgba(143, 190, 255, 0.14)' },
  scopeOptionText: { color: '#B0BDD7', fontSize: 11, fontWeight: '700' },
  scopeOptionTextActive: { color: '#F5F7FF' },
  summary:{flexDirection:'row',flexWrap:'wrap',gap:12,marginVertical:10},
  metric:{flex:1,minWidth:102,gap:4},
  metricValue:{color:'#F5F7FF',fontWeight:'700',fontSize:18,fontVariant:['tabular-nums']},
  plot:{flexDirection:'row',marginTop:6},
  guide:{position:'absolute',left:0,right:0,height:StyleSheet.hairlineWidth,backgroundColor:'#394B70'},
  column:{flex:1,minWidth:0,alignItems:'center',paddingTop:6},
  track:{height:108,width:'100%',alignItems:'center',justifyContent:'flex-end'},
  marker:{width:12,height:3,borderRadius:2,marginTop:4},
  dayLabel:{color:'#B0BDD7',fontSize:11,fontWeight:'600',marginTop:8,textAlign:'center',width:'100%'},
  peak:{flexDirection:'row',justifyContent:'flex-end',alignItems:'center',flexWrap:'wrap',gap:6,minHeight:44},
  dayLabelSelected: { color: '#F5F7FF' },
  detailPanel: { marginTop: 8, borderRadius: 10, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#1B2743', padding: 12 },
  detailTop: { flexWrap:'wrap', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  detailDate: { color: '#B0BDD7', fontSize: 11, fontWeight: '700' },
  detailTotal: { color: '#F5F7FF', fontSize: 23, fontWeight: '700', marginTop: 2 },
  detailCount: { color: '#8FBEFF', fontSize: 12, fontWeight: '600' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 },
  statPill: { flexGrow: 1, flexBasis: '30%', minWidth: 92, minHeight: 30, borderRadius: 8, backgroundColor: '#121B32', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 6 },
  statText: { flexShrink: 1, color: '#DBE3F7', fontSize: 12, fontWeight: '600' },
  detailNote: { color: '#B0BDD7', fontSize: 11, marginTop: 10 },
});
