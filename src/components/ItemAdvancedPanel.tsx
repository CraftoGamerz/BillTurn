import React,{useMemo,useState} from 'react';
import {View,Text,PanResponder} from 'react-native';
import {ExpenseItem} from '../types';
import {calculateConsumerCost,calculateItemTotal} from '../services/expenseService';
import {ChevronDown,ReceiptText} from 'lucide-react-native';
import {reassignItem} from '../services/settlementPolicy';
import {AnimatedPressable} from './AnimatedPressable';
import {MoneyField} from './MoneyField';
import {useAppTheme} from '../theme/useAppTheme';

export function ItemAdvancedPanel({copyNumber,children,payerContent,item,names,currency,onChange,onFocus}:{copyNumber?:number;payerContent?:React.ReactNode;children:React.ReactNode;item:ExpenseItem;names:Record<string,string>;currency:string;onChange:(i:ExpenseItem)=>void;onFocus:(t:any)=>void}) {
 const label=copyNumber?`${item.name} · ${copyNumber}`:item.name;
 const [expanded,setExpanded]=useState(false),[page,setPage]=useState(0),[balancing,setBalancing]=useState(''),[error,setError]=useState('');const {palette}=useAppTheme();
 const pan=useMemo(()=>PanResponder.create({onMoveShouldSetPanResponder:(_,g)=>Math.abs(g.dx)>28&&Math.abs(g.dx)>Math.abs(g.dy)*2,onMoveShouldSetPanResponderCapture:(_,g)=>Math.abs(g.dx)>28&&Math.abs(g.dx)>Math.abs(g.dy)*2,onPanResponderRelease:(_,g)=>{if(Math.abs(g.dx)>45){setExpanded(true);setPage(p=>Math.max(0,Math.min(2,p+(g.dx<0?1:-1))));}}}),[]);
 const balance=item.consumers.some(c=>c.memberId===balancing)?balancing:item.consumers[item.consumers.length-1]?.memberId;
 const paid=(item.payerAllocations||[]).reduce((sum,a)=>sum+Math.round(a.amount*100),0),total=calculateItemTotal(item);
 const funded=item.payerAllocations?.length&&paid===Math.round(total*100);
 return <View {...pan.panHandlers} style={{marginBottom:12}}>
  <AnimatedPressable accessibilityRole="button" accessibilityLabel={`${expanded?'Collapse':'Expand'} ${label} item`} accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)} style={{padding:14,minHeight:76,borderRadius:16,borderWidth:1,borderColor:palette.border,backgroundColor:palette.card,gap:7}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:10}}><ReceiptText size={18} color={palette.accent}/><Text numberOfLines={1} style={{flex:1,color:'#F5F7FF',fontSize:16,fontWeight:'700'}}>{label}</Text><Text style={{color:palette.accent,fontWeight:'700'}}>{currency}{total.toFixed(2)}</Text><ChevronDown size={18} color={palette.accent} style={{transform:[{rotate:expanded?'180deg':'0deg'}]}}/></View>
   <Text numberOfLines={2} style={{color:funded?'#B0BDD7':'#E8C57D',fontSize:12}}>{item.consumers.length} people · {item.payerAllocations===undefined?'Item payers not recorded':funded?`Paid by ${item.payerAllocations.filter(a=>a.amount>0).map(a=>names[a.memberId]||'Member').join(', ')}`:'Choose payers / check amounts'}</Text>
  </AnimatedPressable>
  {expanded&&<>
  <View style={{flexDirection:'row',gap:8,marginVertical:8}}>{['People','Who paid','Split'].map((label,i)=><AnimatedPressable key={label} accessibilityRole="tab" accessibilityState={{selected:page===i}} onPress={()=>setPage(i)} style={{flex:1,minHeight:44,justifyContent:'center',padding:10,borderBottomWidth:2,borderColor:page===i?palette.accent:palette.border}}><Text style={{color:page===i?palette.accent:'#B0BDD7',fontWeight:'700'}}>{label}</Text></AnimatedPressable>)}</View>
  {page===0?children:page===1?<View style={{backgroundColor:palette.card,borderRadius:16}}>{payerContent || <Text style={{padding:14,color:palette.accent}}>Use “Set payers for each item” to record payments for this older expense.</Text>}</View>:<View style={{padding:14,gap:12,backgroundColor:palette.card,borderRadius:16}}>
   <Text style={{color:'#F5F7FF',fontWeight:'700'}}>{item.name} · exact shares</Text><Text style={{color:'#B0BDD7',lineHeight:19}}>Adjust who consumes how much. The item total and its actual payers stay unchanged. Swipe right to return.</Text>
   {item.consumers.length<2?<Text style={{color:palette.accent}}>Add another participant to split this item.</Text>:<>
    <Text style={{color:'#B0BDD7'}}>Who receives the remaining share?</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{item.consumers.map(c=><AnimatedPressable key={c.memberId} accessibilityRole="radio" accessibilityState={{selected:balance===c.memberId}} onPress={()=>setBalancing(c.memberId)} style={{padding:10,minHeight:44,borderRadius:14,backgroundColor:balance===c.memberId?palette.primary:palette.raised}}><Text style={{color:'#F5F7FF'}}>{names[c.memberId]||'Member'}</Text></AnimatedPressable>)}</View>
    {item.consumers.map(c=><View key={c.memberId} style={{flexDirection:'row',alignItems:'center',gap:10}}><Text style={{flex:1,color:'#F5F7FF'}}>{names[c.memberId]||'Member'}{c.memberId===balance?' · remainder':''}</Text><MoneyField amount={calculateConsumerCost(item,c.memberId)} editable={c.memberId!==balance} accessibilityLabel={`${item.name}: share for ${names[c.memberId]||'member'}`} onFocus={e=>onFocus(e.target)} onAmountChange={amount=>{try{onChange(reassignItem(item,c.memberId,amount,balance));setError('');}catch(e){setError((e as Error).message);}}} style={{width:105,minHeight:44,padding:10,color:'#F5F7FF',borderWidth:1,borderColor:palette.border,borderRadius:10}}/></View>)}
   </>}
   {!!error&&<Text style={{color:'#FCA5A5'}}>{error}</Text>}
   {!!item.assignedAmounts&&<AnimatedPressable onPress={()=>{onChange({...item,assignedAmounts:undefined});setError('');}} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:palette.accent}}>Reset calculated shares</Text></AnimatedPressable>}
  </View>}
 </>}
 </View>;
}
