import { formatError } from '../utils/errorHelpers';
import { PanelBackdrop, usePanelBackdrop, SmartBottomPanel, PanelScrollView } from './SmartBottomPanel';
import { useAppTheme } from '../theme/useAppTheme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firestoreModule } from '../services/firebase';
import { settlementExpenses } from '../services/settlementPolicy';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Modal, ScrollView, TextInput, KeyboardAvoidingView, Keyboard, Pressable, Alert, Platform } from 'react-native';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { calculatePendingDebtsBetweenMembers, allocateWaterfallPayment, calculatePairPaymentAmounts } from '../services/waterfallService';
import { Button } from './Button';
import { Avatar } from './Avatar';
import { AnimatedPressable } from './AnimatedPressable';
import { X, ChevronDown, CheckCircle2, WalletCards, ArrowDownRight } from 'lucide-react-native';
import { formatMoney } from '../utils/money';

interface PaymentModalProps {
  visible: boolean;
  onClose: () => void;
  initialRecipientId?: string | null;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({ visible, onClose, initialRecipientId }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);
  const panelProgress = usePanelBackdrop();

  const financialReady=useBillTurnStore(s=>s.financialReady);
  const currentMember = useBillTurnStore((state) => state.currentMember);
  const members = useBillTurnStore((state) => state.members);
  const expenses = useBillTurnStore((state) => state.expenses);
  const payments = useBillTurnStore((state) => state.payments);
  const seasons = useBillTurnStore((state) => state.seasons);
  const currentRoom = useBillTurnStore((state) => state.currentRoom);
  const createPayment = useBillTurnStore((state) => state.createPayment);
  const approvePayment = useBillTurnStore((state) => state.approvePayment);
  const rejectPayment = useBillTurnStore((state) => state.rejectPayment);

  const currency = currentRoom?.currency || '₹';
  const activeSeasonId = currentRoom?.activeSeasonId;
  const activeSeasonStart = seasons.find((season) => season.id === activeSeasonId)?.startDate || 0;
  const sessionExpenses = useMemo(() => settlementExpenses(expenses), [expenses]);
  const sessionPayments = payments;
  const otherMembers = useMemo(
    () => members.filter((m) => m.id !== currentMember?.id && m.isActive),
    [members, currentMember]
  );

