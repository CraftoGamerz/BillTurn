import React from 'react';
import {Text,View} from 'react-native';
import {useAppTheme} from '../theme/useAppTheme';
import {formatMoney} from '../utils/money';

export function ProfileActivity({entries,currency,pending}:{entries:{date:number;share:number}[];currency?:string;pending:number}){
 const {palette}=useAppTheme();
 const now=Date.now();
 const own=entries.filter(e=>e.share>0);
 const sum=(items:typeof own)=>items.reduce((total,row)=>total+Math.round(row.share*100),0);
 const recent=sum(own.filter(e=>e.date>=now-7*86400000&&e.date<=now));
 const stats=[
   ['Expenses',String(own.length)],
   ['Average share',formatMoney(own.length?Math.round(sum(own)/own.length)/100:0,currency)],
   ['Last 7 days',formatMoney(recent/100,currency)],
   ['To review · all sessions',String(pending)],
 ];
 return <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:10}}>
  {stats.map(([label,value])=><View key={label} style={{flexGrow:1,flexBasis:'46%',minWidth:115,padding:12,borderRadius:12,backgroundColor:palette.surface}}>
    <Text style={{color:'#B0BDD7',fontSize:12}}>{label}</Text>
    <Text style={{color:palette.secondary,fontWeight:'700',fontSize:17,fontVariant:['tabular-nums'],marginTop:5}}>{value}</Text>
  </View>)}
 </View>;
}
