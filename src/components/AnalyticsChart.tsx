import { useAppTheme } from '../theme/useAppTheme';
import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface CategoryExpenseData {
  category: string;
  amount: number;
  color: string;
}

interface AnalyticsChartProps {
  roomLabel?: string;
  categoryData: CategoryExpenseData[];
  currency?: string;
  scope?: 'room' | 'personal';
}

export const AnalyticsChart: React.FC<AnalyticsChartProps> = ({ categoryData, currency = '₹', scope = 'room', roomLabel = 'Room' }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const total = categoryData.reduce((sum, item) => sum + item.amount, 0);
  const visibleCategories = useMemo(
    () => [...categoryData].sort((a, b) => b.amount - a.amount).slice(0, 5),
    [categoryData]
  );
  const maxAmount = Math.max(...visibleCategories.map((item) => item.amount), 1);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, minWidth: 130 }}>
          <Text style={styles.title}>{scope === 'personal' ? 'My share by category' : `${roomLabel} spending by category`}</Text>
        </View>
        <Text style={styles.total}>{currency}{total.toFixed(0)}</Text>
      </View>

      {visibleCategories.length === 0 ? (
        <Text style={styles.emptyText}>{scope === 'personal' ? 'You have no expense shares in this session yet.' : 'No room expense data for this session yet.'}</Text>
      ) : (
        <View style={styles.rows}>
          {visibleCategories.map((item) => {
            const share = total > 0 ? Math.round((item.amount / total) * 100) : 0;
            const width = `${Math.max(3, (item.amount / maxAmount) * 100)}%` as const;
            return (
              <View key={item.category} style={styles.row}>
                <View style={styles.rowLabel}>
                  <View style={[styles.dot, { backgroundColor: item.color }]} />
                  <Text style={styles.category} numberOfLines={1}>{item.category}</Text>
                  <Text style={styles.amount}>{currency}{item.amount.toFixed(0)}</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width, backgroundColor: item.color }]} />
                </View>
                <Text style={styles.share}>{share}% of spend</Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: { backgroundColor: '#121B32', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#293A5C', marginBottom: 16 },
  headerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 },
  eyebrow: { color: '#E8C57D', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#F5F7FF', fontSize: 16, fontWeight: '700', marginTop: 2 },
  total: { color: '#F5F7FF', fontSize: 20, fontWeight: '700' },
  rows: { gap: 12 },
  row: { minHeight: 48 },
  rowLabel: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  category: { flex: 1, color: '#DBE3F7', fontSize: 12, fontWeight: '700' },
  amount: { color: '#F5F7FF', fontSize: 12, fontWeight: '600' },
  track: { height: 9, overflow: 'hidden', borderRadius: 5, backgroundColor: '#080D1C', borderWidth: 1, borderColor: '#1B2743' },
  fill: { height: '100%', borderRadius: 5 },
  share: { color: '#B0BDD7', fontSize: 10, fontWeight: '600', marginTop: 4 },
  emptyText: { color: '#B0BDD7', fontSize: 13, fontStyle: 'italic', paddingVertical: 12 },
});
