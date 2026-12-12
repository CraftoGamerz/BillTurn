import { LendingCard } from '../components/LendingCard';
import { useSearchFocus } from '../components/useSearchFocus';
import { createSearchIndex, localDateKey } from '../services/search';
import { formatError } from '../utils/errorHelpers';
import { useAppTheme } from '../theme/useAppTheme';
import { settlementExpenses, paymentCancellationOpen } from '../services/settlementPolicy';
import React, { useMemo, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Alert, KeyboardAvoidingView, Platform, RefreshControl, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { PaymentModal } from '../components/PaymentModal';
import { FadeInView } from '../components/FadeInView';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { EmptyState } from '../components/EmptyState';
import { FilterChips } from '../components/FilterChips';
import { Avatar } from '../components/Avatar';
import { calculatePendingDebtsBetweenMembers } from '../services/waterfallService';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { WalletCards, Check, X, ArrowUpRight, ArrowDownLeft, Search, ChevronDown, ReceiptText, Inbox, ArrowRightLeft } from 'lucide-react-native';
import { Payment } from '../types';
import { formatMoney } from '../utils/money';

const STATUS_FILTERS = ['all', 'pending', 'approved', 'rejected', 'cancelled'] as const;
type StatusFilter = typeof STATUS_FILTERS[number];

interface PaymentCardProps {
  payment: Payment;
  members: any[];
  expenses: any[];
  currency: string;
  currentMember: any;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onCancel: (id: string) => void;
  readOnly?: boolean;
}

const PaymentCard: React.FC<PaymentCardProps> = ({
  payment: p,
  members,
  expenses,
  currency,
  currentMember,
  onApprove,
  onReject,
  onCancel,
  readOnly = false,
}) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const rules = useBillTurnStore(s => s.roomRules);
  const fromM = members.find((m) => m.id === p.fromMemberId);
  const toM = members.find((m) => m.id === p.toMemberId);
  const isRecipient = p.toMemberId === currentMember?.id;
  const isSender = p.fromMemberId === currentMember?.id;
  const isAdminSettlement = p.isAdminAdjustment === true;

  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((value) => !value);

  const statusColor =
    p.status === 'approved' ? themeColor("#74D6A3")
    : p.status === 'rejected' ? themeColor("#FF6B6B")
    : p.status === 'cancelled' ? themeColor("#B0BDD7")
    : themeColor("#E8C57D");
  const statusBg =
    p.status === 'approved'
      ? themeColor("rgba(116, 214, 163, 0.15)")
      : p.status === 'rejected'
      ? themeColor("rgba(255, 107, 107, 0.15)")
      : p.status === 'cancelled'
      ? themeColor("rgba(160, 184, 170, 0.15)")
      : themeColor("rgba(232, 197, 125, 0.15)");

  const expenseTitleById = new Map(expenses.map((e) => [e.id, e.title]));
  const settlementRows = [
    ...(p.offsetAllocations || []).map((alloc) => ({ ...alloc, kind: 'offset' as const })),
    ...(p.allocations || []).map((alloc) => ({ ...alloc, kind: 'payment' as const })),
  ];
  const statusDescription = isAdminSettlement
    ? 'An admin cleared this small remainder as an accounting adjustment. No cash transfer was recorded.'
    : p.status === 'pending'
    ? `Waiting for ${toM?.displayName || 'the recipient'} to confirm this payment request.`
    : p.status === 'approved'
      ? 'Confirmed and applied to the room balance.'
      : p.status === 'rejected'
        ? 'Rejected by the recipient; it was not applied to the room balance.'
        : 'Cancelled by the sender; it was not applied to the room balance.';
  const allocationHeading = isAdminSettlement
    ? 'Balances cleared by this admin settlement'
    : p.status === 'approved'
    ? 'What this payment settled'
    : p.status === 'pending'
      ? 'What this request will settle'
      : 'Proposed settlement (not applied)';

  return (
    <Card>
      <AnimatedPressable
        style={styles.paymentRow}
        onPress={toggle}
        scaleTo={0.99}
        accessibilityRole="button"
        accessibilityLabel={`${open ? 'Hide' : 'View'} payment request details`}
        accessibilityState={{ expanded: open }}
      >
        <View style={styles.paymentIconBox}>
          {isSender ? (
            <ArrowUpRight size={20} color={themeColor("#FF6B6B")} />
          ) : (
            <ArrowDownLeft size={20} color={themeColor("#74D6A3")} />
          )}
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.paymentTitle}>
            {fromM?.displayName || 'Member'} → {toM?.displayName || 'Member'}
          </Text>
          <Text style={styles.paymentMeta}>
            Method: {p.method} • {new Date(p.createdAt).toLocaleDateString()}
          </Text>
        </View>

        <View style={styles.paymentAmountBox}>
          <Text style={styles.paymentAmount}>
            {formatMoney(p.amount, currency)}
          </Text>
          <Badge label={isAdminSettlement ? 'settled' : p.status} color={statusColor} bg={statusBg} />
        </View>

        <View style={styles.expandControl}>
          <Text style={styles.expandLabel}>{open ? 'Hide' : 'Details'}</Text>
          <ChevronDown
            size={16}
            color={themeColor("#C4BCFF")}
            style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
          />
        </View>
      </AnimatedPressable>

      {open && (
        <View style={styles.allocArea}>
          <View style={styles.detailStatusCard}>
            <Text style={[styles.detailStatus, { color: statusColor }]}>{isAdminSettlement ? 'ADMIN SETTLEMENT' : p.status.toUpperCase()}</Text>
            <Text style={styles.detailStatusCopy}>{statusDescription}</Text>
          </View>
          <View style={styles.detailGrid}>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>From</Text><Text style={styles.detailValue}>{fromM?.displayName || 'Member'}</Text></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>To</Text><Text style={styles.detailValue}>{toM?.displayName || 'Member'}</Text></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>{isAdminSettlement ? 'Recorded' : 'Requested'}</Text><Text style={styles.detailValue}>{new Date(p.createdAt).toLocaleString()}</Text></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Method</Text><Text style={styles.detailValue}>{p.method}</Text></View>
            <View style={styles.detailRow}><Text style={styles.detailLabel}>Amount</Text><Text style={styles.detailValueStrong}>{formatMoney(p.amount, currency)}</Text></View>
            {!!p.creditAmount && p.creditAmount > 0 && (
              <View style={styles.detailRow}><Text style={styles.detailLabel}>Pair credit</Text><Text style={styles.detailValueStrong}>{formatMoney(p.creditAmount, currency)}</Text></View>
            )}
            {!!p.note && (
              <View style={styles.detailRow}><Text style={styles.detailLabel}>Note</Text><Text style={styles.detailNote}>{p.note}</Text></View>
            )}
          </View>
          <View style={styles.allocHeader}>
            <ReceiptText size={14} color={themeColor("#A89AFF")} />
            <Text style={styles.allocTitle}>{allocationHeading}</Text>
          </View>
          {settlementRows.length === 0 ? (
            <Text style={styles.allocEmpty}>{p.status === 'pending' ? 'Final allocations are calculated when the recipient accepts. Current dues may change before then.' : p.creditAmount ? 'Recorded as credit owed back to the payer.' : 'See accepted allocations for the applied balance.'}</Text>
          ) : (
            settlementRows.map((alloc, index) => {
              const exp = expenseTitleById.get(alloc.expenseId) || (alloc.expenseId.startsWith('credit_') ? 'Overpayment credit' : undefined);
              const cleared = alloc.remainingExpenseDebt <= 0;
              return (
                <View key={`${alloc.kind}_${alloc.expenseId}_${index}`} style={styles.allocRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.allocName, cleared && styles.allocNameCleared]}>
                      {exp || 'Expense'}
                    </Text>
                    <Text style={styles.allocClearedTag}>{alloc.kind === 'offset' ? 'Set off automatically' : cleared ? 'Cleared' : 'Applied to payment'}</Text>
                  </View>
                  <Text style={styles.allocAmount}>
                    {formatMoney(alloc.allocatedAmount, currency)}
                  </Text>
                </View>
              );
            })
          )}
        </View>
      )}

      {!readOnly && isRecipient && p.status === 'pending' && (
        <View style={styles.actionRow}>
          <Button
            title="Approve"
            onPress={() => onApprove(p.id)}
            icon={<Check size={16} color={themeColor("#FFFFFF")} />}
            style={{ flex: 1, backgroundColor: themeColor("#74D6A3"), height: 38 }}
            textStyle={{ fontSize: 13 }}
          />
          <Button
            title="Reject"
            variant="danger"
            onPress={() => onReject(p.id)}
            icon={<X size={16} color={themeColor("#FFFFFF")} />}
            style={{ flex: 1, height: 38 }}
            textStyle={{ fontSize: 13 }}
          />
        </View>
      )}

      {!readOnly && isSender && paymentCancellationOpen(p, rules) && (
        <View style={styles.actionRow}>
          <Button
            title="Cancel Request"
            variant="outline"
            onPress={() => onCancel(p.id)}
            icon={<X size={16} color={themeColor("#FF8A8A")} />}
            style={{ flex: 1, height: 38 }}
            textStyle={{ fontSize: 13, color: themeColor("#FF8A8A") }}
          />
        </View>
      )}
    </Card>
  );
};

