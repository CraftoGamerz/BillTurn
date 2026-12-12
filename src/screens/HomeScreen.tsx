import { useAppTheme } from '../theme/useAppTheme';
import { Button } from '../components/Button';
import { canViewAllHistory } from '../services/expensePrivacy';
import React, { useMemo, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, WalletCards, Activity, AlertTriangle } from 'lucide-react-native';
import { FadeInView } from '../components/FadeInView';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { Card } from '../components/Card';
import { AnalyticsChart } from '../components/AnalyticsChart';
import { DayExpenseData, DayWiseExpenseChart } from '../components/DayWiseExpenseChart';
import { ExpenseItemCard } from '../components/ExpenseItemCard';
import { Avatar } from '../components/Avatar';
import { MemberInsightsModal } from '../components/MemberInsightsModal';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { PaymentModal } from '../components/PaymentModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { calculateCategoryTotals, calculateExpenseMemberShares, calculateMemberCategoryTotals, calculateMemberNet } from '../services/expenseService';
import { compareExpensesByHistoryOrder, localDayStart } from '../services/expensePresentation';

export const HomeScreen: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const room = useBillTurnStore((state) => state.currentRoom);
  const currentMember = useBillTurnStore((state) => state.currentMember);
  const members = useBillTurnStore((state) => state.members);
  const expenses = useBillTurnStore((state) => state.expenses);
  const foodCatalog = useBillTurnStore((state) => state.foodCatalog);
  const payments = useBillTurnStore((state) => state.payments);
  const seasons = useBillTurnStore((state) => state.seasons);
  const viewingSeasonId = useBillTurnStore((state) => state.viewingSeasonId);
  const syncStatus = useBillTurnStore((state) => state.syncStatus);
  const lastSyncedAt = useBillTurnStore((state) => state.lastSyncedAt);
  const syncError = useBillTurnStore((state) => state.syncError);
  const financialRefreshing=useBillTurnStore(s=>s.financialRefreshing);
  const financialError=useBillTurnStore(s=>s.financialError);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [trendScope, setTrendScope] = useState<'room' | 'personal'>('personal');
  const [trendDays, setTrendDays] = useState<7 | 14>(7);
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const fullHistory = canViewAllHistory(room, currentMember);
  const currency = room?.currency || '₹';
  const displayedSeasonId = viewingSeasonId || room?.activeSeasonId;
  const isViewingDefault = displayedSeasonId === room?.activeSeasonId;
  const activeMembers = members.filter((member) => member.isActive);
  const activeExpenses = useMemo(
    () => expenses
      .filter((expense) => expense.seasonId === displayedSeasonId && expense.kind !== 'loan')
      .sort(compareExpensesByHistoryOrder),
    [expenses, displayedSeasonId]
  );
  const activeSeasonStart = useMemo(
    () => seasons.find((season) => season.id === displayedSeasonId)?.startDate || 0,
    [displayedSeasonId, seasons]
  );
  const activePayments = useMemo(
    () => payments.filter((payment) => payment.seasonId === displayedSeasonId || (!payment.seasonId && displayedSeasonId === room?.activeSeasonId && payment.createdAt >= activeSeasonStart)),
    [activeSeasonStart, displayedSeasonId, payments, room?.activeSeasonId]
  );
  const memberId = currentMember?.id || '';
  const { spent, consumed } = useMemo(()=>calculateMemberNet(activeExpenses,memberId,activePayments),[activeExpenses,memberId,activePayments]);
  const { net } = useMemo(()=>calculateMemberNet(expenses,memberId,payments),[expenses,memberId,payments]);

  const totalSeasonSpend = useMemo(() => activeExpenses.reduce((sum, expense) => sum + expense.total, 0), [activeExpenses]);
  const syncColor = syncStatus === 'live' ? themeColor("#8FBEFF") : syncStatus === 'offline' ? themeColor("#E8C57D") : syncStatus === 'error' ? themeColor("#FB7185") : themeColor("#B0BDD7");
  const syncLabel = financialRefreshing ? 'Updating…' : financialError ? 'Saved view' : syncStatus === 'live'
    ? `Live${lastSyncedAt ? ` · ${new Date(lastSyncedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : ''}`
    : syncStatus === 'offline' ? 'Offline cache' : syncStatus === 'error' ? 'Sync issue' : 'Connecting';
  const pendingApprovals = useMemo(() => payments.filter((payment) => payment.status === 'pending' && payment.toMemberId === currentMember?.id), [payments, currentMember?.id]);
  const pendingApprovalTotal = useMemo(() => pendingApprovals.reduce((sum, payment) => sum + payment.amount, 0), [pendingApprovals]);
  const hasSentPendingPayment = useMemo(() => payments.some(p => p.status === 'pending' && p.fromMemberId === currentMember?.id), [payments, currentMember?.id]);

  const categoryData = useMemo(() => {
    const totals = trendScope === 'room'
      ? calculateCategoryTotals(activeExpenses, foodCatalog)
      : calculateMemberCategoryTotals(activeExpenses, foodCatalog, currentMember?.id || '');
    const colors = [themeColor("#8FBEFF"), themeColor("#C4BCFF"), themeColor("#E8C57D"), themeColor("#FCA5A5"), themeColor("#99A9FF")];
    return Object.entries(totals).map(([category, amount], index) => ({ category, amount, color: colors[index % colors.length] }));
  }, [activeExpenses, currentMember?.id, foodCatalog, trendScope,themeColor]);


  const dayData = useMemo<DayExpenseData[]>(() => {
    const today = new Date();
    return Array.from({ length: trendDays }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (trendDays - 1 - index));
      const dayStart = localDayStart(date.getTime());
      const dayEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
      const allDayExpenses = activeExpenses.filter((expense) => expense.date >= dayStart && expense.date < dayEnd);
      const dayExpenses = trendScope === 'room'
        ? allDayExpenses.map((expense) => ({ expense, amount: expense.total })).filter((entry) => entry.amount > 0)
        : allDayExpenses.map((expense) => ({ expense, amount: calculateExpenseMemberShares(expense)[currentMember?.id || ''] || 0 })).filter((entry) => entry.amount > 0);
      const categoryTotals = trendScope === 'room'
        ? calculateCategoryTotals(allDayExpenses, foodCatalog)
        : calculateMemberCategoryTotals(allDayExpenses, foodCatalog, currentMember?.id || '');
      const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
      const largestExpense = [...dayExpenses].sort((a, b) => b.amount - a.amount)[0];
      return {
        key: `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`,
        label: date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3),
        dateLabel: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        amount: dayExpenses.reduce((sum, entry) => sum + entry.amount, 0),
        foodTotal: dayExpenses.filter((entry) => !entry.expense.isUtility).reduce((sum, entry) => sum + entry.amount, 0),
        utilityTotal: dayExpenses.filter((entry) => entry.expense.isUtility).reduce((sum, entry) => sum + entry.amount, 0),
        count: dayExpenses.length,
        entries: dayExpenses.map(({ expense, amount }) => ({ id: expense.id, title: expense.title, amount })),
        topCategory,
        largestExpenseTitle: largestExpense?.expense.title || '',
        largestExpenseAmount: largestExpense?.amount || 0,
      };
    });
  }, [activeExpenses, currentMember?.id, foodCatalog, trendDays, trendScope]);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(112, insets.bottom + 96) }]} keyboardShouldPersistTaps="always" keyboardDismissMode="on-drag" scrollEventThrottle={16} decelerationRate="normal" nestedScrollEnabled showsVerticalScrollIndicator={false}>
        <FadeInView duration={220} translateY={6}><View style={styles.heroHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text accessibilityRole="header" numberOfLines={2} style={styles.greeting}>{room?.name || 'Your room'}</Text>
          </View>
          <View style={[styles.syncBadge, syncStatus === 'offline' && styles.syncBadgeOffline, syncStatus === 'error' && styles.syncBadgeError]} accessibilityRole="text" accessibilityLabel={`Room sync status: ${syncLabel}`}>
            <Activity size={13} color={syncColor} />
            <Text style={[styles.syncText, { color: syncColor }]} numberOfLines={1}>{syncLabel}</Text>
          </View>
        </View></FadeInView>

        {syncStatus === 'error' && syncError && <View style={styles.syncIssueBanner}><Text style={styles.syncIssueTitle}>Room sync paused</Text><Text style={styles.syncIssueText} numberOfLines={2}>{syncError}</Text></View>}
        {room && room.privacySchemaVersion !== 1 && <Card><Text style={{ color: themeColor("#FDE68A"), lineHeight: 20 }}>Legacy history needs a privacy upgrade by the server owner. Older entries may be hidden until it finishes. Pause new expenses and payments during migration.</Text></Card>}

        <FadeInView duration={260} translateY={8}><Card style={styles.balanceCard}>
          <Text style={styles.balanceHint}>{net === 0 ? 'Settled up' : net > 0 ? 'You are owed' : 'You owe'} · All cycles</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.balance, net === 0 ? {color:'#F5F7FF'} : net > 0 ? styles.positive : styles.negative]}>{net > 0 ? '+' : net < 0 ? '−' : ''}{currency}{Math.abs(net).toFixed(2)}</Text>
          <Text style={styles.heroSub}>{seasons.find(season=>season.id===displayedSeasonId)?.name || 'Selected cycle'}</Text>
          <View style={styles.balanceBottom}><View style={styles.balanceMetric}><Text style={styles.muted}>Paid by you</Text><Text adjustsFontSizeToFit numberOfLines={1} style={styles.value}>{currency}{spent.toFixed(2)}</Text></View><View style={styles.balanceMetric}><Text style={styles.muted}>Your share</Text><Text adjustsFontSizeToFit numberOfLines={1} style={styles.value}>{currency}{consumed.toFixed(2)}</Text></View><View style={styles.balanceMetric}><Text style={styles.muted}>{fullHistory ? 'Room total' : 'Visible total'}</Text><Text adjustsFontSizeToFit numberOfLines={1} style={styles.value}>{currency}{totalSeasonSpend.toFixed(2)}</Text></View></View>
        </Card></FadeInView>

        {isViewingDefault && <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
          <Button title="Add expense" icon={<Plus size={18} color="#FFFFFF" />} onPress={() => navigation.navigate('AddExpense')} style={{ flex: 1 }} />
          <Button title="Pay someone" icon={<WalletCards size={16} color={themeColor("#C4BCFF")} />} variant="outline" onPress={() => setShowPaymentModal(true)} style={{ flex: 1 }} />
        </View>}
        {!fullHistory && <Text style={{ color: themeColor("#B0BDD7"), fontSize: 12, marginBottom: 12 }}>Private history · only entries involving you appear here.</Text>}



        {isViewingDefault && pendingApprovals.length > 0 && <AnimatedPressable style={styles.approvalAlert} onPress={() => navigation.navigate('Payments')} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Review pending payment approvals">
          <View style={styles.approvalIcon}><AlertTriangle size={18} color={themeColor("#E8C57D")} /></View>
          <View style={styles.approvalCopy}><Text style={styles.approvalTitle}>{pendingApprovals.length === 1 ? 'Payment needs your approval' : `${pendingApprovals.length} payments need your approval`}</Text><Text style={styles.approvalSub}>{currency}{pendingApprovalTotal.toFixed(2)} waiting to be confirmed</Text></View>
          <Text style={styles.approvalAction}>Review</Text>
        </AnimatedPressable>}

        {isViewingDefault && net < 0 && !hasSentPendingPayment && <AnimatedPressable style={[styles.approvalAlert, { backgroundColor: themeColor("#3f1118"), borderColor: themeColor("#EF4444") }]} onPress={() => setShowPaymentModal(true)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Review pending payments">
          <View style={[styles.approvalIcon, { backgroundColor: themeColor("rgba(239, 68, 68, 0.2)") }]}><AlertTriangle size={18} color={themeColor("#EF4444")} /></View>
          <View style={styles.approvalCopy}><Text style={[styles.approvalTitle, { color: themeColor("#EF4444") }]}>Payment amount due</Text><Text style={styles.approvalSub}>Review the items you still owe</Text></View>
          <Text style={[styles.approvalAction, { color: themeColor("#EF4444") }]}>Review</Text>
        </AnimatedPressable>}

        <View style={styles.membersAboveTrend}>
          <Text style={styles.membersLabel}>Roommates</Text>
          <ScrollView horizontal removeClippedSubviews={false} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.memberAvatars} style={{ flex: 1, minWidth: 0, marginLeft: 4 }}>
            {activeMembers.map((member) => <AnimatedPressable key={member.id} style={styles.memberAvatar} onPress={() => setSelectedMemberId(member.id)} scaleTo={0.9} accessibilityRole="button" accessibilityLabel={`View ${member.displayName}`}><Avatar size={36} uri={member.avatarUrl} name={member.displayName} /></AnimatedPressable>)}
          </ScrollView>
        </View>
        <DayWiseExpenseChart data={dayData} currency={currency} scope={trendScope} onScopeChange={setTrendScope} rangeDays={trendDays} onRangeChange={setTrendDays} roomLabel={fullHistory ? 'Room total' : 'Visible expenses'} />

        <AnalyticsChart categoryData={categoryData} currency={currency} scope={trendScope} roomLabel={fullHistory ? 'Room' : 'Visible'} />
        <Text style={styles.section}>Recent expenses</Text>
        {activeExpenses.length ? activeExpenses.slice(0, 3).map((expense) => <ExpenseItemCard key={expense.id} expense={expense} members={members} foodCatalog={foodCatalog} currency={currency} />) : <Text style={styles.empty}>No expenses in this session yet.</Text>}
      </ScrollView>
      <MemberInsightsModal member={members.find((member) => member.id === selectedMemberId) || null} onClose={() => setSelectedMemberId(null)} />
      <PaymentModal visible={showPaymentModal} onClose={() => setShowPaymentModal(false)} />
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#080D1C' },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 16, paddingBottom: 112 },
  heroHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  greeting: { color: '#F5F7FF', fontSize: 26, letterSpacing: -0.5, lineHeight: 32, fontWeight: '700', marginTop: 3 },
  heroSub: { color: '#DBE3F7', fontSize: 14, fontWeight: '600', marginBottom: 10 },
  syncBadge: { minHeight: 28, maxWidth: 114, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 6, borderRadius: 6 },
  syncBadgeOffline: { backgroundColor: 'rgba(232, 197, 125, 0.08)', borderColor: 'rgba(232, 197, 125, 0.28)' },
  syncBadgeError: { backgroundColor: 'rgba(251,113,133,0.08)', borderColor: 'rgba(251,113,133,0.3)' },
  syncText: { color: '#8FBEFF', fontSize: 12, fontWeight: '500' },
  syncIssueBanner: { marginTop: -6, marginBottom: 12, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 11, backgroundColor: 'rgba(251,113,133,0.08)', borderWidth: 1, borderColor: 'rgba(251,113,133,0.28)' },
  syncIssueTitle: { color: '#FDA4AF', fontSize: 11, fontWeight: '700' },
  syncIssueText: { color: '#A98994', fontSize: 10, lineHeight: 14, marginTop: 2 },
  balanceCard: { padding: 0, marginBottom: 20, borderWidth: 0, backgroundColor: 'transparent' },
  muted: { color: '#B0BDD7', fontSize: 12, fontWeight: '400' },
  balanceHint: { color: '#DBE3F7', fontSize: 14, fontWeight: '500' },
  balance: { fontSize: 48, fontWeight: '600', letterSpacing: -1.2, marginTop: 2, marginBottom: 16, fontVariant:['tabular-nums'] },
  positive: { color: '#74D6A3' },
  negative: { color: '#FF9EA8' },
  balanceBottom: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, borderTopWidth: 1, borderTopColor: '#293A5C', paddingTop: 12 },
  balanceMetric: { flexGrow: 1, flexBasis: '30%', minWidth: 84 },
  value: { color: '#F5F7FF', fontSize: 14, fontWeight: '600', marginTop: 3 },
  metrics: {flexDirection:'row',flexWrap:'wrap',columnGap:16,rowGap:18,marginBottom:20},
  metric: {flexBasis:'46%',flexGrow:1,minWidth:110,paddingVertical:4},
  metricValue: {color:'#F5F7FF',fontSize:24,fontWeight: '600',letterSpacing:-0.4,fontVariant:['tabular-nums']},
  metricLabel: {color:'#B0BDD7',fontSize:11,lineHeight:16,marginTop:6},
  approvalAlert: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -8, marginBottom: 14, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: 'rgba(232, 197, 125, 0.12)', borderWidth: 1, borderColor: 'rgba(232, 197, 125, 0.56)' },
  approvalIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(232, 197, 125, 0.16)' },
  approvalCopy: { flex: 1 },
  approvalTitle: { color: '#FDE68A', fontSize: 13, fontWeight: '600' },
  approvalSub: { color: '#D6C37E', fontSize: 11, marginTop: 2 },
  approvalAction: { color: '#E8C57D', fontSize: 12, fontWeight: '700' },
  membersAboveTrend: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -4, marginBottom: 10, paddingHorizontal: 2 },
  membersLabel: { color: '#B0BDD7', fontSize: 12, fontWeight: '600' },
  memberAvatars: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6 },
  memberAvatar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  memberOverflow: { width: 32, height: 32, marginLeft: -5, borderRadius: 16, backgroundColor: '#1B2743', borderWidth: 2, borderColor: '#080D1C', alignItems: 'center', justifyContent: 'center' },
  memberOverflowText: { color: '#DBE3F7', fontSize: 10, fontWeight: '700' },
  section: { color: '#F5F7FF', fontSize: 18, fontWeight: '600', marginBottom: 10, marginTop: 4 },
  empty: { color: '#B0BDD7', fontSize: 13, fontStyle: 'italic' },
});
