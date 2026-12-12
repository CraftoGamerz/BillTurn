import {selectItemPayer} from '../services/itemPayerSelection';
import {Check} from 'lucide-react-native';
import React from 'react';
import {View, Text} from 'react-native';
import {Member, PayerAllocation} from '../types';
import {calculatePayerAllocations} from '../services/expenseService';
import {useAppTheme} from '../theme/useAppTheme';
import {AnimatedPressable} from './AnimatedPressable';
import {MoneyField} from './MoneyField';

export function ItemPayers({name,total,allocations,members,currency,onChange,onFocus,replaceDefault=false}:{replaceDefault?:boolean;name:string;total:number;allocations:PayerAllocation[];members:Member[];currency:string;onChange:(a:PayerAllocation[],equal:boolean)=>void;onFocus:(target:any)=>void}) {
 const {palette}=useAppTheme();
 const ids=allocations.map(a=>a.memberId),sum=allocations.reduce((s,a)=>s+Math.round(a.amount*100),0);
 const equal=(next:string[])=>onChange(calculatePayerAllocations(total,next,'equal'),true);
 return <View style={{padding:14,marginTop:4,marginBottom:16,borderTopWidth:1,borderColor:palette.border,gap:10}}>
  <Text style={{color:'#F5F7FF',fontWeight:'700'}}>Who paid for this item?</Text>
  <Text style={{color:'#B0BDD7',fontSize:12}}>Only {name}. Total {currency}{total.toFixed(2)}. {replaceDefault?'Tap a person to replace your default payment. Then tap others to share it.':'Tap people to add or remove payers.'}</Text>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{members.filter(m=>m.isActive||ids.includes(m.id)).map(m=><AnimatedPressable key={m.id} accessibilityRole="checkbox" accessibilityState={{checked:ids.includes(m.id)}} accessibilityLabel={`${m.displayName} paid for ${name}`} onPress={()=>equal(selectItemPayer(ids,m.id,replaceDefault))} style={{minHeight:44,paddingHorizontal:12,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:6,maxWidth:'100%',borderRadius:8,borderWidth:1,borderColor:ids.includes(m.id)?palette.accent:palette.border,backgroundColor:ids.includes(m.id)?palette.primary:palette.card}}>{ids.includes(m.id)&&<Check size={16} color='#FFF'/>}<Text style={{color:'#F5F7FF',flexShrink:1}}>{m.displayName}</Text></AnimatedPressable>)}</View>
  {allocations.length>1&&allocations.map(a=><View key={a.memberId} style={{flexDirection:'row',alignItems:'center',gap:12}}><Text style={{color:'#F5F7FF',flex:1}}>{members.find(m=>m.id===a.memberId)?.displayName||'Member'} paid</Text><MoneyField accessibilityLabel={`${name}: amount paid by ${members.find(m=>m.id===a.memberId)?.displayName||'member'}`} amount={a.amount} onAmountChange={amount=>onChange(allocations.map(v=>v.memberId===a.memberId?{...v,amount}:v),false)} onFocus={e=>onFocus(e.target)} style={{color:'#F5F7FF',minHeight:44,width:110,padding:10,borderWidth:1,borderColor:palette.border,borderRadius:10}}/></View>)}
  {!!ids.length&&<AnimatedPressable onPress={()=>equal(ids)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:palette.accent}}>Split item payment equally</Text></AnimatedPressable>}
  {ids.length===1&&<Text style={{color:palette.accent}}>This payer covers the full item total.</Text>}
  {(!ids.length||sum!==Math.round(total*100))&&<Text accessibilityLiveRegion="polite" style={{color:'#FCA5A5'}}>Assign exactly {currency}{total.toFixed(2)}. Edit the amounts or split equally without changing payers.</Text>}
 </View>;
}
