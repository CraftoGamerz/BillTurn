import { useAppTheme } from '../theme/useAppTheme';
import { PersonAmountAdjuster } from './PersonAmountAdjuster';
import { itemFunding } from '../services/settlementPolicy';
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import {RollDetails} from './RollDetails';
import { Expense, FoodCatalogItem, Member } from '../types';
import { calculateConsumerCost, calculateItemTotal, calculateExpenseMemberShares, calculateExpensePaidAmounts } from '../services/expenseService';
import { Card } from './Card';
import { Badge } from './Badge';
import { AnimatedPressable } from './AnimatedPressable';
import { ReceiptText, Calendar, User, ChevronDown, Pencil } from 'lucide-react-native';
import { CategoryIcon } from './CategoryIcon';
import { resolveExpenseParticipantLabel } from '../services/expensePresentation';

interface ExpenseItemCardProps {
  expense: Expense;
  members: Member[];
  foodCatalog?: FoodCatalogItem[];
  currency?: string;
  canEdit?: boolean;
  onEdit?: () => void;
  badgeLabel?: string;
}

/** One food/utility line with reliable, readable per-person detail rows. */
const ItemBlock: React.FC<{ expense: Expense; item: any; itemIndex: number; category?: string; members: Member[]; currency: string }> = ({
  expense,
  item,
  itemIndex,
  category,
  members,
  currency,
}) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((value) => !value);

  return (
    <View style={styles.itemBox}>
      <AnimatedPressable style={styles.itemTitleRow} onPress={toggle} scaleTo={1}>
        <CategoryIcon category={category} size={14} color={category?.toLowerCase().includes('utility') || category?.toLowerCase().includes('electric') ? themeColor("#E8C57D") : themeColor("#A89AFF")} />
        <Text style={styles.itemName}>{item.parentLineId ? '↳ ' : ''}{item.name}</Text>
        <Text style={styles.itemBase}>{currency}{calculateItemTotal(item).toFixed(2)}</Text>
        <ChevronDown
          size={14}
          color={themeColor("#B0BDD7")}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </AnimatedPressable>

      <RollDetails open={open}>{()=>(
        <View style={styles.consumerList}>
          {item.amountMode === 'split-total' && <Text style={styles.splitModeText}>One item total split across the selected people</Text>}
          <Text style={styles.additionalText}>{expense.items[itemIndex]?.payerAllocations ? `Paid by: ${Object.entries(itemFunding(expense)[itemIndex] || {}).filter(([, amount]) => amount > 0).map(([id, amount]) => `${resolveExpenseParticipantLabel(expense, members, id)} ${currency}${amount.toFixed(2)}`).join(' · ')}` : 'Item payers were not recorded for this older expense.'}</Text>
          {item.consumers.map((c: any) => {
            const totalCost = calculateConsumerCost(item, c.memberId);
            const guest = expense.guests?.find((entry) => entry.id === c.memberId);
            const sponsor = guest ? members.find((member) => member.id === guest.sponsorMemberId) : undefined;

            return (
              <PersonAmountAdjuster key={c.memberId} expense={expense} itemIndex={itemIndex} memberId={c.memberId}><View style={styles.consumerRow}>
                <View style={styles.consumerTopRow}>
                  <Text style={styles.consumerName}>{resolveExpenseParticipantLabel(expense, members, c.memberId)}</Text>
                  <Text style={styles.consumerTotal}>{currency}{totalCost.toFixed(2)}</Text>
                </View>
                {guest && <Text style={styles.guestSponsor}>Sponsored by {sponsor?.displayName || 'room member'}</Text>}
                {item.amountMode !== 'split-total' && c.overrideFood && <Text style={styles.overrideText}>Uses {c.overrideFood.name} at {currency}{c.overrideFood.price}</Text>}
                {(c.additionalFoods || []).map((food: any, index: number) => (
                  <Text key={`${food.foodId || food.name}_${index}`} style={styles.additionalText}>
                    + {food.name} {currency}{food.price} x{food.quantity || 1}{food.extraAmount ? ` + ${currency}${food.extraAmount}` : ''}
                  </Text>
                ))}
                {c.extraAmount > 0 && <Text style={styles.extraText}>Item extra + {currency}{c.extraAmount}</Text>}
              </View></PersonAmountAdjuster>
            );
          })}
        </View>
      )}</RollDetails>
    </View>
  );
};

