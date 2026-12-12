import React,{useCallback,useEffect,useRef,useState} from 'react';
import {View} from 'react-native';
import Animated,{Easing,ReduceMotion,runOnJS,useAnimatedStyle,useReducedMotion,useSharedValue,withTiming} from 'react-native-reanimated';

/** Keep details mounted only during disclosure. Nested rows own their own height once open. */
export function RollDetails({open,children}:{open:boolean;children:()=>React.ReactNode}) {
  const reduced=useReducedMotion();
  const [mounted,setMounted]=useState(open);
  const [natural,setNatural]=useState(false);
  const size=useSharedValue(0);
  const measured=useRef(0);
  const latest=useRef(open);
  latest.current=open;
  const finish=useCallback((expanded:boolean)=>{
    if(latest.current!==expanded)return;
    if(expanded)setNatural(true);
    else {setMounted(false);measured.current=0;}
  },[]);
  const animate=useCallback((expanded:boolean)=>{
    size.value=withTiming(expanded?measured.current:0,{
      duration:expanded?270:200,easing:Easing.inOut(Easing.cubic),reduceMotion:ReduceMotion.System
    },done=>{if(done)runOnJS(finish)(expanded);});
  },[size,finish]);
  useEffect(()=>{
    if(reduced){setMounted(open);setNatural(open);return;}
    if(open){
      setMounted(true);
      if(measured.current)animate(true);
    }else if(mounted){
      setNatural(false);
      animate(false);
    }
  },[open,mounted,animate,reduced]);
  const clip=useAnimatedStyle(()=>({height:natural ? undefined : size.value}));
  if(reduced)return open?<>{children()}</>:null;
  if(!mounted)return null;
  return <Animated.View style={[{overflow:'hidden'},clip]} pointerEvents={open?'auto':'none'}>
    <View collapsable={false} style={natural ? undefined : {position:'absolute',top:0,left:0,right:0}} onLayout={e=>{
      const h=e.nativeEvent.layout.height;
      if(h===measured.current)return;
      measured.current=h;
      if(natural)size.value=h;
      else if(latest.current)animate(true);
    }}>{children()}</View>
  </Animated.View>;
}
