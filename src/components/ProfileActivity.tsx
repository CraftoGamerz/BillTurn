import React,{useState} from 'react';
import {View,Text} from 'react-native';
import {CalendarDays,ReceiptText,Calculator,Bell,ChevronDown} from 'lucide-react-native';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {calculateExpenseMemberShares} from '../services/expenseService';
import {personalAverage} from '../services/financialSummary';
import {useAppTheme} from '../theme/useAppTheme';
import {Card} from './Card';
import {AnimatedPressable} from './AnimatedPressable';
export function ProfileActivity(){
 const {expenses,payments,currentMember,currentRoom}=useBillTurnStore();const {palette}=useAppTheme();const [open,setOpen]=useState(false);
 const id=currentMember?.id||'',currency=currentRoom?.currency||'₹',now=Date.now();
 const current=expenses.filter(e=>e.seasonId===currentRoom?.activeSeasonId&&e.kind!=='loan');
 const entries=current.filter(e=>(calculateExpenseMemberShares(e)[id]||0)>0);
 const recent=entries.filter(e=>e.date>=now-7*86400000&&e.date<=now).reduce((s,e)=>s+(calculateExpenseMemberShares(e)[id]||0),0);
 const metrics=[{title:'My last 7 days',value:currency+recent.toFixed(2),Icon:CalendarDays},{title:'My expense entries',value:String(entries.length),Icon:ReceiptText},{title:'Average share per expense',value:currency+personalAverage(current,id).average.toFixed(2),Icon:Calculator},{title:'Payments to review',value:String(payments.filter(p=>p.status==='pending'&&p.toMemberId===id).length),Icon:Bell}];
 return <Card><AnimatedPressable onPress={()=>setOpen(!open)} accessibilityRole="button" accessibilityState={{expanded:open}} style={{minHeight:48,flexDirection:'row',alignItems:'center',gap:10}}><CalendarDays size={20} color={palette.accent}/><Text style={{flex:1,color:'#F5F7FF',fontSize:18,fontWeight:'700'}}>My activity</Text><ChevronDown size={20} color={palette.accent}/></AnimatedPressable>{open&&<><Text style={{color:'#B0BDD7',fontSize:12,marginBottom:12}}>Spending stats for the current session. Review count includes pending payments from all sessions.</Text>{metrics.map(({title,value,Icon})=><View key={title} style={{flexDirection:'row',gap:12,paddingVertical:12,alignItems:'center'}}><Icon size={19} color={palette.accent}/><Text style={{flex:1,color:'#B0BDD7'}}>{title}</Text><Text style={{color:'#F5F7FF',fontWeight:'700',fontSize:17}}>{value}</Text></View>)}</>}</Card>;
}
