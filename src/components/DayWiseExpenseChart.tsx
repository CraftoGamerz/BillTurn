import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Zap, ChevronDown, ReceiptText, Tag } from 'lucide-react-native';
import { AnimatedPressable } from './AnimatedPressable';
import { buildMonotonePath } from '../services/chartMath';

const AnimatedPath = Animated.createAnimatedComponent(Path);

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

  const { width } = useWindowDimensions();
  const [showScopeMenu, setShowScopeMenu] = useState(false);
  const [showEntries, setShowEntries] = useState(false);
  const [entryLimit, setEntryLimit] = useState(5);
  const lastSpendIndex = data.reduce((latest, day, index) => (day.amount > 0 ? index : latest), data.length - 1);
  const [selectedKey, setSelectedKey] = useState(data[lastSpendIndex]?.key);
  const maxAmount = Math.max(...data.map((day) => day.amount), 1);
  const selected = useMemo(
    () => data.find((day) => day.key === selectedKey) || data[lastSpendIndex] || data[0],
    [data, lastSpendIndex, selectedKey]
  );
  useEffect(() => {
    const selectedDay = data.find((day) => day.key === selectedKey);
    if (!selectedDay) {
      setSelectedKey(data[lastSpendIndex]?.key);
    }
  }, [data, lastSpendIndex, scope, selectedKey]);
  const chartWidth = Math.max(120, Math.min(width, 760) - 62);
  const chartHeight = 132;
  const insetX = 12;
  const insetY = 12;
  const plotHeight = 88;
  const span = Math.max(1, data.length - 1);
  const pointFor = (day: DayExpenseData, index: number) => ({
    x: insetX + (index / span) * (chartWidth - insetX * 2),
    y: insetY + (1 - day.amount / maxAmount) * plotHeight,
  });
  const chartPoints = data.map(pointFor);
  const halfStep = (chartWidth - insetX * 2) / (2 * span);
  const smoothPath = buildMonotonePath(chartPoints);
  const drawLength = Math.max(1, chartWidth * 3);
  const reducedMotion = useReducedMotion();
  const lineProgress = useSharedValue(reducedMotion ? 1 : 0);
  const animatedPathProps = useAnimatedProps(() => ({
    strokeDashoffset: drawLength * (1 - lineProgress.value),
  }));

  useEffect(() => {
    if(reducedMotion){lineProgress.value=1;return;}
    lineProgress.value = 0;
    lineProgress.value = withTiming(1, {
      duration: 520,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
  }, [lineProgress, scope, smoothPath,reducedMotion]);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Daily spending</Text>
        </View>
        <View style={styles.headerActions}>
          {!!onRangeChange && <AnimatedPressable style={styles.rangeButton} onPress={() => onRangeChange(rangeDays === 7 ? 14 : 7)} scaleTo={0.95} accessibilityRole="button" accessibilityLabel={`Show ${rangeDays === 7 ? '14' : '7'} day expense trend`}>
            <Text style={styles.rangeText}>{rangeDays}D</Text>
          </AnimatedPressable>}
          <AnimatedPressable style={styles.scopeButton} onPress={() => setShowScopeMenu((open) => !open)} scaleTo={0.95} accessibilityRole="button" accessibilityLabel="Choose expense trend scope">
            <Text style={styles.scopeText}>{scope === 'room' ? roomLabel : 'My share'}</Text>
            <ChevronDown size={14} color={themeColor("#8FBEFF")} style={{ transform: [{ rotate: showScopeMenu ? '180deg' : '0deg' }] }} />
          </AnimatedPressable>
          {showScopeMenu && <View style={styles.scopeMenu}>
            {([{ key: 'room', label: roomLabel }, { key: 'personal', label: 'My share' }] as const).map((option) => <AnimatedPressable key={option.key} style={[styles.scopeOption, scope === option.key && styles.scopeOptionActive]} onPress={() => { onScopeChange(option.key); setShowScopeMenu(false); }} scaleTo={0.97}><Text style={[styles.scopeOptionText, scope === option.key && styles.scopeOptionTextActive]}>{option.label}</Text></AnimatedPressable>)}
          </View>}
        </View>
      </View>

      <View style={[styles.chart, { height: chartHeight }]}>
        <Svg width={chartWidth} height={chartHeight}>
          {[0.2, 0.5, 0.8].map((fraction) => {
            const y = insetY + plotHeight * fraction;
            return <Line key={fraction} x1={insetX} x2={chartWidth - insetX} y1={y} y2={y} stroke={themeColor("#293A5C")} strokeWidth={1} strokeDasharray="3 5" />;
          })}
          <AnimatedPath d={smoothPath} fill="none" stroke={themeColor("#8FBEFF")} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${drawLength} ${drawLength}`} animatedProps={animatedPathProps} />
          {data.map((day, index) => {
            const point = pointFor(day, index);
            const selectedDay = selected?.key === day.key;
            return <Circle key={day.key} cx={point.x} cy={point.y} r={selectedDay ? 6 : 4} fill={selectedDay ? themeColor("#E8C57D") : themeColor("#C4BCFF")} stroke={themeColor("#0D1529")} strokeWidth={2} />;
          })}
        </Svg>
        <View style={styles.hitLayer}>
          {data.map((day, index) => (
            <AnimatedPressable key={day.key} style={[styles.hitTarget, { left: index === 0 ? 0 : chartPoints[index].x - halfStep, right: index === data.length - 1 ? 0 : chartWidth - chartPoints[index].x - halfStep }]} onPress={() => { setSelectedKey(day.key); setShowEntries(true); setEntryLimit(5); }} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`Show entries for ${day.dateLabel}`} />
          ))}
        </View>
        <View pointerEvents="none" style={styles.labelsRow}>
          {data.map((day, index) => data.length > 7 && index % 2 !== 0 ? null : (
            <Text key={day.key} numberOfLines={1} adjustsFontSizeToFit
              style={[styles.dayLabel, { left: chartPoints[index].x - 14 }, selected?.key === day.key && styles.dayLabelSelected]}>
              {day.label}
            </Text>
          ))}
        </View>
      </View>

      {selected && (
        <View style={styles.detailPanel}>
          <View style={styles.detailTop}>
            <View><Text style={styles.detailDate}>{selected.dateLabel}</Text><Text style={styles.detailTotal}>{currency}{selected.amount.toFixed(2)}</Text></View>
            <Text style={styles.detailCount}>{selected.count} {selected.count === 1 ? 'entry' : 'entries'}</Text>
          </View>
          <View style={styles.statGrid}>
            <View style={styles.statPill}><ReceiptText size={13} color={themeColor("#C4BCFF")} /><Text style={styles.statText}>Food {currency}{selected.foodTotal.toFixed(0)}</Text></View>
            <View style={styles.statPill}><Zap size={13} color={themeColor("#FDE68A")} /><Text style={styles.statText}>Utility {currency}{selected.utilityTotal.toFixed(0)}</Text></View>
            <View style={styles.statPill}><Tag size={13} color={themeColor("#FCA5A5")} /><Text style={styles.statText} numberOfLines={1}>{selected.topCategory || 'No category'}</Text></View>
          </View>
          <Text style={styles.detailNote} numberOfLines={1}>{selected.largestExpenseTitle ? `Largest: ${selected.largestExpenseTitle} (${currency}${selected.largestExpenseAmount.toFixed(0)})` : 'No expenses recorded on this day.'}</Text>
          {showEntries && <View style={{ marginTop: 8, gap: 8 }}>
            {(selected.entries || []).slice(0, entryLimit).map(entry => <View key={entry.id} style={{ flexDirection: 'row', gap: 8 }}><Text numberOfLines={2} style={{ flex: 1, color: themeColor("#DBE3F7"), fontSize: 12 }}>{entry.title}</Text><Text style={{ color: themeColor("#C4BCFF"), fontSize: 12 }}>{currency}{entry.amount.toFixed(2)}</Text></View>)}
            {(selected.entries?.length || 0) > entryLimit && <AnimatedPressable onPress={() => setEntryLimit(value => value + 10)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: themeColor("#C4BCFF") }}>More entries</Text></AnimatedPressable>}
            <AnimatedPressable onPress={() => setShowEntries(false)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: themeColor("#B0BDD7") }}>Hide entries</Text></AnimatedPressable>
          </View>}
        </View>
      )}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: { backgroundColor: '#121B32', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#293A5C', marginBottom: 16 },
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
  chart: { position: 'relative', alignItems: 'center', marginTop: 2 },
  hitLayer: { ...StyleSheet.absoluteFillObject, top: 0, bottom: 22 },
  hitTarget: { position: 'absolute', top: 0, bottom: 0 },
  labelsRow: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 18 },
  dayLabel: { position: 'absolute', color: '#B0BDD7', fontSize: 10, fontWeight: '700', width: 28, textAlign: 'center' },
  dayLabelSelected: { color: '#F5F7FF' },
  detailPanel: { marginTop: 8, borderRadius: 10, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#1B2743', padding: 12 },
  detailTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  detailDate: { color: '#B0BDD7', fontSize: 11, fontWeight: '700' },
  detailTotal: { color: '#F5F7FF', fontSize: 23, fontWeight: '700', marginTop: 2 },
  detailCount: { color: '#8FBEFF', fontSize: 12, fontWeight: '600' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 },
  statPill: { flexGrow: 1, flexBasis: '30%', minWidth: 92, minHeight: 30, borderRadius: 8, backgroundColor: '#121B32', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 6 },
  statText: { flexShrink: 1, color: '#DBE3F7', fontSize: 12, fontWeight: '600' },
  detailNote: { color: '#B0BDD7', fontSize: 11, marginTop: 10 },
});
