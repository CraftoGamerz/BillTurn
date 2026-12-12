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
import {ProfileActivity} from './ProfileActivity';
import {RollDetails} from './RollDetails';
import {useShallow} from 'zustand/react/shallow';
import {useWindowDimensions} from 'react-native';

export function FinancialSummary() {
 const {palette}=useAppTheme();
 const {width,fontScale}=useWindowDimensions();
 const compact=width<360||fontScale>1.15;
 const {expenses,payments,members,currentMember,currentRoom,syncStatus,seasons,financialRefreshing,financialError,viewingSeasonId} =
  useBillTurnStore(useShallow(s=>({expenses:s.expenses,payments:s.payments,members:s.members,currentMember:s.currentMember,
    currentRoom:s.currentRoom,syncStatus:s.syncStatus,seasons:s.seasons,financialRefreshing:s.financialRefreshing,
    financialError:s.financialError,viewingSeasonId:s.viewingSeasonId})));
 const session=viewingSeasonId||currentRoom?.activeSeasonId;
 const season=seasons.find(s=>s.id===session);
 const summary=useMemo(()=>financialSummary(expenses,payments,currentMember?.id||'',members,session,season?.startDate||0),
    [expenses,payments,currentMember?.id,members,session,season?.startDate]);
 const [expanded,setExpanded]=useState('');
 const [limit,setLimit]=useState(15);
 const [person,setPerson]=useState<string|null>(null);
 const money=(n:number)=>formatMoney(n,currentRoom?.currency);
 const who=(id:string)=>members.find(m=>m.id===id)?.displayName||'Former member';
 const pending=payments.filter(p=>p.status==='pending'&&p.toMemberId===currentMember?.id).length;
 const rows=[
   {key:'spent',title:'My share',amount:summary.totalSpent,Icon:ShoppingBag,heading:'Session spending'},
   {key:'paid',title:'I paid',amount:summary.personallyPaid,Icon:WalletCards},
   {key:'others',title:'For others',amount:summary.paidForOthers,Icon:Users},
   {key:'owe',title:'I owe',amount:summary.owedToOthers,Icon:ArrowUpRight,heading:'Outstanding · all sessions'},
   {key:'owed',title:'Owed to me',amount:summary.owedByOthers,Icon:ArrowDownLeft},
   {key:'settled',title:'Sent',amount:summary.cashSent,Icon:CheckCircle2,heading:'Session payments'},
 ];
 const detail=(id:string,title:string,value:number,meta?:string)=><View key={id} style={{paddingVertical:10,borderBottomWidth:1,borderColor:palette.subtleBorder,gap:4}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}>
      <Text style={{flexGrow:1,flexBasis:110,color:'#F5F7FF',fontWeight:'600'}}>{title}</Text>
      <Text style={{color:palette.secondary,fontWeight:'700',fontVariant:['tabular-nums']}}>{money(value)}</Text>
    </View>
    {!!meta&&<Text style={{color:'#B0BDD7',fontSize:12,lineHeight:18}}>{meta}</Text>}
 </View>;
 return <Card>
   <Text style={{color:palette.secondary,fontSize:12,fontWeight:'700'}}>{season?.name||'My session'}</Text>
   <Text style={{color:'#F5F7FF',fontSize:22,fontWeight:'700',marginTop:4}}>My money</Text>
   {(financialRefreshing||financialError||syncStatus!=='live')&&<Text style={{color:palette.accent,marginTop:5}}>
     {financialRefreshing?'Updating…':financialError?'Last verified view':'Saved data · offline'}
   </Text>}
   <ProfileActivity entries={summary.entries} currency={currentRoom?.currency} pending={pending}/>
   {rows.map(({key,title,amount,Icon,heading})=>{
     const open=expanded===key;
     const color=key==='owe'&&amount?'#FDA4AF':key==='owed'&&amount?'#74D6A3':palette.accent;
     return <View key={key}>
       {heading&&<Text style={{fontSize:13,fontWeight:'700',color:'#B0BDD7',marginTop:22,marginBottom:6}}>{heading}</Text>}
       <AnimatedPressable accessibilityRole="button" accessibilityState={{expanded:open}}
         onPress={()=>{setLimit(15);setExpanded(open?'':key);}}
         style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:58,paddingVertical:9,borderBottomWidth:1,borderColor:palette.subtleBorder}}>
         <View style={{width:34,height:34,borderRadius:11,backgroundColor:palette.raised,alignItems:'center',justifyContent:'center'}}>
           <Icon size={17} color={color}/>
         </View>
         <View style={{flex:1,flexDirection:compact?'column':'row',flexWrap:'wrap',gap:4,justifyContent:'space-between'}}>
           <Text style={{color:'#F5F7FF',fontSize:14,fontWeight:'600'}}>{title}</Text>
           <Text style={{color,fontSize:16,fontWeight:'700',fontVariant:['tabular-nums']}}>{money(amount)}</Text>
         </View>
         <ChevronDown color={palette.secondary} size={16} style={{transform:[{rotate:open?'180deg':'0deg'}]}}/>
       </AnimatedPressable>
       <RollDetails open={open}>{()=>{
         const more=<Button variant="outline" title="Show more" onPress={()=>setLimit(n=>n+15)}/>;
         if(key==='settled')return <View>
           {detail('received','Cash received',summary.cashReceived)}
           {detail('adjust','Admin adjustments',summary.adjusted)}
           {detail('offset','Recorded offsets',summary.recordedSetOff)}
           {summary.transactions.slice(0,limit).map(p=>detail('pay'+p.id,who(p.fromMemberId)+' → '+who(p.toMemberId),p.amount,
             [new Date(p.approvedAt||p.createdAt).toLocaleDateString(),p.isAdminAdjustment?'Adjustment':p.method,p.offsetAllocations?.length?'Offset '+money(p.offsetAllocations.reduce((n,a)=>n+a.allocatedAmount,0)):'',p.note].filter(Boolean).join(' · ')))}
           {summary.transactions.length>limit&&more}
           {summary.currentSetOff>0&&detail('current','Mutual offsets · all sessions',summary.currentSetOff)}
           {summary.relationships.filter(r=>r.setOff>0).map(r=>detail('pair'+r.memberId,r.name,r.setOff))}
         </View>;
         if(key==='owe'||key==='owed'){
           const rows=summary.relationships.filter(r=>key==='owe'?r.owed>0:r.receivable>0);
           return <View>{rows.map(r=><AnimatedPressable key={r.memberId} accessibilityRole="button" onPress={()=>setPerson(r.memberId)} style={{minHeight:48}}>
             {detail(r.memberId,r.name,key==='owe'?r.owed:r.receivable)}
           </AnimatedPressable>)}{!rows.length&&<Text style={{color:'#B0BDD7',paddingVertical:12}}>Nothing outstanding.</Text>}</View>;
         }
         const field=key==='spent'?'share':key==='paid'?'paid':'forOthers';
         const entries=summary.entries.filter(e=>e[field]>0);
         return <View>
           {entries.slice(0,limit).map(e=>detail(e.id,e.title,e[field],new Date(e.date).toLocaleDateString()+' · Share '+money(e.share)+' · Paid '+money(e.paid)))}
           {!entries.length&&<Text style={{color:'#B0BDD7',paddingVertical:12}}>No expenses yet.</Text>}
           {entries.length>limit&&more}
         </View>;
       }}</RollDetails>
     </View>;
   })}
   {person&&<MemberInsightsModal member={members.find(m=>m.id===person)||null} onClose={()=>setPerson(null)} />}
 </Card>;
}