export const ExpenseItemCard: React.FC<ExpenseItemCardProps> = ({ expense, members, foodCatalog = [], currency = '₹', canEdit, onEdit, badgeLabel }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const [expanded, setExpanded] = useState(false);
  const payerNames = expense.payerIds
    .map((id) => resolveExpenseParticipantLabel(expense, members, id))
    .join(', ');
  const shares = React.useMemo(()=>calculateExpenseMemberShares(expense),[expense]);
  const paid = React.useMemo(()=>calculateExpensePaidAmounts(expense),[expense]);
  const categoryByFoodId = React.useMemo(()=>new Map(foodCatalog.map((food) => [food.id, food.category])),[foodCatalog]);

  return (
    <Card onLongPress={canEdit ? onEdit : undefined} accessibilityLabel={`${expense.title}, ${currency}${expense.total.toFixed(2)}`} accessibilityHint={canEdit ? 'Hold to edit this expense' : undefined}>
      <View style={styles.headerRow}>
        <View style={styles.titleContainer}>
          <ReceiptText size={18} color={themeColor("#A89AFF")} />
          <Text style={[styles.title, { flex: 1 }]} numberOfLines={1}>{expense.title}</Text>
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.total,{maxWidth:"46%",fontVariant:["tabular-nums"]}]}>{currency}{expense.total.toFixed(2)}</Text>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <Calendar size={12} color={themeColor("#B0BDD7")} />
          <Text style={styles.metaText}>{new Date(expense.date).toLocaleDateString()}</Text>
        </View>
        <View style={styles.metaItem}>
          <User size={12} color={themeColor("#B0BDD7")} />
          <Text style={[styles.metaText, { flexShrink: 1 }]} numberOfLines={1}>Paid by: {payerNames}</Text>
        </View>
        <Badge label={expense.isUtility ? 'electricity' : expense.splitMethod} color={expense.isUtility ? themeColor("#E8C57D") : themeColor("#C4BCFF")} />
        {badgeLabel && <Badge label={badgeLabel} color={themeColor("#E8C57D")} />}
      </View>

      <AnimatedPressable scaleTo={1} onPress={() => setExpanded(value => !value)} accessibilityRole="button" accessibilityState={{ expanded }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text numberOfLines={1} style={{ flex: 1, color: themeColor("#B0BDD7"), fontSize: 12 }}>{expense.items.map(item => item.name).join(' · ')}</Text>
        <Text style={{ color: themeColor("#C4BCFF"), fontSize: 12 }}>{expanded ? 'Less' : 'Details'}</Text><ChevronDown size={15} color={themeColor("#C4BCFF")} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />
      </AnimatedPressable>
      <RollDetails open={expanded}>{()=><>
      {expense.title.length>14&&<Text style={styles.breakdownHeader}>{expense.title}</Text>}
      {payerNames.length>8&&<Text style={styles.metaText}>Paid by: {payerNames}</Text>}
      {!!expense.note && <Text style={{ color: themeColor("#DBE3F7"), fontSize: 13, lineHeight: 20, marginVertical: 8 }}>{expense.note}</Text>}
      <View style={styles.divider} />

      <Text style={styles.breakdownHeader}>{expense.kind === 'loan' ? 'Loan record · not spending' : 'Shares and payments'} · {currency}</Text>
      <View style={styles.payerList}>
        <View style={styles.payerRow}><Text style={styles.payerName}>Person</Text><Text style={styles.tableNumber}>{expense.kind==='loan'?'Borrowed':'Share'}</Text><Text style={styles.tableNumber}>{expense.kind==='loan'?'Lent':'Paid'}</Text></View>
        {[...new Set([...Object.keys(shares), ...Object.keys(paid)])].map(id => (
          <View key={id} style={styles.payerRow}>
            <Text style={styles.payerName}>{resolveExpenseParticipantLabel(expense, members, id)}</Text>
            <Text style={styles.tableNumber}>{(shares[id] || 0).toFixed(2)}</Text>
            <Text style={[styles.tableNumber, {color:themeColor('#74D6A3')}]}>{(paid[id] || 0).toFixed(2)}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.itemsHeader}>
        {expense.isUtility
          ? `Electricity period: ${expense.utilityPeriodStart || 'start'} to ${expense.utilityPeriodEnd || 'end'}`
          : 'Food items & consumer splits (tap to expand):'}
      </Text>
      {expense.items.map((item, idx) => (
        <ItemBlock key={idx} expense={expense} item={item} itemIndex={idx} category={expense.isUtility ? 'Utility' : categoryByFoodId.get(item.foodId || '') || 'Other'} members={members} currency={currency} />
      ))}
      </>}</RollDetails>
      {canEdit && <View style={styles.editHint}><Pencil size={11} color={themeColor("#B0BDD7")} /><Text style={styles.editHintText}>Hold to manage</Text></View>}
    </Card>
  );
};

const baseStyles = StyleSheet.create({
  tableNumber: {flex:1,minWidth:0,textAlign:'right',color:'#B0BDD7',fontSize:12,fontVariant:['tabular-nums']},
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    color: '#F5F7FF',
    fontSize: 16,
    fontWeight: '700',
  },
  total: {
    color: '#A89AFF',
    fontSize: 17,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: '#B0BDD7',
    fontSize: 12,
  },
  divider: {
    height: 1,
    backgroundColor: '#293A5C',
    marginVertical: 10,
  },
  itemsHeader: {
    color: '#DBE3F7',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 12,
  },
  breakdownHeader: { color: '#DBE3F7', fontSize: 12, fontWeight: '700', marginBottom: 6 },
  payerList: { borderRadius: 10, overflow: 'hidden', backgroundColor: '#0D1529' },
  payerRow: { minHeight: 34, paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#394B70' },
  payerName: { flex: 1, color: '#DBE3F7', fontSize: 12, fontWeight: '700' },
  payerAmount: { color: '#74D6A3', fontSize: 12, fontWeight: '700' },
  itemBox: {
    backgroundColor: '#0D1529',
    padding: 10,
    borderRadius: 10,
    marginBottom: 6,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemName: {
    color: '#DBE3F7',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  itemBase: {
    color: '#B0BDD7',
    fontSize: 13,
    fontWeight: '600',
  },
  consumerList: {
    paddingTop: 8,
    gap: 6,
  },
  splitModeText: { color: '#8FBEFF', fontSize: 10, fontWeight: '700', marginBottom: 2 },
  consumerRow: { backgroundColor: '#0D1529', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7 },
  consumerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  consumerName: { color: '#DBE3F7', fontSize: 12, fontWeight: '700', flex: 1 },
  consumerTotal: { color: '#8FBEFF', fontSize: 12, fontWeight: '600' },
  guestSponsor: { color: '#B0BDD7', fontSize: 10, fontWeight: '600', marginTop: 3 },
  consumerText: {
    color: '#B0BDD7',
    fontSize: 12,
    marginVertical: 1,
  },
  overrideText: {
    color: '#A89AFF',
    fontWeight: '600',
    fontSize: 11,
    marginTop: 3,
  },
  extraText: {
    color: '#E8C57D',
    fontWeight: '600',
  },
  additionalText: { color: '#74D6A3', fontWeight: '600', fontSize: 11, marginTop: 3 },
  editHint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 8, paddingTop: 7, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#394B70' },
  editHintText: { color: '#B0BDD7', fontSize: 10, fontWeight: '600' },
});
