import React from 'react';
import {Text,View} from 'react-native';
import {Minus,Plus} from 'lucide-react-native';
import {AnimatedPressable} from './AnimatedPressable';
import {useAppTheme} from '../theme/useAppTheme';

type Props={name:string;count:number;full:boolean;onAdd:()=>void;onRemove:()=>void};
export function LineStepper({name,count,full,onAdd,onRemove}:Props){
  const {color}=useAppTheme();
  const button=(add:boolean)=>{
    const Icon=add?Plus:Minus;
    const disabled=add?full:!count;
    return <AnimatedPressable accessibilityRole="button" accessibilityLabel={add?'Add another '+name:'Remove last '+name}
      disabled={disabled} onPress={add?onAdd:onRemove}
      style={{width:44,minHeight:44,alignItems:'center',justifyContent:'center',opacity:disabled?0.35:1}}>
      <Icon size={18} color={color('#C4BCFF')}/>
    </AnimatedPressable>;
  };
  return <View style={{flexDirection:'row',alignItems:'center',borderRadius:14,backgroundColor:color('#1B2743')}}>
    {button(false)}
    <Text accessibilityLiveRegion="polite" style={{color:color('#F5F7FF'),fontWeight:'700',fontVariant:['tabular-nums'],minWidth:16,textAlign:'center'}}>{count}</Text>
    {button(true)}
  </View>;
}