  const [recipientId, setRecipientId] = useState<string>('');
  const [showRecipientList, setShowRecipientList] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<string | null>(null);
  const [processingPaymentId, setProcessingPaymentId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const didInitializeOpen = useRef(false);
  const savingRef = useRef(false);
  const requestRef = useRef('');
  const restoredRef = useRef(false);
  const [showDueSources, setShowDueSources] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const draftKey = `billturn:payment-request:${currentRoom?.id}:${currentMember?.id}`;
  const openScope = useRef('');
  const close = () => { if (!savingRef.current) onClose(); };

  useEffect(() => {
    if (!visible) {
      didInitializeOpen.current = false;
      openScope.current = '';
      return;
    }
    if(openScope.current!==draftKey) didInitializeOpen.current=false;
    if (!didInitializeOpen.current && otherMembers.length > 0) {
      const preferredRecipient = otherMembers.some((member) => member.id === initialRecipientId)
        ? initialRecipientId
        : otherMembers[0]?.id || '';
      setRecipientId(preferredRecipient || '');
      setShowRecipientList(false);
      setShowDueSources(false);
      setMethod(null);
      setNote('');
      setIsSubmitting(false);
      Keyboard.dismiss();
      didInitializeOpen.current = true;
      setDraftReady(false);
      openScope.current = draftKey;
      requestRef.current = '';
      restoredRef.current = false;
      void AsyncStorage.getItem(draftKey).then(raw => {
        if (!didInitializeOpen.current || openScope.current!==draftKey) return;
        if (raw) {
          const draft = JSON.parse(raw);
          if (typeof draft.requestId !== 'string' || !draft.requestId.startsWith(`${currentMember?.id}__`) || typeof draft.recipientId !== 'string' || typeof draft.amountInput !== 'string' || typeof draft.method !== 'string' || (draft.note !== undefined && typeof draft.note !== 'string')) throw new Error('Invalid saved request.');
          restoredRef.current = true; requestRef.current = draft.requestId;
          setRecipientId(draft.recipientId); setAmountInput(draft.amountInput); setMethod(draft.method); setNote(draft.note || '');
        }
        setDraftReady(true);
      }).catch(() => {if(openScope.current===draftKey) Alert.alert('Cannot restore payment', 'Close this panel and retry. Saving is blocked to prevent a duplicate request.');});
    }
  }, [visible, otherMembers, initialRecipientId,draftKey]);

  const approvedPayments = useMemo(() => sessionPayments.filter(p => p.status === 'approved'), [sessionPayments]);
  const recipient = members.find((m) => m.id === recipientId);
  const incomingPending = useMemo(() => !currentMember || !recipientId ? [] : sessionPayments.filter((payment) =>
    payment.status === 'pending'
    && payment.fromMemberId === recipientId
    && payment.toMemberId === currentMember.id
  ), [sessionPayments, recipientId, currentMember]);

  // What I owe them (itemized, oldest first) and what they owe me.
  const iOweThemDebts = useMemo(() => {
    if (!visible || !currentMember || !recipientId) return [];
    return calculatePendingDebtsBetweenMembers(sessionExpenses, approvedPayments, currentMember.id, recipientId);
  }, [sessionExpenses, approvedPayments, currentMember, recipientId, visible]);

  const theyOweMeDebts = useMemo(() => {
    if (!visible || !currentMember || !recipientId) return [];
    return calculatePendingDebtsBetweenMembers(sessionExpenses, approvedPayments, recipientId, currentMember.id);
  }, [sessionExpenses, approvedPayments, currentMember, recipientId, visible]);

  const iOweThem = iOweThemDebts.reduce((s, d) => s + d.pendingAmount, 0);
  const theyOweMe = theyOweMeDebts.reduce((s, d) => s + d.pendingAmount, 0);
  const net = Math.round((iOweThem - theyOweMe) * 100) / 100;
  const rawAmount = Number(amountInput.replace(',', '.'));
  const parsedAmount = Number.isFinite(rawAmount) && rawAmount > 0 && rawAmount <= 10000000 ? Math.round(rawAmount * 100) / 100 : 0;

  // Both directions are set off before any money changes hands. This keeps a
  // pair with opposing food debts from showing two misleading amounts to pay.
  const settlement = useMemo(
    () => calculatePairPaymentAmounts(iOweThem, theyOweMe, parsedAmount),
    [iOweThem, parsedAmount, theyOweMe]
  );
  const { automaticOffset, directDebtAfterOffset, creditAmount: projectedCredit } = settlement;

  // On recipient change pre-fill only the net amount. An outgoing payment is
  // still permitted when they owe you, so a real overpayment can be recorded
  // as a smaller credit after their oldest items are cleared first.
  useEffect(() => {
    if (restoredRef.current) { restoredRef.current = false; return; }
    if (visible && net > 0) {
      setAmountInput(net.toFixed(2));
    } else if (visible) {
      setAmountInput('');
    }
  }, [recipientId, visible]);

  const waterfall = useMemo(
    () => allocateWaterfallPayment(iOweThemDebts, automaticOffset + parsedAmount),
    [iOweThemDebts, automaticOffset, parsedAmount]
  );
  const previewByExpense = useMemo(() => new Map(waterfall.allocations.map(row=>[row.expenseId,row])),[waterfall.allocations]);
  const affectedDebts = useMemo(() => iOweThemDebts.filter(debt=>(previewByExpense.get(debt.expenseId)?.allocatedAmount??0)>0),[iOweThemDebts,previewByExpense]);
  const totalLeftToPay = Math.max(0, Math.round((directDebtAfterOffset - parsedAmount) * 100) / 100);
  const startFreshRequest = async () => {
    if (savingRef.current) return;
    try{await AsyncStorage.removeItem(draftKey);requestRef.current = ''; setNote(''); setAmountInput(''); setDraftReady(true);}
    catch{Alert.alert('Could not reset payment','Your saved request is still available. Please try again.');}
  };
  const canSubmit = !!recipient?.isActive && recipient.id!==currentMember?.id && parsedAmount > 0 && !!method && !isSubmitting && draftReady && openScope.current===draftKey;

  const handleSubmit = async () => {
    if (!canSubmit || savingRef.current) return;
    savingRef.current = true;
    try {
      setIsSubmitting(true);
      if (!requestRef.current) requestRef.current = `${currentMember!.id}__${firestoreModule!().collection('paymentIds').doc().id}`;
      await AsyncStorage.setItem(draftKey, JSON.stringify({ requestId: requestRef.current, recipientId, amountInput, method, note }));
      if(useBillTurnStore.getState().currentMember?.id!==currentMember?.id) throw new Error('Your account changed. Reopen Payments.');
      await createPayment(recipientId, parsedAmount, method || 'Cash', note, requestRef.current);
      await AsyncStorage.removeItem(draftKey).catch(() => {});
      onClose();
    } catch (e: any) {
      Alert.alert('Payment failed', formatError(e));
    } finally {
      setIsSubmitting(false); savingRef.current = false;
    }
  };

  const resolveIncomingPayment = async (paymentId: string, action: 'approve' | 'reject') => {
    try {
      setProcessingPaymentId(paymentId);
      if (action === 'approve') await approvePayment(paymentId);
      else await rejectPayment(paymentId);
    } catch (error: any) {
      Alert.alert(`Cannot ${action} payment`, formatError(error));
    } finally {
      setProcessingPaymentId(null);
    }
  };

  return (
    <Modal visible={visible && financialReady} animationType="none" transparent hardwareAccelerated onRequestClose={close}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => { Keyboard.dismiss(); close(); }} />
        <PanelBackdrop progress={panelProgress} />
        <SmartBottomPanel progress={panelProgress} visible={visible} onClose={close} disabled={isSubmitting} style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <WalletCards size={18} color={themeColor("#A89AFF")} />
              <Text style={styles.modalTitle}>Add payment</Text>
            </View>
            <AnimatedPressable onPress={close} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} scaleTo={0.85} accessibilityRole="button" accessibilityLabel="Close add payment">
              <X size={20} color={themeColor("#B0BDD7")} />
            </AnimatedPressable>
          </View>

