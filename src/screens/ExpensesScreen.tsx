import { formatError } from '../utils/errorHelpers';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useMemo, useState, useRef } from 'react';
import { useNavigation } from '@react-navigation/native';
import { View, Text, StyleSheet, FlatList, TextInput, RefreshControl, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { ExpenseItemCard } from '../components/ExpenseItemCard';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { EmptyState } from '../components/EmptyState';
import { FilterChips } from '../components/FilterChips';
import { Search, X, Zap, ReceiptText, SlidersHorizontal } from 'lucide-react-native';
import { Expense } from '../types';
import { compareExpensesByHistoryOrder, localDayStart } from '../services/expensePresentation';
import { createSearchIndex, expenseSearchFields, expenseInvolves, localDateKey, validDateFilter } from '../services/search';
import { expenseWindowOpen, editWindowHours } from '../services/expensePolicy';
import { canViewAllHistory, isRoomAdmin, isRoomOwner } from '../services/expensePrivacy';

type Row = { kind: 'header'; title: string } | { kind: 'expense'; expense: Expense };

export const ExpensesScreen: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const navigation = useNavigation<any>();
  const expenses = useBillTurnStore((state) => state.expenses);
  const members = useBillTurnStore((state) => state.members);
  const currentRoom = useBillTurnStore((state) => state.currentRoom);
  const foodCatalog = useBillTurnStore((state) => state.foodCatalog);
  const seasons = useBillTurnStore((state) => state.seasons);
  const currentMember = useBillTurnStore((state) => state.currentMember);
  const viewingSeasonId = useBillTurnStore((state) => state.viewingSeasonId);
  const setViewingSeason = useBillTurnStore((state) => state.setViewingSeason);
  const roomRules = useBillTurnStore((state) => state.roomRules);
  const deleteExpense = useBillTurnStore((state) => state.deleteExpense);
  const isAdmin = isRoomAdmin(currentRoom, currentMember);
  const owner = isRoomOwner(currentRoom,currentMember);
  const fullHistory = canViewAllHistory(currentRoom,currentMember);
  const threshold = roomRules.approvalThreshold || 0;
  const [refreshing, setRefreshing] = React.useState(false);
  const [query, setQuery] = useState('');
  const [exactDate, setExactDate] = useState('');
  const [personFilter, setPersonFilter] = useState('all');
  const refreshRoomData = useBillTurnStore(state => state.refreshRoomData);
  const search = useMemo(() => createSearchIndex([...expenses].sort(compareExpensesByHistoryOrder), expense => expenseSearchFields(expense, members, foodCatalog)), [expenses, members, foodCatalog]);
  const [visibleCount, setVisibleCount] = useState(20);
  const [searchFocused, setSearchFocused] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [seasonFilter, setSeasonFilter] = useState<string>('current');
  const listRef=useRef<FlatList<any>>(null);
  const toggleFilters=()=>{
    if(!showAdvancedFilters)listRef.current?.scrollToOffset({offset:0,animated:true});
    setShowAdvancedFilters(value=>!value);
  };
  const [electricityOnly, setElectricityOnly] = useState(false);
  React.useEffect(() => setVisibleCount(20), [query, exactDate, personFilter, seasonFilter, electricityOnly]);
  React.useEffect(() => {
    if (viewingSeasonId) setSeasonFilter(viewingSeasonId===currentRoom?.activeSeasonId?'current':viewingSeasonId);
  }, [viewingSeasonId,currentRoom?.activeSeasonId]);
  const setPageSwipeEnabled = (enabled: boolean) => {
    navigation.getParent?.()?.setOptions?.({ swipeEnabled: enabled });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try { await refreshRoomData(); } catch { Alert.alert('Could not refresh', 'Check your connection. Cached history is still available.'); } finally { setRefreshing(false); }
  };

  const openExpenseActions = (expense: Expense) => {
    const withinWindow = expenseWindowOpen(expense,roomRules);
    if (expense.kind==='loan') { Alert.alert('Recorded loan','Manage recorded loans under Payments → Lend money.'); return; }
    if (!withinWindow && !owner) { Alert.alert('History is locked', `The ${editWindowHours(roomRules)}-hour edit/remove window has ended.`); return; }
    const isCurrentSession = expense.seasonId === currentRoom?.activeSeasonId;
    const canEditExpense = isAdmin || expense.createdBy === currentMember?.userId;
    const actions: any[] = [];
    if (withinWindow && isCurrentSession && canEditExpense) {
      actions.push({ text: 'Edit expense', onPress: () => navigation.navigate('AddExpense', { expenseId: expense.id }) });
    }
    if (isAdmin) {
      actions.push({
        text: 'Delete expense',
        style: 'destructive',
        onPress: () => Alert.alert('Delete expense?', 'This removes it for everyone. Confirmed payments may lock this entry.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => { void deleteExpense(expense.id).catch(error => Alert.alert('Could not delete expense', formatError(error))); } },
        ]),
      });
    }
    actions.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(
      isCurrentSession ? expense.title : 'Closed session entry',
      isCurrentSession ? 'Choose what to do with this history entry.' : 'Historical entries may be protected by settlement rules.',
      actions,
    );
  };

  const seasonChips = [
    { key: 'current', label: 'Current session' },
    ...(fullHistory ? [{key:'all',label:'All sessions'}] : []),
    ...seasons.map((s) => ({ key: s.id, label: s.name })),
  ];
  const filteredExpenses = useMemo(() => {
    const matches = search(query);
    return matches.filter((e) => {
      if (exactDate && (!validDateFilter(exactDate) || localDateKey(e.date) !== exactDate)) return false;
      if (fullHistory && personFilter === 'me' && !expenseInvolves(e, currentMember?.id || '')) return false;
      if (personFilter === 'author' && e.createdBy !== currentMember?.userId) return false;
      // Structural filters
      if (seasonFilter === 'current' && e.seasonId !== currentRoom?.activeSeasonId) return false;
      if (seasonFilter === 'all' && !fullHistory && e.seasonId !== (viewingSeasonId || currentRoom?.activeSeasonId)) return false;
      if (seasonFilter !== 'all' && seasonFilter !== 'current' && e.seasonId !== seasonFilter) return false;
      if (electricityOnly && !e.isUtility) return false;
      return true;
    });
  }, [search, query, fullHistory, seasonFilter, electricityOnly, exactDate, personFilter, currentMember?.id, currentMember?.userId, currentRoom?.activeSeasonId,viewingSeasonId]);

  const resultTotal = useMemo(() => filteredExpenses.reduce((sum, expense) => sum + expense.total, 0), [filteredExpenses]);

  // Group by the effective expense date. A backdated entry stays with its day,
  // while the history comparator puts the newest write first inside that day.
  const rows = useMemo<Row[]>(() => {
    const limited = filteredExpenses.slice(0, visibleCount);
    const now = new Date();
    const startOfToday = localDayStart(now.getTime());
    const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
    const expensesByDay = new Map<number, Expense[]>();

    limited.forEach((expense) => {
      const day = localDayStart(expense.date);
      const dayExpenses = expensesByDay.get(day) || [];
      dayExpenses.push(expense);
      expensesByDay.set(day, dayExpenses);
    });

    const out: Row[] = [];
    expensesByDay.forEach((list, day) => {
      const title = day === startOfToday
        ? 'Today'
        : day === startOfYesterday
          ? 'Yesterday'
          : new Date(day).toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
              year: new Date(day).getFullYear() === now.getFullYear() ? undefined : 'numeric',
            });
      out.push({ kind: 'header', title });
      list.forEach((expense) => out.push({ kind: 'expense', expense }));
    });
    return out;
  }, [filteredExpenses, visibleCount]);

  const hasActiveFilter = !!exactDate || personFilter !== 'all' || !!query.trim() || seasonFilter !== 'current' || electricityOnly;
  const clearAllFilters = () => {
    setQuery('');
    setExactDate('');
    setPersonFilter('all');
    setSeasonFilter(viewingSeasonId && viewingSeasonId!==currentRoom?.activeSeasonId ? viewingSeasonId : 'current');
    setElectricityOnly(false);
    setShowAdvancedFilters(false);

  };

  return (
    <View style={styles.container}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Text accessibilityRole="header" style={styles.pageTitle}>Expenses</Text>
      <View style={[styles.searchRow, searchFocused && styles.searchRowFocused]}>
        <Search size={18} color={searchFocused ? themeColor("#A89AFF") : themeColor("#B0BDD7")} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search expenses"
          placeholderTextColor={themeColor("#B0BDD7")}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          selectionColor={themeColor("#5B4FDB")}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
        />
        {query.length > 0 && (
          <AnimatedPressable onPress={() => setQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} scaleTo={0.8}>
            <X size={16} color={themeColor("#B0BDD7")} />
          </AnimatedPressable>
        )}
        <AnimatedPressable style={styles.moreFiltersButton} onPress={toggleFilters} scaleTo={0.86} accessibilityLabel="More expense filters">
          <SlidersHorizontal size={20} color={showAdvancedFilters || hasActiveFilter ? themeColor("#C4BCFF") : themeColor("#B0BDD7")} />
        </AnimatedPressable>
      </View>

      <FlatList
        ref={listRef}
        removeClippedSubviews={false}
        ListHeaderComponent={<>
      {showAdvancedFilters && <>
      <FilterChips options={[{ key: 'all', label: fullHistory ? 'Everyone' : 'My visible entries' }, ...(fullHistory ? [{ key: 'me', label: 'Involves me' }] : []), { key: 'author', label: 'Added by me' }]} value={personFilter} onChange={setPersonFilter} style={styles.chipScroll} />
<View style={styles.amountRow}>
        <TextInput style={styles.amountInput} accessibilityLabel="Filter expense date YYYY-MM-DD" placeholder="Date: YYYY-MM-DD" placeholderTextColor={themeColor("#B0BDD7")} value={exactDate} onChangeText={setExactDate} maxLength={10} autoCorrect={false} keyboardType="numbers-and-punctuation" />
        {!!exactDate && <AnimatedPressable onPress={() => setExactDate('')} accessibilityLabel="Clear date filter" style={{ padding: 10 }}><X size={18} color={themeColor("#C4BCFF")} /></AnimatedPressable>}
      </View>
      {!!exactDate && !validDateFilter(exactDate) && <Text style={{ color: themeColor("#FCA5A5"), marginHorizontal: 16, marginBottom: 6 }}>Enter a valid date as YYYY-MM-DD.</Text>}</>}
      {showAdvancedFilters && <View style={styles.filterPanel}>
      <FilterChips
        options={seasonChips}
        value={seasonFilter}
        onChange={(value) => {
          setSeasonFilter(value);
          if (value === 'current' && currentRoom?.activeSeasonId) setViewingSeason(currentRoom.activeSeasonId);
          else if (value !== 'all') setViewingSeason(value);
        }}
        style={styles.chipScroll}
      />

      <FilterChips options={[{key:'all',label:'All types'},{key:'electricity',label:'Electricity'}]} value={electricityOnly?'electricity':'all'} onChange={value=>setElectricityOnly(value==='electricity')} style={styles.chipScroll} />
      </View>}

      <View style={styles.resultsBar}>
        <View style={styles.resultsCopy}>
          <Text style={styles.resultsLabel}>{filteredExpenses.length} {filteredExpenses.length === 1 ? 'entry' : 'entries'}</Text>
          <Text style={styles.resultsTotal}>{currentRoom?.currency || '₹'}{resultTotal.toFixed(2)}</Text>
        </View>
        {hasActiveFilter && <AnimatedPressable style={styles.clearFiltersButton} onPress={clearAllFilters} scaleTo={0.92} accessibilityRole="button" accessibilityLabel="Clear expense filters">
          <X size={14} color={themeColor("#C4BCFF")} />
          <Text style={styles.clearFiltersText}>Clear</Text>
        </AnimatedPressable>}
      </View>

        </>}
        data={rows}
        keyExtractor={(item) => (item.kind === 'header' ? `h-${item.title}` : item.expense.id)}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <Text style={styles.dateHeader}>{item.title}</Text>
          ) : (
            <ExpenseItemCard expense={item.expense} members={members} foodCatalog={foodCatalog} currency={currentRoom?.currency || '₹'} canEdit={item.expense.kind!=='loan' && expenseWindowOpen(item.expense, roomRules) && (isAdmin || (item.expense.seasonId === currentRoom?.activeSeasonId && item.expense.createdBy === currentMember?.userId))} onEdit={() => openExpenseActions(item.expense)} badgeLabel={isAdmin && threshold > 0 && item.expense.total > threshold ? 'High-value' : undefined} />
          )
        }
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="on-drag"
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        decelerationRate="normal"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={themeColor("#5B4FDB")} />
        }
        ListEmptyComponent={
          <EmptyState
            icon={<ReceiptText size={24} color={themeColor("#5B4FDB")} />}
            title={hasActiveFilter ? 'No Matching Expenses' : 'No Expenses Recorded Yet'}
            subtitle={
              hasActiveFilter
                ? 'Try a different search term or clear the filters.'
                : 'Tap the + button to create your first multi-food item split expense!'
            }
          />
        }
        ListFooterComponent={filteredExpenses.length > visibleCount ? <AnimatedPressable style={styles.seeMore} onPress={() => setVisibleCount((count) => count + 20)} scaleTo={0.96}><Text style={styles.seeMoreText}>See more history</Text></AnimatedPressable> : null}
      />
      </KeyboardAvoidingView>

    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080D1C',
  },
  flex: {
    flex: 1,
  },
  pageTitle: { color: '#F5F7FF', fontSize: 26, fontWeight: '700', letterSpacing: -0.5, marginHorizontal: 16, marginTop: 16, marginBottom: 6 },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121B32',
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 52,
    borderWidth: 1,
    borderColor: '#293A5C',
    gap: 10,
  },
  searchRowFocused: {
    borderColor: '#5B4FDB',
    backgroundColor: '#121B32',
    shadowColor: '#5B4FDB', shadowOpacity: 0.15, shadowRadius: 10,
  },
  searchInput: {
    flex: 1,
    color: '#F5F7FF',
    fontSize: 15,
    height: '100%',
  },
  moreFiltersButton: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1B2743' },
  filterPanel: { paddingTop: 2, paddingBottom: 2 },
  chipScroll: {
    minHeight: 48,
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: 8,
  },
  amountRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  amountInput: { flex: 1, height: 36, borderRadius: 10, paddingHorizontal: 13, backgroundColor: '#121B32', borderWidth: 1, borderColor: '#293A5C', color: '#F5F7FF', fontSize: 12 },
  resultsBar: { minHeight: 48, marginHorizontal: 16, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  resultsCopy: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  resultsLabel: { color: '#DBE3F7', fontSize: 12, fontWeight: '600' },
  resultsTotal: { color: '#B0BDD7', fontSize: 13, fontVariant: ['tabular-nums'] },
  clearFiltersButton: { minHeight: 34, paddingHorizontal: 10, borderRadius: 17, borderWidth: 1, borderColor: '#394B70', backgroundColor: '#121B32', flexDirection: 'row', alignItems: 'center', gap: 4 },
  clearFiltersText: { color: '#C4BCFF', fontSize: 11, fontWeight: '600' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 22,
    backgroundColor: '#121B32',
    borderWidth: 1,
    borderColor: '#293A5C',
    marginHorizontal: 3,
    height: 32,
  },
  chipActive: {
    backgroundColor: '#5B4FDB',
    borderColor: '#5B4FDB',
  },
  chipText: {
    color: '#B0BDD7',
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    padding: 16,
    paddingTop: 4,
    paddingBottom: 90,
  },
  dateHeader: {
    color: '#C4BCFF',
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 8,
  },
  seeMore: { alignItems: 'center', paddingVertical: 14, marginTop: 4 },
  seeMoreText: { color: '#C4BCFF', fontWeight: '700', fontSize: 13 },
});
