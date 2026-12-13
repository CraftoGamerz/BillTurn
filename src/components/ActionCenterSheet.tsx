import { PanelBackdrop, usePanelBackdrop, SmartBottomPanel, PanelScrollView } from './SmartBottomPanel';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { AlertCircle, BellRing, CheckCircle2, ChevronRight, CircleDollarSign, ListChecks, X } from 'lucide-react-native';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { deriveOverdue } from '../services/settlementPolicy';
import { AnimatedPressable } from './AnimatedPressable';
import { WhileAwayHistory } from './WhileAwayHistory';

interface ActionCenterSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Derived attention items only: no extra notification/read-state or ledger is persisted. */
export const ActionCenterSheet: React.FC<ActionCenterSheetProps> = props =>
  props.visible ? <OpenActionCenter {...props} /> : null;

const OpenActionCenter: React.FC<ActionCenterSheetProps> = ({ visible, onClose }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);
  const panelProgress = usePanelBackdrop();

  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const member = useBillTurnStore((state) => state.currentMember);
  const ready = useBillTurnStore(s=>s.financialReady);
  const room = useBillTurnStore((state) => state.currentRoom);
  const expenses = useBillTurnStore((state) => state.expenses);
  const payments = useBillTurnStore((state) => state.payments);
  const tasks = useBillTurnStore((state) => state.tasks);
  const rules = useBillTurnStore((state) => state.roomRules);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!visible) return;
    setNow(Date.now());
    const timer=setInterval(()=>setNow(Date.now()),60000);
    return ()=>clearInterval(timer);
  }, [visible]);

  const pendingApprovals = useMemo(() => payments.filter((payment) => payment.status === 'pending' && payment.toMemberId === member?.id), [payments, member?.id]);
  const pendingSent = useMemo(() => payments.filter((payment) => payment.status === 'pending' && payment.fromMemberId === member?.id), [payments, member?.id]);
  const myTurns = useMemo(() => tasks.filter((task) => task.status === 'pending' && task.currentTurnMemberId === member?.id), [tasks, member?.id]);
  const overdue = useMemo(() => deriveOverdue(expenses, payments, member?.id || '', rules, Math.max(now,Date.now())), [expenses, payments, member?.id, rules, now]);
  const attentionCount = ready ? pendingApprovals.length + myTurns.length : 0;

  const go = (target: 'Payments' | 'Tasks') => {
    onClose();
    navigation.navigate('MainTabs', { screen: target });
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <PanelBackdrop progress={panelProgress} />
        <SmartBottomPanel progress={panelProgress} visible={visible} onClose={onClose} disabled={false} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIcon}><BellRing size={18} color={themeColor("#C4BCFF")} /></View>
              <View>
                <Text style={styles.title}>Action Center</Text>
                <Text style={styles.subtitle}>{attentionCount ? `${attentionCount} item${attentionCount === 1 ? '' : 's'} need your attention` : 'You are all caught up'}</Text>
              </View>
            </View>
            <AnimatedPressable style={styles.closeButton} onPress={onClose} scaleTo={0.86} accessibilityRole="button" accessibilityLabel="Close action center">
              <X size={18} color={themeColor("#B0BDD7")} />
            </AnimatedPressable>
          </View>

          <PanelScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {ready && <>
            {pendingApprovals.length > 0 && (
              <AnimatedPressable style={styles.actionRow} onPress={() => go('Payments')} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Review payment approvals">
                <View style={[styles.actionIcon, styles.actionIconAmber]}><CircleDollarSign size={19} color={themeColor("#E8C57D")} /></View>
                <View style={styles.actionCopy}>
                  <Text style={styles.actionTitle}>{pendingApprovals.length === 1 ? 'Payment needs your approval' : `${pendingApprovals.length} payments need approval`}</Text>
                  <Text style={styles.actionMeta}>Review {room?.currency || '₹'}{pendingApprovals.reduce((sum, payment) => sum + payment.amount, 0).toFixed(2)} waiting to be confirmed.</Text>
                </View>
                <ChevronRight size={18} color={themeColor("#C4BCFF")} />
              </AnimatedPressable>
            )}

            {pendingSent.length > 0 && (
              <AnimatedPressable style={styles.actionRow} onPress={() => go('Payments')} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Review sent payment requests">
                <View style={[styles.actionIcon, styles.actionIconBlue]}><CircleDollarSign size={19} color={themeColor("#8FBEFF")} /></View>
                <View style={styles.actionCopy}>
                  <Text style={styles.actionTitle}>{pendingSent.length === 1 ? 'Payment request is pending' : `${pendingSent.length} sent payment requests are pending`}</Text>
                  <Text style={styles.actionMeta}>The recipient still needs to review your request.</Text>
                </View>
                <ChevronRight size={18} color={themeColor("#C4BCFF")} />
              </AnimatedPressable>
            )}

            {myTurns.length > 0 && (
              <AnimatedPressable style={styles.actionRow} onPress={() => go('Tasks')} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Open task rotations due to you">
                <View style={[styles.actionIcon, styles.actionIconGreen]}><ListChecks size={19} color={themeColor("#74D6A3")} /></View>
                <View style={styles.actionCopy}>
                  <Text style={styles.actionTitle}>{myTurns.length === 1 ? 'A task turn is due' : `${myTurns.length} task turns are due`}</Text>
                  <Text style={styles.actionMeta}>{myTurns.slice(0, 2).map((task) => task.title).join(' · ')}{myTurns.length > 2 ? ' …' : ''}</Text>
                </View>
                <ChevronRight size={18} color={themeColor("#C4BCFF")} />
              </AnimatedPressable>
            )}

            {overdue.active && (
              <AnimatedPressable style={[styles.actionRow, styles.actionRowDanger]} onPress={() => go('Payments')} scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Review overdue balance">
                <View style={[styles.actionIcon, styles.actionIconRose]}><AlertCircle size={19} color={themeColor("#FB7185")} /></View>
                <View style={styles.actionCopy}>
                  <Text style={[styles.actionTitle, styles.actionTitleDanger]}>Overdue balance needs attention</Text>
                  <Text style={styles.actionMeta}>{room?.currency || '₹'}{overdue.overdueAmount.toFixed(2)} is older than {overdue.days} days.</Text>
                </View>
                <ChevronRight size={18} color={themeColor("#FB7185")} />
              </AnimatedPressable>
            )}

            {!pendingApprovals.length && !pendingSent.length && !myTurns.length && !overdue.active && (
              <View style={styles.emptyState}>
                <View style={styles.emptyIcon}><CheckCircle2 size={24} color={themeColor("#74D6A3")} /></View>
                <Text style={styles.emptyTitle}>Nothing urgent</Text>
                <Text style={styles.emptyText}>New payment requests, task turns and overdue changes will appear here automatically.</Text>
              </View>
            )}
            </>}
            <WhileAwayHistory visible={visible} onNavigate={screen=>{onClose();navigation.navigate('MainTabs',{screen});}} />
          </PanelScrollView>
          <Text style={styles.footer}>Live room updates · reminder preferences are in Settings.</Text>
        </SmartBottomPanel>
      </View>
    </Modal>
  );
};

const baseStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'transparent' },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheet: { maxHeight: '78%', backgroundColor: '#0D1529', borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderColor: 'rgba(196,188,255,0.16)', paddingHorizontal: 16, paddingTop: 10 },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: '#394B70', marginBottom: 13 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(196,188,255,0.12)' },
  title: { color: '#F5F7FF', fontSize: 18, fontWeight: '700' },
  subtitle: { color: '#9BAAC8', fontSize: 11, marginTop: 2 },
  closeButton: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#121B32', borderWidth: 1, borderColor: '#293A5C' },
  list: { gap: 8, paddingBottom: 8 },
  actionRow: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 15, backgroundColor: '#121B32', borderWidth: 1, borderColor: '#293A5C' },
  actionRowDanger: { backgroundColor: 'rgba(251,113,133,0.08)', borderColor: 'rgba(251,113,133,0.3)' },
  actionIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  actionIconAmber: { backgroundColor: 'rgba(232,197,125,0.13)' },
  actionIconBlue: { backgroundColor: 'rgba(143,190,255,0.13)' },
  actionIconGreen: { backgroundColor: 'rgba(116,214,163,0.13)' },
  actionIconRose: { backgroundColor: 'rgba(251,113,133,0.13)' },
  actionCopy: { flex: 1, minWidth: 0 },
  actionTitle: { color: '#F5F7FF', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  actionTitleDanger: { color: '#FFD9DF' },
  actionMeta: { color: '#B0BDD7', fontSize: 11, lineHeight: 15, marginTop: 2 },
  emptyState: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 28 },
  emptyIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(116,214,163,0.12)', marginBottom: 10 },
  emptyTitle: { color: '#F5F7FF', fontSize: 15, fontWeight: '600' },
  emptyText: { color: '#9BAAC8', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 4 },
  footer: { color: '#6F7E9D', fontSize: 10, lineHeight: 14, textAlign: 'center', paddingTop: 4 },
});
