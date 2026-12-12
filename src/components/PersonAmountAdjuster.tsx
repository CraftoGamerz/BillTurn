import { formatError } from '../utils/errorHelpers';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useState, useRef } from 'react';
import { Alert, Modal, ScrollView, Text, TextInput, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { Expense } from '../types';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { calculateConsumerCost } from '../services/expenseService';
import { reassignItem } from '../services/settlementPolicy';
import { expenseWindowOpen, stableSerialize } from '../services/expensePolicy';
import { resolveExpensePayerAllocations, resolveExpenseParticipantLabel } from '../services/expensePresentation';
import { AnimatedPressable } from './AnimatedPressable';
import { Button } from './Button';

export function PersonAmountAdjuster({ expense, itemIndex, memberId, children }: { expense: Expense; itemIndex: number; memberId: string; children: React.ReactNode }) {
  const { color: themeColor } = useAppTheme();

  const actor = useBillTurnStore(s => s.currentMember);
  const room = useBillTurnStore(s => s.currentRoom);
  const members = useBillTurnStore(s => s.members);
  const update = useBillTurnStore(s => s.updateExpense);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [other, setOther] = useState('');
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const item = expense.items[itemIndex];
  const allowed = !expense.settledByPaymentId && !!actor && (actor.role === 'admin' || actor.userId === expense.createdBy) && expense.seasonId === room?.activeSeasonId && expenseWindowOpen(expense, room?.roomRules) && item.consumers.length > 1;
  const show = () => { if (!allowed) return; setAmount(calculateConsumerCost(item, memberId).toFixed(2)); setOther(item.consumers.find(c => c.memberId !== memberId)!.memberId); setOpen(true); };
  const gesture = Gesture.Pan().enabled(allowed).activeOffsetX([-25, 25]).failOffsetY([-12, 12]).runOnJS(true).onEnd(e => { if (e.translationX < -45) show(); });
  const save = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (!amount.trim()) throw new Error('Enter an assigned amount.');
      const adjusted = reassignItem(item, memberId, Number(amount.replace(',', '.')), other);
      setSaving(true);
      await update(expense.id, expense.title, expense.items.map((v, i) => i === itemIndex ? adjusted : v), expense.payerIds, expense.splitMethod, expense.total, resolveExpensePayerAllocations(expense), { expectedRevision: stableSerialize(expense), expenseDate: expense.date, guests: expense.guests, note: expense.note, ...(expense.isUtility ? { utilityDetails: { periodStart: expense.utilityPeriodStart!, periodEnd: expense.utilityPeriodEnd! } } : {}) });
      setOpen(false);
    } catch (e: any) { Alert.alert('Cannot adjust amount', formatError(e)); } finally { setSaving(false); busy.current = false; }
  };
  return <><GestureDetector gesture={gesture}><View>{children}{allowed && <AnimatedPressable onPress={show} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityLabel={`Adjust assigned amount for ${memberId}`}><Text style={{ color: themeColor("#C4BCFF"), fontSize: 12 }}>Adjust · or swipe left</Text></AnimatedPressable>}</View></GestureDetector>
    <Modal transparent visible={open} onRequestClose={() => !saving && setOpen(false)} animationType="fade"><GestureHandlerRootView style={{ flex: 1, justifyContent: 'center', backgroundColor: '#000A', padding: 20 }}><ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: '85%', backgroundColor: themeColor("#121B32"), borderRadius: 18 }} contentContainerStyle={{ padding: 20, gap: 12 }}>
      <Text style={{ color: themeColor("#F5F7FF"), fontSize: 18 }}>Adjust {resolveExpenseParticipantLabel(expense, members, memberId)}</Text>
      <Text style={{ color: themeColor("#B0BDD7") }}>{item.name} · total remains unchanged. The difference is transferred to/from the person below. Recorded payer contributions do not change.</Text>
      <TextInput accessibilityLabel="New assigned amount" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} editable={!saving} style={{ color: themeColor("#F5F7FF"), padding: 14, backgroundColor: themeColor("#0D1529"), borderRadius: 10 }} />
      {item.consumers.filter(c => c.memberId !== memberId).map(c => <AnimatedPressable key={c.memberId} onPress={() => setOther(c.memberId)} style={{ minHeight: 44, padding: 10, backgroundColor: other === c.memberId ? themeColor("#4F46C8") : themeColor("#0D1529") }}><Text style={{ color: themeColor("#F5F7FF") }}>{resolveExpenseParticipantLabel(expense, members, c.memberId)} · {calculateConsumerCost(item, c.memberId).toFixed(2)}</Text></AnimatedPressable>)}
      <Button title={saving ? 'Saving…' : 'Confirm reassignment'} onPress={() => void save()} disabled={saving} /><Button title="Cancel" onPress={() => setOpen(false)} disabled={saving} />
    </ScrollView></GestureHandlerRootView></Modal>
  </>;
}
