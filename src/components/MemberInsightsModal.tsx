import { PanelBackdrop, usePanelBackdrop, SmartBottomPanel, PanelFlatList } from './SmartBottomPanel';
import { useAppTheme } from '../theme/useAppTheme';
import { settlementExpenses } from '../services/settlementPolicy';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { X, ChevronUp, ChevronDown, ReceiptText, WalletCards, ArrowUpRight, ArrowDownLeft, Inbox } from 'lucide-react-native';
import { createSearchIndex, expenseSearchFields, localDateKey } from '../services/search';
import { ExpenseItemCard } from './ExpenseItemCard';
import { Member } from '../types';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { calculatePendingDebtsBetweenMembers } from '../services/waterfallService';
import { calculateExpenseMemberShares } from '../services/expenseService';
import { Avatar } from './Avatar';
import { AnimatedPressable } from './AnimatedPressable';
import { EmptyState } from './EmptyState';
import { formatMoney } from '../utils/money';
import { ZoomableImageModal } from './ZoomableImageModal';
import { PaymentModal } from './PaymentModal';

interface ViewedPhoto {
  uri: string;
  title: string;
}

export const MemberInsightsModal: React.FC<{ member: Member | null; onClose: () => void }> = ({ member, onClose }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);
  const panelProgress = usePanelBackdrop();

  const financialReady=useBillTurnStore(s=>s.financialReady);
  const currentMember = useBillTurnStore((state) => state.currentMember);
  const members = useBillTurnStore(state => state.members);
  const foodCatalog = useBillTurnStore(state => state.foodCatalog);
  const [query, setQuery] = useState('');
  const [historyLimit, setHistoryLimit] = useState(20);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const toggleRow = (key: string) => setExpandedRows(rows => ({ ...rows, [key]: !rows[key] }));
  const expenses = useBillTurnStore((state) => state.expenses);
  const payments = useBillTurnStore((state) => state.payments);
  const room = useBillTurnStore((state) => state.currentRoom);
  const seasons = useBillTurnStore((state) => state.seasons);
  const viewingSeasonId = useBillTurnStore((state) => state.viewingSeasonId);
  const [viewedPhoto, setViewedPhoto] = useState<ViewedPhoto | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showExpenseHistory, setShowExpenseHistory] = useState(false);
  const [showPaymentHistory, setShowPaymentHistory] = useState(false);
  const [dueLimit,setDueLimit]=useState(5);
  const currency = room?.currency || '₹';
  const displayedSeasonId = viewingSeasonId || room?.activeSeasonId;
  const displayedSeasonStart = seasons.find((season) => season.id === displayedSeasonId)?.startDate || 0;
  const sessionExpenses = useMemo(() => settlementExpenses(expenses), [expenses]);
  const sessionPayments = payments;
  const approved = useMemo(() => sessionPayments.filter((payment) => payment.status === 'approved'), [sessionPayments]);
  const iOwe = useMemo(() => member && currentMember
    ? (member.id === currentMember.id ? members.filter(m => m.id !== currentMember.id).flatMap(m => calculatePendingDebtsBetweenMembers(sessionExpenses, approved, currentMember.id, m.id)) : calculatePendingDebtsBetweenMembers(sessionExpenses, approved, currentMember.id, member.id))
    : [], [member, currentMember, sessionExpenses, approved, members]);
  const theyOwe = useMemo(() => member && currentMember
    ? (member.id === currentMember.id ? members.filter(m => m.id !== currentMember.id).flatMap(m => calculatePendingDebtsBetweenMembers(sessionExpenses, approved, m.id, currentMember.id)) : calculatePendingDebtsBetweenMembers(sessionExpenses, approved, member.id, currentMember.id))
    : [], [member, currentMember, sessionExpenses, approved, members]);
  const allHistory = useMemo(() => !member || !showExpenseHistory ? [] : sessionExpenses.filter((expense) =>
    expense.payerIds.includes(member.id) || (calculateExpenseMemberShares(expense)[member.id] || 0) > 0
  ), [member, sessionExpenses, showExpenseHistory]);
  const allRelatedPayments = useMemo(() => !member || !currentMember ? [] : sessionPayments.filter((payment) =>
    (member.id === currentMember.id && [payment.fromMemberId, payment.toMemberId].includes(member.id)) ||
    (payment.fromMemberId === currentMember.id && payment.toMemberId === member.id) ||
    (payment.fromMemberId === member.id && payment.toMemberId === currentMember.id)
  ), [member, currentMember, sessionPayments]);
  const searching=!!query.trim();
  const expenseSearch = useMemo(() => !searching ? null : createSearchIndex(allHistory, expense => expenseSearchFields(expense, members, foodCatalog)), [searching,allHistory, members, foodCatalog]);
  const paymentSearch = useMemo(() => !searching ? null : createSearchIndex(allRelatedPayments, payment => [payment.note || '', payment.method, payment.status, String(payment.amount), localDateKey(payment.createdAt)]), [searching,allRelatedPayments]);
  const history = useMemo(() => expenseSearch ? expenseSearch(query) : allHistory, [expenseSearch, query, allHistory]);
  const relatedPayments = useMemo(() => paymentSearch ? paymentSearch(query) : allRelatedPayments, [paymentSearch, query, allRelatedPayments]);
  const total = (debts: typeof iOwe) => debts.reduce((sum, debt) => sum + debt.pendingAmount, 0);
  const allDueDebts = useMemo(() => [
    ...iOwe.map((debt) => ({ ...debt, direction: 'You owe' })),
    ...theyOwe.map((debt) => ({ ...debt, direction: 'They owe you' })),
  ], [iOwe, theyOwe]);
  const dueSearch = useMemo(() => !searching ? null : createSearchIndex(allDueDebts, debt => [debt.expenseTitle, debt.description || '', debt.direction, String(debt.pendingAmount), localDateKey(debt.date)]), [searching,allDueDebts]);
  const dueDebts = useMemo(() => dueSearch ? dueSearch(query) : allDueDebts, [dueSearch, query, allDueDebts]);
  const pendingRelatedPayments = useMemo(
    () => relatedPayments.filter((payment) => payment.status === 'pending'),
    [relatedPayments],
  );

  useEffect(() => {
    setQuery(''); setHistoryLimit(20); setDueLimit(5); setExpandedRows({});
    setShowExpenseHistory(false);
    setShowPaymentHistory(false);
  }, [member?.id, displayedSeasonId]);
  useEffect(() => setHistoryLimit(20), [query]);


  const renderDueRow = (debt: typeof dueDebts[number], index: number) => {
    const key = `due_${debt.direction}_${debt.expenseId}_${index}`;
    const expanded = !!expandedRows[key];
    return <AnimatedPressable key={key} style={styles.row} onPress={() => toggleRow(key)} accessibilityRole="button" accessibilityState={{ expanded }}>
      <View style={{ flex: 1 }}><Text numberOfLines={expanded ? undefined : 1} style={styles.rowTitle}>{debt.expenseTitle}</Text><Text numberOfLines={expanded ? undefined : 2} style={styles.rowSub}>{debt.creditorMemberId === currentMember?.id ? `${members.find(m => m.id === debt.debtorMemberId)?.displayName || 'Member'} owes you` : `You owe ${members.find(m => m.id === debt.creditorMemberId)?.displayName || 'member'}`} · {new Date(debt.date).toLocaleDateString()}{debt.sourceSeasonId && debt.sourceSeasonId !== room?.activeSeasonId ? ' · Carried from ' + (seasons.find(s => s.id === debt.sourceSeasonId)?.name || 'previous cycle') : ''}{expanded ? ` · Original ${formatMoney(debt.originalShareAmount, currency)} · Cleared ${formatMoney(debt.alreadyPaidAmount, currency)}` : ''}</Text></View>
      <Text style={styles.amount}>{formatMoney(debt.pendingAmount, currency)}</Text>
      {expanded ? <ChevronUp size={18} color={themeColor('#C4BCFF')} /> : <ChevronDown size={18} color={themeColor('#C4BCFF')} />}
    </AnimatedPressable>;
  };

  if (!member || !financialReady) return null;
  return (
    <Modal visible animationType="none" transparent statusBarTranslucent hardwareAccelerated onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close member details" />
        <PanelBackdrop progress={panelProgress} />
        <SmartBottomPanel progress={panelProgress} onClose={onClose} disabled={false} style={styles.sheet}>
          
          <View style={styles.header}>
            <View style={styles.memberRow}>
              <AnimatedPressable
                disabled={!member.avatarUrl}
                onPress={() => member.avatarUrl && setViewedPhoto({ uri: member.avatarUrl, title: `${member.displayName}'s photo` })}
                scaleTo={0.94}
                accessibilityRole={member.avatarUrl ? 'imagebutton' : undefined}
                accessibilityLabel={member.avatarUrl ? `Open ${member.displayName}'s photo` : undefined}
              >
                <Avatar size={40} uri={member.avatarUrl} name={member.displayName} />
              </AnimatedPressable>
              <View style={{ flex: 1 }}><Text style={styles.name}>{member.displayName}</Text><Text style={styles.sub}>Room-wide dues · all cycles</Text></View>
            </View>
            <AnimatedPressable onPress={onClose} hitSlop={12} scaleTo={0.85} accessibilityLabel="Close member details"><X size={22} color={themeColor("#B0BDD7")} /></AnimatedPressable>
          </View>
          <PanelFlatList
            style={styles.scroll}
            data={[member.id]}
            keyExtractor={(item: string) => item}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator
            scrollEnabled
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            overScrollMode="never"
            removeClippedSubviews={false}
            renderItem={() => <>
            <View style={styles.statsRow}>
              <View style={[styles.stat, styles.owed]}><ArrowUpRight size={16} color={themeColor("#FCA5A5")} /><Text style={styles.statLabel}>You owe them</Text><Text adjustsFontSizeToFit numberOfLines={1} style={styles.negative}>{formatMoney(total(iOwe), currency)}</Text></View>
              <View style={[styles.stat, styles.owing]}><ArrowDownLeft size={16} color={themeColor("#74D6A3")} /><Text style={styles.statLabel}>They owe you</Text><Text adjustsFontSizeToFit numberOfLines={1} style={styles.positive}>{formatMoney(total(theyOwe), currency)}</Text></View>
            </View>
            {member.id !== currentMember?.id && <AnimatedPressable style={styles.payAction} onPress={() => setShowPaymentModal(true)} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`Pay ${member.displayName}`}>
              <View style={styles.payActionIcon}><WalletCards size={16} color={themeColor("#FFFFFF")} /></View>
              <View style={styles.payActionCopy}>
                <Text style={styles.payActionTitle}>{`Pay ${member.displayName}`}</Text>
                <Text style={styles.payActionSub}>{total(iOwe) > 0 ? `Suggested amount ${formatMoney(total(iOwe), currency)}` : 'Opens a reviewable payment request'}</Text>
              </View>
              <ArrowUpRight size={16} color={themeColor("#FFFFFF")} />
            </AnimatedPressable>}
            <TextInput accessibilityLabel="Search this person's expenses, dues and payments" value={query} onChangeText={value => { setQuery(value); if (value.trim()) { setShowExpenseHistory(true); setShowPaymentHistory(true); } }} placeholder="Search this person's history…" placeholderTextColor={themeColor("#B0BDD7")} autoCorrect={false} maxLength={160} style={{ minHeight: 46, color: themeColor("#F5F7FF"), backgroundColor: themeColor("#121B32"), borderWidth: 1, borderColor: themeColor("#394B70"), borderRadius: 12, paddingHorizontal: 12, marginTop: 14 }} />
            <View style={{marginTop:14,gap:6}}>
              <Text style={styles.section}>What makes up this balance?</Text>
              {dueDebts.length ? dueDebts.slice(0,dueLimit).map(renderDueRow) : <Text style={styles.sectionHint}>No matching dues</Text>}
              {dueDebts.length>dueLimit && <AnimatedPressable onPress={()=>setDueLimit(v=>v+15)} style={{minHeight:44,justifyContent:'center'}}><Text style={styles.showMore}>Show more dues</Text></AnimatedPressable>}
            </View>
            <AnimatedPressable style={styles.sectionToggle} onPress={() => setShowExpenseHistory((visible) => !visible)} scaleTo={0.98} accessibilityRole="button" accessibilityState={{ expanded: showExpenseHistory }} accessibilityLabel={`${showExpenseHistory ? 'Collapse' : 'Expand'} food and expense history`}>
              <View style={styles.sectionRow}><ReceiptText size={15} color={themeColor("#C4BCFF")} /><View style={{ flex: 1 }}><Text style={styles.section}>Food & expense history</Text><Text style={styles.sectionHint}>{showExpenseHistory ? `${history.length} room entries` : `${dueDebts.length} currently due item${dueDebts.length === 1 ? '' : 's'}`}</Text></View><Text style={styles.showMore}>{showExpenseHistory ? 'Show less' : 'Show all'}</Text></View>
            </AnimatedPressable>
            {showExpenseHistory && (history.length ? history.slice(0, historyLimit).map(expense => <View key={expense.id}><Text style={{ color: themeColor("#B0BDD7"), fontSize: 12, marginBottom: 5 }}>{member.displayName}'s share: {formatMoney(calculateExpenseMemberShares(expense)[member.id] || 0, currency)}</Text><ExpenseItemCard expense={expense} members={members} foodCatalog={foodCatalog} currency={currency} /></View>) : <EmptyState icon={<Inbox size={20} color={themeColor("#5B4FDB")} />} title="No shared food or expense history yet" />)}
            {showExpenseHistory && history.length > historyLimit && <AnimatedPressable onPress={() => setHistoryLimit(value => value + 20)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={styles.showMore}>Show more history ({history.length - historyLimit})</Text></AnimatedPressable>}
            <AnimatedPressable style={styles.sectionToggle} onPress={() => setShowPaymentHistory((visible) => !visible)} scaleTo={0.98} accessibilityRole="button" accessibilityState={{ expanded: showPaymentHistory }} accessibilityLabel={`${showPaymentHistory ? 'Collapse' : 'Expand'} payment history`}>
              <View style={styles.sectionRow}><WalletCards size={15} color={themeColor("#8FBEFF")} /><View style={{ flex: 1 }}><Text style={styles.section}>Payment requests & history</Text><Text style={styles.sectionHint}>{showPaymentHistory ? `${relatedPayments.length} payment records` : `${pendingRelatedPayments.length} pending request${pendingRelatedPayments.length === 1 ? '' : 's'}`}</Text></View><Text style={styles.showMore}>{showPaymentHistory ? 'Show less' : 'Show all'}</Text></View>
            </AnimatedPressable>
            {(showPaymentHistory ? relatedPayments : pendingRelatedPayments).length ? (showPaymentHistory ? relatedPayments : pendingRelatedPayments).slice(0, historyLimit).map((payment) => (
              <AnimatedPressable key={payment.id} style={styles.row} onPress={() => toggleRow(payment.id)} accessibilityRole="button" accessibilityState={{ expanded: !!expandedRows[payment.id] }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{payment.isAdminAdjustment ? 'Small remainder settled by admin' : `${members.find(m => m.id === payment.fromMemberId)?.displayName || 'Member'} → ${members.find(m => m.id === payment.toMemberId)?.displayName || 'Member'}`}</Text>
                  <Text style={styles.rowSub}>{payment.method} · {payment.isAdminAdjustment ? 'settled' : payment.status} · {new Date(payment.createdAt).toLocaleDateString()}</Text>
                  {!!payment.note && <Text numberOfLines={expandedRows[payment.id] ? undefined : 1} style={styles.paymentNote}>{payment.note}</Text>}
                </View>
                <Text style={styles.amount}>{formatMoney(payment.amount, currency)}</Text>
              </AnimatedPressable>
            )) : <EmptyState icon={<WalletCards size={20} color={themeColor("#5B4FDB")} />} title={showPaymentHistory ? 'No payments between you yet' : 'No pending payment requests'} />}
            {relatedPayments.length > historyLimit && showPaymentHistory && <AnimatedPressable onPress={() => setHistoryLimit(value => value + 20)} style={{ minHeight: 44, justifyContent: 'center' }}><Text style={styles.showMore}>Show more payments</Text></AnimatedPressable>}
            </>}
          />
        </SmartBottomPanel>
        <ZoomableImageModal visible={!!viewedPhoto} uri={viewedPhoto?.uri} title={viewedPhoto?.title} onClose={() => setViewedPhoto(null)} />
        <PaymentModal visible={showPaymentModal} initialRecipientId={member.id} onClose={() => setShowPaymentModal(false)} />
      </GestureHandlerRootView>
    </Modal>
  );
};

const baseStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'transparent' },
  sheet: { zIndex: 2, elevation: 24, height: '88%', backgroundColor: '#0D1529', borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 16, overflow: 'hidden' },
  dragArea: { height: 30, justifyContent: 'center', marginHorizontal: -16 },
  handle: { width: 42, height: 5, borderRadius: 3, backgroundColor: '#9BAAC8', alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.06)' },
  memberRow: { flex: 1, flexDirection: 'row', gap: 10, alignItems: 'center', marginRight: 12 },
  name: { color: '#F5F7FF', fontSize: 17, fontWeight: '700' },
  sub: { color: '#B0BDD7', fontSize: 12, marginTop: 2 },
  scroll: { flex: 1 },
  content: { paddingTop: 14, paddingBottom: 54 },
  statsRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, borderRadius: 8, padding: 12, minHeight: 100 },
  owed: { backgroundColor: '#121B32', borderWidth: 1, borderColor: '#293A5C' },
  owing: { backgroundColor: '#121B32', borderWidth: 1, borderColor: '#293A5C' },
  statLabel: { color: '#DBE3F7', fontSize: 12, marginTop: 8 },
  negative: { color: '#FCA5A5', fontWeight: '600', fontSize: 17, marginTop: 2 },
  positive: { color: '#74D6A3', fontWeight: '600', fontSize: 17, marginTop: 2 },
  payAction: { minHeight: 52, marginTop: 12, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12, backgroundColor: '#4F46C8', flexDirection: 'row', alignItems: 'center', gap: 9 },
  payActionIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  payActionCopy: { flex: 1 },
  payActionTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  payActionSub: { color: '#D9D5FF', fontSize: 12, marginTop: 2 },
  sectionToggle: { borderRadius: 10 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, marginBottom: 8, minHeight: 42, paddingHorizontal: 2 },
  section: { color: '#F5F7FF', fontWeight: '700', fontSize: 15 },
  sectionHint: { color: '#B0BDD7', fontSize: 12, marginTop: 2 },
  showMore: { color: '#C4BCFF', fontSize: 12, fontWeight: '600' },
  moreDue: { color: '#B0BDD7', fontSize: 12, textAlign: 'center', marginTop: 3 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 11, backgroundColor: '#0D1529', borderRadius: 8, marginBottom: 6 },
  rowTitle: { color: '#DBE3F7', fontSize: 13, fontWeight: '700' },
  rowSub: { color: '#B0BDD7', fontSize: 11, marginTop: 3 },
  paymentNote: { color: '#DBE3F7', fontSize: 11, lineHeight: 16, marginTop: 7, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: '#394B70' },
  amount: { color: '#C4BCFF', fontWeight: '600', fontSize: 13, marginTop: 1 },
});
