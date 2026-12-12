import { useAppTheme } from '../theme/useAppTheme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ArrowDownRight, ArrowUpRight, ChartNoAxesColumn } from 'lucide-react-native';
import { SpendingInsight } from '../services/dashboardInsights';

interface SpendingInsightCardProps {
  insight: SpendingInsight;
  currency: string;
  scope: 'room' | 'personal';
}

export const SpendingInsightCard: React.FC<SpendingInsightCardProps> = ({ insight, currency, scope }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const deltaColor = insight.deltaPercent == null ? themeColor("#B0BDD7") : insight.deltaPercent > 0 ? themeColor("#FCA5A5") : themeColor("#74D6A3");
  const DeltaIcon = insight.deltaPercent == null ? ChartNoAxesColumn : insight.deltaPercent > 0 ? ArrowUpRight : ArrowDownRight;
  const periodLabel = scope === 'personal' ? 'your share' : 'room spend';
  return (
    <View style={styles.card} accessibilityRole="summary" accessibilityLabel="Spending insight summary">
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.icon}><ChartNoAxesColumn size={15} color={themeColor("#C4BCFF")} /></View>
          <View>
            <Text style={styles.title}>This week</Text>
          </View>
        </View>
        <Text style={styles.scope}>{scope === 'personal' ? 'MY VIEW' : 'ROOM VIEW'}</Text>
      </View>

      <View style={styles.heroRow}>
        <View style={styles.heroCopy}>
          <Text style={styles.heroLabel}>{periodLabel} · last 7 days</Text>
          <Text style={styles.heroValue}>{currency}{insight.currentTotal.toFixed(0)}</Text>
          <Text style={styles.heroMeta}>{insight.currentCount} {insight.currentCount === 1 ? 'entry' : 'entries'} recorded</Text>
        </View>
        <View style={[styles.deltaPill, { borderColor: `${deltaColor}55`, backgroundColor: `${deltaColor}14` }]}>
          <DeltaIcon size={15} color={deltaColor} />
          <Text style={[styles.deltaText, { color: deltaColor }]}>{insight.deltaPercent == null ? 'New baseline' : `${Math.abs(insight.deltaPercent).toFixed(0)}% vs prior week`}</Text>
        </View>
      </View>

      <View style={styles.detailRow}>
        <View style={styles.detailBlock}>
          <Text style={styles.detailLabel}>Top category</Text>
          <Text style={styles.detailValue} numberOfLines={1}>{insight.topCategory || 'No category yet'}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.detailBlock}>
          <Text style={styles.detailLabel}>Largest entry</Text>
          <Text style={styles.detailValue} numberOfLines={1}>{insight.largestExpenseTitle || 'No entries yet'}</Text>
          {!!insight.largestExpenseTitle && <Text style={styles.detailMeta}>{currency}{insight.largestExpenseAmount.toFixed(0)}</Text>}
        </View>
      </View>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  card: { backgroundColor: '#121B32', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: 'rgba(196,188,255,0.18)', marginBottom: 16, shadowColor: '#5B4FDB', shadowOpacity: 0.08, shadowRadius: 16, elevation: 3 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, minWidth: 0 },
  icon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(196,188,255,0.12)' },
  eyebrow: { color: '#C4BCFF', fontSize: 9, fontWeight: '700', letterSpacing: 0.9 },
  title: { color: '#F5F7FF', fontSize: 14, lineHeight: 19, fontWeight: '700', marginTop: 1 },
  scope: { color: '#8FBEFF', fontSize: 9, fontWeight: '700', letterSpacing: 0.7 },
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, marginTop: 15 },
  heroCopy: { flex: 1, minWidth: 0 },
  heroLabel: { color: '#9BAAC8', fontSize: 10, fontWeight: '700' },
  heroValue: { color: '#FFFFFF', fontSize: 29, lineHeight: 34, fontWeight: '700', marginTop: 1 },
  heroMeta: { color: '#B0BDD7', fontSize: 10, marginTop: 2 },
  deltaPill: { maxWidth: 150, minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1 },
  deltaText: { fontSize: 10, lineHeight: 13, fontWeight: '600', flexShrink: 1 },
  detailRow: { flexDirection: 'row', alignItems: 'stretch', gap: 12, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#293A5C' },
  detailBlock: { flex: 1, minWidth: 0 },
  divider: { width: 1, backgroundColor: '#293A5C' },
  detailLabel: { color: '#9BAAC8', fontSize: 10, fontWeight: '700' },
  detailValue: { color: '#DBE3F7', fontSize: 12, fontWeight: '600', marginTop: 4 },
  detailMeta: { color: '#C4BCFF', fontSize: 10, fontWeight: '700', marginTop: 2 },
});
