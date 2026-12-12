import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { financialSummary } from '../services/financialSummary';
import { useAppTheme } from '../theme/useAppTheme';
import { Card } from './Card';
import { AnimatedPressable } from './AnimatedPressable';
import { Button } from './Button';
import { formatMoney } from '../utils/money';
import { MemberInsightsModal } from './MemberInsightsModal';
import {WalletCards,ShoppingBag,Users,ArrowUpRight,ArrowDownLeft,CheckCircle2,ChevronDown} from 'lucide-react-native';
export function FinancialSummary() {
 const { palette } = useAppTheme();
 const { expenses, payments, members, currentMember, currentRoom, syncStatus, seasons, financialRefreshing, financialError } = useBillTurnStore();
 const summary = useMemo(()=>financialSummary(expenses,payments,currentMember?.id||'',members,currentRoom?.activeSeasonId,seasons.find(s=>s.id===currentRoom?.activeSeasonId)?.startDate||0),[expenses,payments,currentMember?.id,members,currentRoom?.activeSeasonId,seasons]);
 const [expanded,setExpanded] = useState<string[]>([]);
 const [limit,setLimit] = useState(15);
 const [person,setPerson] = useState<string|null>(null);
 const money = (n:number)=>formatMoney(n,currentRoom?.currency);
 const who = (id:string)=>members.find(m=>m.id===id)?.displayName || 'Former member';
 const rows = [
  {key:'spent',title:'My share of expenses',value:money(summary.totalSpent),hint:'What you consumed this session, including sponsored guests. This is spending, not an outstanding bill.'},
  {key:'paid',title:'Money I paid',value:money(summary.personallyPaid),hint:'Your actual item payments, including what you paid for yourself. Repayments between people are shown separately below.'},
  {key:'others',title:'Paid for others',value:money(summary.paidForOthers),hint:'Expense contributions beyond your own share at the time of each purchase. This is not the current amount owed back.'},
  {key:'owe',title:'I need to pay',value:money(summary.owedToOthers),hint:'Outstanding dues after confirmed payments and mutual debt offsets. Includes unpaid balances carried from earlier sessions.'},
  {key:'owed',title:'I should receive',value:money(summary.owedByOthers),hint:'What others currently owe you. Expand and tap a person to see the original expenses.'},
  {key:'settled',title:'Settlements & set-offs',value:money(summary.cashSent)+' sent',hint:`Cash received ${money(summary.cashReceived)} · Admin adjustments ${money(summary.adjusted)} · Recorded non-cash set-offs ${money(summary.recordedSetOff)} · Current reciprocal set-offs ${money(summary.currentSetOff)}. These categories are separate; do not add them to spending.`},
 ];
 return <Card>
  <Text style={{color:'#F5F7FF',fontSize:18,fontWeight: '600'}}>My money</Text>
  <Text style={{color:'#B0BDD7',fontSize:12,lineHeight:18,marginVertical:8}}>Current session: {seasons.find(s=>s.id===currentRoom?.activeSeasonId)?.name || 'Current'} · {financialRefreshing?'Updating…':financialError?'Last verified view':syncStatus==='live'?'Up to date':syncStatus==='offline'?'Saved data · may be out of date':'Updating…'}</Text>
  {rows.map((row,index)=>{
   const Icon=[ShoppingBag,WalletCards,Users,ArrowUpRight,ArrowDownLeft,CheckCircle2][index];
   const heading=index===0?'Spending this session':index===3?'What is still due':index===5?'Payments & adjustments':null;
   const open=expanded.includes(row.key);
   const entries=summary.entries.filter(e=>row.key==='spent'?e.share>0:row.key==='paid'?e.paid>0:e.forOthers>0);
   const relations=summary.relationships.filter(r=>row.key==='owe'?r.owed>0:r.receivable>0);
   return <View key={row.key} style={{borderTopWidth:1,borderColor:palette.subtleBorder,paddingVertical:6}}>
    {heading&&<Text style={{color:'#B0BDD7',fontSize:12,fontWeight:'700',marginTop:14,marginBottom:6}}>{heading}</Text>}
    <AnimatedPressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>setExpanded(v=>open?v.filter(k=>k!==row.key):[...v,row.key])} style={{minHeight:52,justifyContent:'center',gap:4,paddingVertical:8}}>
     <View style={{flexDirection:'row',alignItems:'center',gap:10}}><Icon color={palette.accent} size={20}/><View style={{flex:1}}><Text style={{color:'#F5F7FF',fontSize:14,fontWeight:'700'}}>{row.title}</Text><Text style={{color:palette.accent,fontSize:18,fontWeight: '600',marginTop:4}}>{row.value}</Text></View><ChevronDown size={18} color={palette.accent} style={{transform:[{rotate:open?'180deg':'0deg'}]}}/></View>
    </AnimatedPressable>
    {open && <View style={{paddingBottom:12}}><Text style={{color:'#B0BDD7',fontSize:12,lineHeight:18,marginBottom:10}}>{row.hint}</Text>
     {['spent','paid','others'].includes(row.key) && <>{entries.slice(0,limit).map(e=><Text key={e.id} style={{color:'#DBE3F7',fontSize:13,lineHeight:21,marginBottom:8}}>{e.title} · {new Date(e.date).toLocaleDateString()} · {money(row.key==='spent'?e.share:row.key==='paid'?e.paid:e.forOthers)}{'\n'}Share {money(e.share)} · Paid {money(e.paid)}</Text>)}{!entries.length&&<Text style={{color:'#B0BDD7'}}>No matching expenses yet.</Text>}{entries.length>limit&&<Button title="Show more expenses" variant="outline" onPress={()=>setLimit(n=>n+15)} />}</>}
     {['owe','owed'].includes(row.key) && <>{relations.map(r=><AnimatedPressable key={r.memberId} onPress={()=>setPerson(r.memberId)} accessibilityRole="button" accessibilityLabel={`View relationship with ${r.name}`} style={{minHeight:48,justifyContent:'center'}}><Text style={{color:palette.accent,fontSize:14}}>{row.key==='owe'?`You owe ${r.name}`:`${r.name} owes you`} · {money(row.key==='owe'?r.owed:r.receivable)}</Text></AnimatedPressable>)}{!relations.length&&<Text style={{color:'#B0BDD7'}}>Nothing outstanding.</Text>}</>}
     {row.key==='settled'&&<>{summary.transactions.slice(0,limit).map(p=><Text key={p.id} style={{color:'#DBE3F7',fontSize:13,lineHeight:21,marginBottom:8}}>{who(p.fromMemberId)} → {who(p.toMemberId)} · {money(p.amount)}{'\n'}{new Date(p.approvedAt||p.createdAt).toLocaleDateString()} · {p.isAdminAdjustment?'Admin adjustment · no cash moved':p.method}{p.offsetAllocations?.length?` · Set-off ${money(p.offsetAllocations.reduce((n,a)=>n+a.allocatedAmount,0))}`:''}{p.note?' · '+p.note:''}</Text>)}{summary.relationships.filter(r=>r.setOff>0).map(r=><Text key={r.memberId} style={{color:'#DBE3F7',lineHeight:22}}>You ↔ {r.name} · {money(r.setOff)} automatically offset</Text>)}{!summary.transactions.length&&!summary.currentSetOff&&<Text style={{color:'#B0BDD7'}}>No settlements yet.</Text>}{summary.transactions.length>limit&&<Button title="Show more settlements" variant="outline" onPress={()=>setLimit(n=>n+15)} />}</>}
    </View>}
   </View>;
  })}
  <MemberInsightsModal member={members.find(m=>m.id===person)||null} onClose={()=>setPerson(null)} />
 </Card>;
}
