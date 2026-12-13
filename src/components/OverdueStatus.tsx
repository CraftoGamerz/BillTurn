import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect, useMemo, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { deriveOverdue } from '../services/settlementPolicy';

export function OverdueStatus() {
  const { color: themeColor } = useAppTheme();

  const expenses = useBillTurnStore(s => s.expenses);
  const payments = useBillTurnStore(s => s.payments);
  const member = useBillTurnStore(s => s.currentMember);
  const room = useBillTurnStore(s => s.currentRoom);
  const rules = useBillTurnStore(s => s.roomRules);
  const loading = useBillTurnStore(s => s.isLoading);
  const ready = useBillTurnStore(s=>s.financialReady);
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') setNow(Date.now()); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []);
  const state = useMemo(() => deriveOverdue(expenses, payments, member?.id || '', rules, Math.max(now,Date.now())), [expenses, payments, member?.id, rules, now]);
  if (!member || !room || loading || !ready || !state.active) return null;
  return <><View accessibilityRole="alert" style={{ backgroundColor: themeColor("#421B2B"), borderColor: themeColor("#FB7185"), borderWidth: 1, paddingHorizontal: 16, paddingTop: insets.top + 8, paddingBottom: 10 }}>
    <Text style={{ color: themeColor("#FFD9DF"), fontWeight: '600', fontSize: 14 }}>Overdue · {room.currency}{state.overdueAmount.toFixed(2)} older than {state.days} days</Text>
    <Text style={{ color: themeColor("#FFD9DF"), fontSize: 12, marginTop: 4 }}>Your room balance is negative. Accepted payments clearing {state.recoveryPercent}% of the overdue issue restore normal mode, or settle your net balance.</Text>
  </View><View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderWidth: 2, borderColor: themeColor("#FB7185"), zIndex: 100 }} /></>;
}