export const PaymentsScreen: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const currentMember = useBillTurnStore((state) => state.currentMember);
  const members = useBillTurnStore((state) => state.members);
  const payments = useBillTurnStore((state) => state.payments);
  const expenses = useBillTurnStore((state) => state.expenses);
  const seasons = useBillTurnStore((state) => state.seasons);
  const currentRoom = useBillTurnStore((state) => state.currentRoom);
  const viewingSeasonId = useBillTurnStore((state) => state.viewingSeasonId);
  const approvePayment = useBillTurnStore((state) => state.approvePayment);
  const rejectPayment = useBillTurnStore((state) => state.rejectPayment);
  const cancelPayment = useBillTurnStore((state) => state.cancelPayment);

  const currency = currentRoom?.currency || '₹';
  const displayedSeasonId = viewingSeasonId || currentRoom?.activeSeasonId;
  const isViewingDefault = displayedSeasonId === currentRoom?.activeSeasonId;
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentRecipientId, setPaymentRecipientId] = useState<string | null>(null);
  const [settlementMode, setSettlementMode] = useState<'owe' | 'owed' | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchFocused, setSearchFocused] = useState(false);
  const {height:viewportHeight} = useWindowDimensions();
  const searchScroll = useRef<any>(null);
  const searchFocus = useSearchFocus(searchScroll);
  const [refreshing, setRefreshing] = useState(false);
  const refreshRoomData = useBillTurnStore(s => s.refreshRoomData);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await refreshRoomData(); } catch { Alert.alert('Cannot refresh', 'Check your connection. Cached history remains available.'); } finally { setRefreshing(false); }
  }, [refreshRoomData]);

  const activeSeasonStart = seasons.find((season) => season.id === displayedSeasonId)?.startDate || 0;
  const sessionPayments = useMemo(() => payments.filter((payment) => (isViewingDefault && payment.status === 'pending') || payment.seasonId === displayedSeasonId || (!payment.seasonId && isViewingDefault && payment.createdAt >= activeSeasonStart)), [payments, displayedSeasonId, isViewingDefault, activeSeasonStart]);
  const approvedPayments = useMemo(() => payments.filter((p) => p.status === 'approved'), [payments]);
  const sessionExpenses = useMemo(() => settlementExpenses(expenses), [expenses]);

  const { iOwe, theyOweMe } = useMemo(() => {
    let owe = 0;
    let owed = 0;
    if (!currentMember) return { iOwe: 0, theyOweMe: 0 };
    members.forEach((m) => {
      if (m.id === currentMember.id) return;
      const outgoing = calculatePendingDebtsBetweenMembers(sessionExpenses, approvedPayments, currentMember.id, m.id).reduce((s, d) => s + d.pendingAmount, 0);
      const incoming = calculatePendingDebtsBetweenMembers(sessionExpenses, approvedPayments, m.id, currentMember.id).reduce((s, d) => s + d.pendingAmount, 0);
      const pairNet = Math.round((outgoing - incoming) * 100) / 100;
      if (pairNet > 0) owe += pairNet;
      else owed += Math.abs(pairNet);
    });
    return { iOwe: Math.round(owe * 100) / 100, theyOweMe: Math.round(owed * 100) / 100 };
  }, [sessionExpenses, approvedPayments, members, currentMember]);

  const pendingCount = sessionPayments.filter((p) => p.status === 'pending').length;
  const approvedTotal = sessionPayments.filter(p => p.status === 'approved').reduce((s, p) => s + p.amount, 0);
  const netPosition = Math.round((theyOweMe - iOwe) * 100) / 100;
  const pulse = useMemo(() => {
    if (pendingCount > 0) return {
      action: 'pending' as const,
      label: 'Review pending requests',
      detail: `${pendingCount} request${pendingCount === 1 ? '' : 's'} need a decision.`,
    };
    if (netPosition < 0) return {
      action: 'owe' as const,
      label: 'Settle an outstanding due',
      detail: 'A roommate is waiting for your next payment.',
    };
    if (netPosition > 0) return {
      action: 'owed' as const,
      label: 'Request repayment',
      detail: 'You have a positive balance to collect.',
    };
    return {
      action: null,
      label: 'All settled',
      detail: 'No outstanding direction needs your attention.',
    };
  }, [pendingCount, netPosition]);
  const settlementContacts = useMemo(() => {
    if (!currentMember) return [] as Array<{ member: any; net: number }>;
    return members
      .filter((member) => member.isActive && member.id !== currentMember.id)
      .map((member) => {
        const outgoing = calculatePendingDebtsBetweenMembers(sessionExpenses, approvedPayments, currentMember.id, member.id).reduce((sum, debt) => sum + debt.pendingAmount, 0);
        const incoming = calculatePendingDebtsBetweenMembers(sessionExpenses, approvedPayments, member.id, currentMember.id).reduce((sum, debt) => sum + debt.pendingAmount, 0);
        return { member, net: Math.round((outgoing - incoming) * 100) / 100 };
      })
      .filter((entry) => entry.net !== 0);
  }, [approvedPayments, currentMember, members, sessionExpenses]);
  const visibleSettlementContacts = settlementMode === 'owe'
    ? settlementContacts.filter((entry) => entry.net > 0)
    : settlementContacts.filter((entry) => entry.net < 0);

  const openPaymentFor = (memberId: string) => {
    setPaymentRecipientId(memberId);
    setShowPaymentModal(true);
  };

  const handlePulseAction = () => {
    if (pulse.action === 'pending') {
      setSettlementMode(null);
      setQuery('');
      setStatusFilter('pending');
    } else if (pulse.action === 'owe' || pulse.action === 'owed') {
      setStatusFilter('all');
      setQuery('');
      setSettlementMode(pulse.action);
    }
  };

  const searchPayments = useMemo(()=>{
    const memberNames = new Map(members.map(member=>[member.id,member.displayName]));
    const expenseTitles = new Map(expenses.map(expense=>[expense.id,expense.title]));
    return createSearchIndex(sessionPayments,p=>[
      memberNames.get(p.fromMemberId)||'',memberNames.get(p.toMemberId)||'',
      p.method,p.note||'',p.status,p.amount.toFixed(2),localDateKey(p.createdAt),new Date(p.createdAt).toLocaleDateString(),
      ...p.allocations.map(a=>expenseTitles.get(a.expenseId)||''),
    ]);
  },[sessionPayments,members,expenses]);
  const filteredPayments = useMemo(()=>searchPayments(query).filter(p=>statusFilter==='all'||p.status===statusFilter),[searchPayments,query,statusFilter]);

  const handleApprove = async (id: string) => {
    try { await approvePayment(id); } catch (e: any) { Alert.alert('Cannot approve payment', formatError(e)); }
  };

  const handleReject = async (id: string) => {
    try { await rejectPayment(id); } catch (e: any) { Alert.alert('Cannot reject payment', formatError(e)); }
  };

  const handleCancel = (id: string) =>
    Alert.alert('Cancel this payment?', 'The request will be marked cancelled for everyone in the room and the amount freed up again.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Cancel request', style: 'destructive', onPress: async () => {
        try { await cancelPayment(id); } catch (e: any) { Alert.alert('Cannot cancel payment', formatError(e)); }
      } },
    ]);

  return (
    <View style={styles.container}>
      <View style={styles.flex}>
      <View ref={searchFocus.viewport} collapsable={false} style={{flex:1}}><KeyboardAwareScrollView ref={searchScroll} onScroll={searchFocus.onScroll} scrollEventThrottle={16} enableOnAndroid={true} extraScrollHeight={Platform.OS === 'ios' ? 40 : 60} enableAutomaticScroll={!searchFocused} style={styles.scroll} contentContainerStyle={[styles.content, searchFocused && {paddingBottom:Math.max(260,viewportHeight*0.45)}]} keyboardShouldPersistTaps="always" keyboardDismissMode="on-drag" nestedScrollEnabled decelerationRate="normal" showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={themeColor("#5B4FDB")} />}>
        <Text accessibilityRole="header" style={styles.pageTitle}>Payments</Text>
        <Text style={styles.pageSub}>Balances cover all cycles. History shows the selected cycle and earlier open requests.</Text>

        {/* Summary strip */}
        <View style={styles.summaryRow}>
          <AnimatedPressable style={[styles.summaryBox, settlementMode === 'owe' && styles.summarySelected]} onPress={() => setSettlementMode((mode) => mode === 'owe' ? null : 'owe')} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Show people you need to pay">
            <Text style={styles.summaryLabel}>You owe</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.summaryValue, { color: themeColor("#FCA5A5") }]}>{currency}{iOwe.toFixed(2)}</Text>
          </AnimatedPressable>
          <AnimatedPressable style={[styles.summaryBox, settlementMode === 'owed' && styles.summarySelected]} onPress={() => setSettlementMode((mode) => mode === 'owed' ? null : 'owed')} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Show people who need to pay you">
            <Text style={styles.summaryLabel}>You are owed</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.summaryValue, { color: themeColor("#74D6A3") }]}>{currency}{theyOweMe.toFixed(2)}</Text>
          </AnimatedPressable>
        </View>
        {settlementMode && <View style={styles.settlementPanel}>
          <Text style={styles.settlementTitle}>{settlementMode === 'owe' ? 'Pay these roommates' : 'Collect from these roommates'}</Text>
          {visibleSettlementContacts.length ? visibleSettlementContacts.map(({ member, net }) => <AnimatedPressable key={member.id} style={styles.settlementContact} onPress={() => openPaymentFor(member.id)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`Pay ${member.displayName}`}><Avatar size={30} uri={member.avatarUrl} name={member.displayName} /><Text style={styles.settlementName} numberOfLines={1}>{member.displayName}</Text><Text style={[styles.settlementAmount, settlementMode === 'owed' && styles.settlementAmountPositive]}>{formatMoney(Math.abs(net), currency)}</Text></AnimatedPressable>) : <Text style={styles.settlementEmpty}>Everyone is settled in this direction.</Text>}
        </View>}
        <View style={styles.summaryMetaRow}>
          <Badge label={pendingCount === 0 ? 'No pending requests' : `${pendingCount} pending`} color={themeColor("#E8C57D")} />
          <Text style={styles.summaryMetaText}>Approved total: {currency}{approvedTotal.toFixed(2)}</Text>
        </View>

        <View style={styles.pulseCard}>
          <View style={styles.pulseHeader}>
            <View style={styles.pulseIcon}><ArrowRightLeft size={16} color={themeColor("#C4BCFF")} /></View>
            <View style={styles.pulseCopy}>
              <Text style={styles.pulseDetail}>{pulse.detail}</Text>
            </View>
            <View style={styles.pulsePosition}>
              <Text style={[styles.pulseAmount, { color: netPosition > 0 ? themeColor("#74D6A3") : netPosition < 0 ? themeColor("#FCA5A5") : themeColor("#C4BCFF") }]}>
                {netPosition === 0 ? 'Balanced' : `${currency}${Math.abs(netPosition).toFixed(2)}`}
              </Text>
              <Text style={styles.pulsePositionLabel}>{netPosition > 0 ? 'net to collect' : netPosition < 0 ? 'net to settle' : 'net position'}</Text>
            </View>
          </View>
          {pulse.action && <AnimatedPressable style={styles.pulseAction} onPress={handlePulseAction} scaleTo={0.96} accessibilityRole="button" accessibilityLabel={pulse.label}>
            <Text style={styles.pulseActionText}>{pulse.label}</Text>
            <ArrowUpRight size={15} color={themeColor("#FFFFFF")} />
          </AnimatedPressable>}
        </View>

        <Button
          title={isViewingDefault ? 'Add payment' : 'View-only session · switch to default to pay'}
          onPress={() => openPaymentFor('')}
          disabled={!isViewingDefault}
          icon={<WalletCards size={18} color={themeColor("#FFFFFF")} />}
          style={styles.addBtn}
        />

        <LendingCard />

        {/* Search + status filter */}
        <View ref={searchFocus.anchor} collapsable={false} style={[styles.searchRow, searchFocused && styles.searchRowFocused]}>
          <Search size={18} color={searchFocused ? themeColor("#A89AFF") : themeColor("#B0BDD7")} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search people, payments or expenses…"
            accessibilityLabel="Search payments"
            maxLength={160}
            autoCorrect={false}
            placeholderTextColor={themeColor("#9BAAC8")}
            value={query}
            onChangeText={setQuery}
            selectionColor={themeColor("#5B4FDB")}
            onFocus={() => {setSearchFocused(true);searchFocus.onFocus();}}
            onBlur={() => {setSearchFocused(false);searchFocus.onBlur();}}
          />
          {query.length > 0 && (
            <AnimatedPressable onPress={() => setQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} scaleTo={0.8}>
              <X size={16} color={themeColor("#9BAAC8")} />
            </AnimatedPressable>
          )}
        </View>
        <FilterChips
          options={STATUS_FILTERS.map((s) => ({ key: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))}
          value={statusFilter}
          onChange={(k) => setStatusFilter(k as StatusFilter)}
        />

        <Text style={styles.sectionHeader}>History and approvals</Text>
        {filteredPayments.length === 0 ? (
          <EmptyState
            icon={<Inbox size={24} color={themeColor("#5B4FDB")} />}
            title={query.trim() || statusFilter !== 'all' ? 'No payments match your filters' : 'No payments yet'}
            subtitle={
              query.trim() || statusFilter !== 'all'
                ? 'Try clearing the search or switching status filter.'
                : 'Send your first payment request to a roommate to get started.'
            }
          />
        ) : (
          filteredPayments.map((p, index) => (
            <FadeInView key={p.id} delay={Math.min(index, 8) * 60} duration={300}>
              <PaymentCard
                payment={p}
                members={members}
                expenses={expenses}
                currency={currency}
                currentMember={currentMember}
                onApprove={handleApprove}
                onReject={handleReject}
                onCancel={handleCancel}
                readOnly={!isViewingDefault}
              />
            </FadeInView>
          ))
        )}
        <View style={{ height: 16 }} />
      </KeyboardAwareScrollView></View>
      </View>
      <PaymentModal
        visible={showPaymentModal}
        initialRecipientId={paymentRecipientId}
        onClose={() => { setShowPaymentModal(false); setPaymentRecipientId(null); }}
      />
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#080D1C' },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 16, paddingBottom: 96 },
  pageTitle: { color: '#F5F7FF', fontSize: 26, letterSpacing: -0.5, lineHeight: 32, fontWeight: '700' },
  pageSub: { color: '#B0BDD7', fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: 14, maxWidth: 680 },
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  summarySelected: { borderColor: '#A89AFF', backgroundColor: '#1B2743' },
  summaryBox: { backgroundColor: '#121B32', borderColor: '#293A5C', flex: 1, borderRadius: 10, borderWidth: 1, padding: 14 },
  summaryLabel: { color: '#DBE3F7', fontSize: 12, fontWeight: '600' },
  summaryValue: { fontSize: 22, fontWeight: '600', marginTop: 2 },
  summaryMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  summaryMetaText: { color: '#B0BDD7', fontSize: 12 },
  pulseCard: { marginBottom: 14, paddingVertical: 12, borderTopWidth: 1, borderColor: '#293A5C' },
  pulseHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  pulseIcon: { width: 22, alignItems: 'center' },
  pulseCopy: { flex: 1 },
  pulseDetail: { color: '#B0BDD7', fontSize: 13, lineHeight: 18, marginTop: 3 },
  pulsePosition: { alignItems: 'flex-end', maxWidth: 112 },
  pulseAmount: { fontSize: 15, fontWeight: '700' },
  pulsePositionLabel: { color: '#9BAAC8', fontSize: 11, marginTop: 2, textAlign: 'right' },
  pulseAction: { minHeight: 40, marginTop: 10, paddingHorizontal: 12, borderRadius: 11, backgroundColor: '#4F46C8', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pulseActionText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  settlementPanel: { marginTop: -2, marginBottom: 10, padding: 10, borderRadius: 10, backgroundColor: '#080D1C', borderWidth: 1, borderColor: '#293A5C' },
  settlementTitle: { color: '#DBE3F7', fontSize: 12, fontWeight: '600', marginBottom: 6 },
  settlementContact: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#1B2743' },
  settlementName: { flex: 1, color: '#DBE3F7', fontSize: 13, fontWeight: '700' },
  settlementAmount: { color: '#FCA5A5', fontSize: 13, fontWeight: '700' },
  settlementAmountPositive: { color: '#74D6A3' },
  settlementEmpty: { color: '#B0BDD7', fontSize: 12, paddingVertical: 6 },
  addBtn: { backgroundColor: '#5B4FDB', borderRadius: 23 },
  searchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#121B32', marginTop: 14, marginBottom: 8, borderRadius: 10, paddingHorizontal: 12, height: 48, borderWidth: 1, borderColor: '#293A5C', gap: 8 },
  searchRowFocused: { borderColor: '#5B4FDB', backgroundColor: '#121B32' },
  searchInput: { flex: 1, color: '#F5F7FF', fontSize: 15, height: '100%' },
  sectionHeader: { color: '#F5F7FF', fontSize: 16, fontWeight: '700', marginTop: 4, marginBottom: 10 },
  paymentRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  paymentIconBox: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#0D1529', alignItems: 'center', justifyContent: 'center' },
  paymentTitle: { color: '#F5F7FF', fontSize: 14, fontWeight: '700' },
  paymentMeta: { color: '#B0BDD7', fontSize: 11, marginTop: 2 },
  paymentAmountBox: { alignItems: 'flex-end', minWidth: 84 },
  paymentAmount: { color: '#DBE3F7', fontSize: 15, fontWeight: '600', marginBottom: 4 },
  expandControl: { width: 48, minHeight: 34, alignItems: 'center', justifyContent: 'center', gap: 1 },
  expandLabel: { color: '#C4BCFF', fontSize: 9, fontWeight: '600' },
  allocArea: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#293A5C' },
  detailStatusCard: { borderRadius: 10, padding: 10, marginBottom: 9, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C' },
  detailStatus: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  detailStatusCopy: { color: '#B0BDD7', fontSize: 11, lineHeight: 16, marginTop: 3 },
  detailGrid: { marginBottom: 11 },
  detailRow: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: '#1B2743' },
  detailLabel: { color: '#B0BDD7', fontSize: 11, fontWeight: '600' },
  detailValue: { flex: 1, color: '#DBE3F7', fontSize: 11, fontWeight: '700', textAlign: 'right' },
  detailValueStrong: { flex: 1, color: '#C4BCFF', fontSize: 12, fontWeight: '700', textAlign: 'right' },
  detailNote: { flex: 1, color: '#DBE3F7', fontSize: 12, lineHeight: 17, textAlign: 'right' },
  allocHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  allocTitle: { color: '#DBE3F7', fontSize: 12, fontWeight: '700' },
  allocRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0D1529', padding: 8, borderRadius: 8, marginBottom: 4, gap: 8 },
  allocName: { color: '#DBE3F7', fontSize: 12, fontWeight: '600' },
  allocNameCleared: { color: '#9BAAC8', textDecorationLine: 'line-through' },
  allocClearedTag: { color: '#74D6A3', fontSize: 10, fontWeight: '700', marginTop: 1 },
  allocAmount: { color: '#C4BCFF', fontSize: 13, fontWeight: '700' },
  allocEmpty: { color: '#9BAAC8', fontSize: 12, fontStyle: 'italic' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#293A5C' },
});
