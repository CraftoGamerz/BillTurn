import { useAppTheme } from '../theme/useAppTheme';
import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { ShieldCheck, UsersRound } from 'lucide-react-native';
import { ExpenseGuest, ExpenseItem, Member, PayerAllocation } from '../types';
import { calculateExpenseMemberShares, roundMoney } from '../services/expenseService';
import { Button } from './Button';

export function ExpenseReview({ items, guests, allocations, members, currency, isUtility }: {
  items: ExpenseItem[]; guests: ExpenseGuest[]; allocations: PayerAllocation[];
  members: Member[]; currency: string; isUtility: boolean;
}) {
  const { color: themeColor } = useAppTheme();

  const shares = useMemo(() => calculateExpenseMemberShares({ items, guests }), [items, guests]);
  const [showAll, setShowAll] = useState(false);
  const ids = [...new Set([...Object.keys(shares), ...allocations.map(a => a.memberId)])];
  return <View style={{ gap: 10, marginBottom: 14 }}>
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><ShieldCheck color={themeColor("#C4BCFF")} size={20} /><Text style={{ color: themeColor("#F5F7FF"), fontSize: 17, fontWeight: '600' }}>4 · Review & save</Text></View>
    <Text style={{ color: themeColor("#B0BDD7"), fontSize: 12, lineHeight: 18 }}>{isUtility ? 'Legacy electricity: analytics only. No new personal debt is created.' : 'Check each person’s share and contribution. Guest costs are included under their sponsor.'}</Text>
    {(showAll ? ids : ids.slice(0, 5)).map(id => {
      const share = roundMoney(shares[id] || 0);
      const paid = roundMoney(allocations.filter(a => a.memberId === id).reduce((sum, a) => sum + a.amount, 0));
      const net = roundMoney(paid - share);
      const sponsored = guests.filter(g => g.sponsorMemberId === id && items.some(item => item.consumers.some(c => c.memberId === g.id)));
      return <View key={id} style={{ padding: 12, gap: 5, backgroundColor: themeColor("#0D1529"), borderRadius: 12, borderWidth: 1, borderColor: themeColor("#394B70") }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><UsersRound size={15} color={themeColor("#C4BCFF")} /><Text style={{ flex: 1, color: themeColor("#F5F7FF"), fontWeight: '700', fontSize: 14 }}>{members.find(m => m.id === id)?.displayName || 'Member'}</Text></View>
        {!!sponsored.length && <Text style={{ color: themeColor("#B0BDD7"), fontSize: 12 }}>Includes guest: {sponsored.map(g => g.name).join(', ')}</Text>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <Text style={{ color: themeColor("#DBE3F7"), fontSize: 13 }}>Share {currency}{share.toFixed(2)}</Text>
          <Text style={{ color: themeColor("#DBE3F7"), fontSize: 13 }}>Paid {currency}{paid.toFixed(2)}</Text>
          {!isUtility && <Text style={{ color: net < 0 ? themeColor("#FCA5A5") : themeColor("#C4BCFF"), fontSize: 13, fontWeight: '700' }}>{net === 0 ? 'Covered' : `${net > 0 ? 'Receives' : 'Owes'} ${currency}${Math.abs(net).toFixed(2)}`}</Text>}
        </View>
      </View>;
    })}
    {ids.length > 5 && <Button variant="outline" title={showAll ? 'Show fewer people' : `Review all ${ids.length} people`} onPress={() => setShowAll(value => !value)} />}
  </View>;
}