          <PanelScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="always" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} nestedScrollEnabled decelerationRate="normal">
            {(!draftReady || !!requestRef.current) && <AnimatedPressable disabled={isSubmitting} style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => Alert.alert('Start a separate request?', 'An earlier request may already exist in payment history. This does not cancel it. Check history before making another payment.', [{ text: 'Keep retrying this request', style: 'cancel' }, { text: 'New request', onPress: () => { void startFreshRequest().catch(() => Alert.alert('Cannot reset', 'Local storage is unavailable. Please retry.')); } }])}><Text style={{ color: themeColor("#E8C57D") }}>Retrying saved request · start a separate request</Text></AnimatedPressable>}
            <Text style={styles.label}>Paying To</Text>
            <AnimatedPressable
              style={styles.recipientSelector}
              onPress={() => setShowRecipientList(!showRecipientList)}
              scaleTo={0.98}
            >
              {recipient ? (
                <>
                  <Avatar size={30} uri={recipient.avatarUrl} name={recipient.displayName} />
                  <Text style={styles.recipientName}>{recipient.displayName}</Text>
                </>
              ) : (
                <Text style={styles.recipientPlaceholder}>No roommates available</Text>
              )}
              <ChevronDown size={18} color={themeColor("#B0BDD7")} />
            </AnimatedPressable>

            {showRecipientList && (
              <PanelScrollView style={styles.recipientList} nestedScrollEnabled showsVerticalScrollIndicator keyboardShouldPersistTaps="handled">
                {otherMembers.length === 0 ? (
                  <Text style={styles.emptySmall}>No other active roommates in this room.</Text>
                ) : (
                  otherMembers.map((m) => {
                    const active = m.id === recipientId;
                    return (
                      <AnimatedPressable
                        key={m.id}
                        style={[styles.recipientRow, active && styles.recipientRowActive]}
                        onPress={() => {
                          setRecipientId(m.id);
                          setShowRecipientList(false);
                          setShowDueSources(false);
                        }}
                        scaleTo={0.97}
                      >
                        <Avatar size={30} uri={m.avatarUrl} name={m.displayName} />
                        <Text style={styles.recipientName}>{m.displayName}</Text>
                        {active && <CheckCircle2 size={16} color={themeColor("#74D6A3")} />}
                      </AnimatedPressable>
                    );
                  })
                )}
              </PanelScrollView>
            )}

            <View style={styles.netBox}>
              {net > 0 ? (
                <>
                  <Text style={styles.netLabel}>Suggested payment to {recipient?.displayName || 'them'}</Text>
                  <Text style={styles.netAmount}>{formatMoney(net, currency)}</Text>
                  <Text style={styles.netSub}>Mutual balances are already included in this amount.</Text>
                </>
              ) : net < 0 ? (
                <>
                  <Text style={styles.netLabel}>No payment is due from you</Text>
                  <Text style={[styles.netAmount, styles.netPositive]}>
                    They owe {formatMoney(Math.abs(net), currency)}
                  </Text>
                  <Text style={styles.netSub}>You may still pay them; any extra becomes credit after approval.</Text>
                </>
              ) : (
                <>
                  <Text style={styles.netLabel}>All settled</Text>
                  <Text style={[styles.netAmount, styles.netPositive]}>{formatMoney(0, currency)}</Text>
                  <Text style={styles.netSub}>Nothing owed between you two.</Text>
                </>
              )}
            </View>

            {recipient && iOweThemDebts.length + theyOweMeDebts.length > 0 && <>
              <AnimatedPressable style={styles.debtRow} accessibilityRole="button" accessibilityState={{expanded:showDueSources}} onPress={() => setShowDueSources(v => !v)}>
                <Text style={[styles.debtTitle,{flex:1}]}>What makes up this balance?</Text>
                <ChevronDown size={16} color={themeColor("#C4BCFF")} style={{transform:[{rotate:showDueSources?'180deg':'0deg'}]}} />
              </AnimatedPressable>
              {showDueSources && <PanelScrollView style={styles.boundedDebtList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                {[{label:'You owe',rows:iOweThemDebts},{label:'They owe you',rows:theyOweMeDebts}].map(group => group.rows.length > 0 && <View key={group.label}>
                  <Text style={styles.label}>{group.label}</Text>
                  {group.rows.map((debt,index) => <View key={`${debt.expenseId}-${index}`} style={styles.debtRow}><View style={{flex:1}}>
                    <Text style={styles.debtTitle}>{debt.expenseTitle}</Text>
                    <Text style={styles.debtMeta}>{[new Date(debt.date).toLocaleDateString(),debt.description].filter(Boolean).join(' · ')}</Text>
                  </View><Text style={styles.remainingText}>{formatMoney(debt.pendingAmount,currency)}</Text></View>)}
                </View>)}
              </PanelScrollView>}
            </>}

            {incomingPending.length > 0 && (
              <View style={styles.pendingSection}>
                <Text style={styles.pendingTitle}>Waiting for your confirmation</Text>
                <Text style={styles.pendingSub}>{recipient?.displayName || 'This member'} has sent {incomingPending.length === 1 ? 'a payment' : `${incomingPending.length} payments`} to you.</Text>
                <PanelScrollView style={styles.boundedList} nestedScrollEnabled showsVerticalScrollIndicator>
                {incomingPending.map((payment) => (
                  <View key={payment.id} style={styles.pendingCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pendingAmount}>{formatMoney(payment.amount, currency)}</Text>
                      <Text style={styles.pendingMeta}>{payment.method} · {new Date(payment.createdAt).toLocaleDateString()}</Text>
                      {!!payment.note && <Text style={styles.pendingNote}>{payment.note}</Text>}
                    </View>
                    <View style={styles.pendingActions}>
                      <AnimatedPressable disabled={processingPaymentId === payment.id} style={[styles.approveButton, processingPaymentId === payment.id && styles.actionDisabled]} onPress={() => resolveIncomingPayment(payment.id, 'approve')} scaleTo={0.92}><CheckCircle2 size={16} color={themeColor("#FFFFFF")} /></AnimatedPressable>
                      <AnimatedPressable disabled={processingPaymentId === payment.id} style={[styles.rejectButton, processingPaymentId === payment.id && styles.actionDisabled]} onPress={() => resolveIncomingPayment(payment.id, 'reject')} scaleTo={0.92}><X size={16} color={themeColor("#FFFFFF")} /></AnimatedPressable>
                    </View>
                  </View>
                ))}
                </PanelScrollView>
              </View>
            )}

            {recipient && (
              <>
                {iOweThem > 0 && <>
                <Text style={styles.label}>This payment applies to</Text>
                <Text style={styles.dynamicListHint}>Preview: oldest dues first, including mutual set-off. Cash clears after approval.</Text>
                {affectedDebts.length === 0 ? (
                  <Text style={styles.emptySmall}>Enter an amount to preview which due items will be cut off.</Text>
                ) : (
                  <PanelScrollView style={styles.boundedDebtList} nestedScrollEnabled showsVerticalScrollIndicator keyboardShouldPersistTaps="handled">
                  {affectedDebts.map((debt) => {
                    const alloc = previewByExpense.get(debt.expenseId);
                    const remaining = alloc ? alloc.remainingExpenseDebt : debt.pendingAmount;
                    const cleared = alloc ? remaining <= 0 : false;

                    return (
                      <View key={debt.expenseId} style={[styles.debtRow, cleared && styles.debtRowCleared]}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.debtTitle, cleared && styles.debtTitleCleared]}>
                            {debt.expenseTitle}
                          </Text>
                          <Text style={styles.debtMeta}>
                            {new Date(debt.date).toLocaleDateString()}{debt.sourceSeasonId && debt.sourceSeasonId !== activeSeasonId ? ' · Carried forward' : ''} • owed {formatMoney(debt.pendingAmount, currency)}
                          </Text>
                        </View>
                        {cleared ? (
                          <View style={styles.clearedBadge}>
                            <CheckCircle2 size={13} color={themeColor("#74D6A3")} />
                            <Text style={styles.clearedText}>Will clear</Text>
                          </View>
                        ) : (
                          <Text style={styles.remainingText}>
                            {formatMoney(remaining, currency)} left
                          </Text>
                        )}
                      </View>
                    );
                  })}
                  </PanelScrollView>
                )}

                <View style={styles.totalLeftRow}>
                  <Text style={styles.totalLeftLabel}>Remaining after this payment</Text>
                  <Text style={styles.totalLeftValue}>{formatMoney(totalLeftToPay, currency)}</Text>
                </View>
                </>}

                {automaticOffset > 0 && (
                  <Text style={styles.balanceAdjustment}>Includes a {formatMoney(automaticOffset, currency)} mutual-balance adjustment.</Text>
                )}

                <Text style={styles.label}>Payment amount</Text>
                <TextInput editable={!isSubmitting}
                  style={styles.amountInput}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={themeColor("#9BAAC8")}
                  value={amountInput}
                  onChangeText={setAmountInput}
                />
                {projectedCredit > 0 && (
                  <Text style={styles.creditText}>
                    {formatMoney(projectedCredit, currency)} is an advance and will appear as credit owed back to you after approval.
                  </Text>
                )}

                <Text style={styles.label}>Payment Method</Text>
                <View style={styles.methodRow}>
                  {['UPI', 'Cash', 'Bank Transfer'].map((m) => (
                    <AnimatedPressable
                      key={m}
                      disabled={isSubmitting}
                      style={[styles.methodChip, method === m && styles.methodChipActive]}
                      onPress={() => setMethod(m)}
                      scaleTo={0.93}
                    >
                      <Text style={[styles.methodText, method === m && styles.methodTextActive]}>{m}</Text>
                    </AnimatedPressable>
                  ))}
                </View>

                {!method && <Text style={styles.methodRequired}>Choose how this payment was made.</Text>}

                <Text style={styles.label}>Note (optional)</Text>
                <TextInput editable={!isSubmitting}
                  style={styles.noteInput}
                  placeholder="e.g. Advance for groceries, rent adjustment…"
                  placeholderTextColor={themeColor("#9BAAC8")}
                  value={note}
                  onChangeText={setNote}
                  maxLength={500}
                  multiline
                  textAlignVertical="top"
                  returnKeyType="done"
                  blurOnSubmit
                />
                <Text style={styles.noteCounter}>{note.trim().length}/500</Text>

                <Button
                  title={isSubmitting ? 'Saving payment…' : `Pay ${formatMoney(parsedAmount, currency)}`}
                  disabled={!canSubmit}
                  onPress={handleSubmit}
                  style={{ marginTop: 8 }}
                  icon={<ArrowDownRight size={16} color={themeColor("#FFFFFF")} />}
                  accessibilityLabel="Submit payment"
                />
              </>
            )}
          </PanelScrollView>
        </SmartBottomPanel>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const baseStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0D1529',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '85%',
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: '#F5F7FF',
    fontSize: 17,
    fontWeight: '700',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  label: {
    color: '#DBE3F7',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
  },
  recipientSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 50,
    borderWidth: 1,
    borderColor: '#293A5C',
    gap: 10,
  },
  recipientPlaceholder: {
    color: '#9BAAC8',
    fontSize: 14,
    flex: 1,
  },
  recipientName: {
    color: '#F5F7FF',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  recipientList: {
    backgroundColor: '#0D1529',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#293A5C',
    marginTop: 6,
    overflow: 'hidden',
    maxHeight: 224,
  },
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  recipientRowActive: {
    backgroundColor: 'rgba(91, 79, 219, 0.12)',
  },
  netBox: {
    backgroundColor: 'rgba(91, 79, 219, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(91, 79, 219, 0.3)',
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
  },
  netLabel: {
    color: '#DBE3F7',
    fontSize: 13,
    fontWeight: '600',
  },
  netAmount: {
    color: '#FF6B6B',
    fontSize: 26,
    fontWeight: '600',
    marginTop: 2,
  },
  netPositive: {
    color: '#74D6A3',
  },
  netSub: {
    color: '#B0BDD7',
    fontSize: 11,
    marginTop: 2,
  },
  pendingSection: { marginTop: 12, backgroundColor: 'rgba(232, 197, 125, 0.08)', borderWidth: 1, borderColor: 'rgba(232, 197, 125, 0.28)', borderRadius: 12, padding: 12 },
  boundedList: { maxHeight: 226 },
  boundedDebtList: { maxHeight: 264, paddingRight: 3 },
  dynamicListHint: { color: '#B0BDD7', fontSize: 10, marginTop: -6, marginBottom: 8 },
  pendingTitle: { color: '#FDE68A', fontSize: 13, fontWeight: '600' },
  pendingSub: { color: '#DBE3F7', fontSize: 11, marginTop: 3, marginBottom: 8 },
  pendingCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#0D1529', borderRadius: 8, padding: 9, marginTop: 6 },
  pendingAmount: { color: '#F5F7FF', fontSize: 15, fontWeight: '600' },
  pendingMeta: { color: '#B0BDD7', fontSize: 10, marginTop: 2 },
  pendingNote: { color: '#DBE3F7', fontSize: 10, lineHeight: 14, marginTop: 5 },
  pendingActions: { flexDirection: 'row', gap: 6 },
  approveButton: { width: 34, height: 34, borderRadius: 8, backgroundColor: '#74D6A3', alignItems: 'center', justifyContent: 'center' },
  rejectButton: { width: 34, height: 34, borderRadius: 8, backgroundColor: '#FF6B6B', alignItems: 'center', justifyContent: 'center' },
  actionDisabled: { opacity: 0.55 },
  debtRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    padding: 10,
    borderRadius: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    gap: 8,
  },
  debtRowCleared: {
    opacity: 0.55,
    borderColor: 'rgba(116, 214, 163, 0.4)',
  },
  debtTitle: {
    color: '#DBE3F7',
    fontSize: 13,
    fontWeight: '600',
  },
  debtTitleCleared: {
    color: '#9BAAC8',
    textDecorationLine: 'line-through',
  },
  debtMeta: {
    color: '#B0BDD7',
    fontSize: 11,
    marginTop: 2,
  },
  clearedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  clearedText: {
    color: '#74D6A3',
    fontSize: 12,
    fontWeight: '700',
  },
  remainingText: {
    color: '#E8C57D',
    fontSize: 13,
    fontWeight: '700',
  },
  totalLeftRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    marginBottom: 4,
  },
  totalLeftLabel: {
    color: '#DBE3F7',
    fontSize: 13,
    fontWeight: '600',
  },
  totalLeftValue: {
    color: '#A89AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  amountInput: {
    backgroundColor: '#0D1529',
    color: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#293A5C',
    height: 50,
    paddingHorizontal: 14,
    fontSize: 18,
    fontWeight: '700',
  },
  noteInput: {
    minHeight: 82,
    maxHeight: 132,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#293A5C',
    backgroundColor: '#0D1529',
    color: '#F5F7FF',
    fontSize: 13,
    lineHeight: 18,
  },
  noteCounter: { alignSelf: 'flex-end', color: '#9BAAC8', fontSize: 10, marginTop: 3 },
  creditText: {
    color: '#74D6A3',
    fontSize: 11,
    marginTop: 4,
  },
  balanceAdjustment: { color: '#8FBEFF', fontSize: 10, lineHeight: 15, marginTop: 7 },
  methodRequired: { color: '#E8C57D', fontSize: 11, marginTop: 4 },
  methodRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  methodChip: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#293A5C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodChipActive: {
    backgroundColor: '#5B4FDB',
    borderColor: '#5B4FDB',
  },
  methodText: {
    color: '#B0BDD7',
    fontSize: 12,
    fontWeight: '600',
  },
  methodTextActive: {
    color: '#FFFFFF',
  },
  emptySmall: {
    color: '#9BAAC8',
    fontSize: 12,
    fontStyle: 'italic',
    paddingVertical: 6,
  },
});
