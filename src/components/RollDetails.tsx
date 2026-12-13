import React,{useCallback,useLayoutEffect,useRef,useState} from 'react';
import {StyleSheet,View} from 'react-native';
import Animated,{Easing,ReduceMotion,runOnJS,useAnimatedStyle,useReducedMotion,useSharedValue,withTiming} from 'react-native-reanimated';

/** The content never switches between normal and absolute layout mid-transition. */
export function RollDetails({open,children}:{open:boolean;children:()=>React.ReactNode}) {
  const reduced=useReducedMotion();
  const [mounted,setMounted]=useState(open);
  const height=useSharedValue(0);
  const measured=useRef(0);
  const generation=useRef(0);
  const latest=useRef(open);
  const finish=useCallback((token:number)=>{
    if(latest.current || generation.current!==token)return;
    measured.current=0;
    setMounted(false);
  },[]);
  const expand=useCallback((target:number)=>{
    height.value=withTiming(target,{duration:240,easing:Easing.out(Easing.cubic),reduceMotion:ReduceMotion.System});
  },[height]);
  useLayoutEffect(()=>{
    latest.current=open;
    const token=++generation.current;
    if(reduced)return;
    if(open){
      setMounted(true);
      if(measured.current)expand(measured.current);
    }else if(mounted){
      height.value=withTiming(0,{duration:190,easing:Easing.inOut(Easing.cubic),reduceMotion:ReduceMotion.System},
        done=>{if(done)runOnJS(finish)(token);});
    }
  },[open,mounted,reduced,height,expand,finish]);
  const clip=useAnimatedStyle(()=>({height:height.value}));
  if(reduced)return open?<>{children()}</>:null;
  if(!mounted)return null;
  return <Animated.View style={[styles.clip,clip]} pointerEvents={open?'auto':'none'}
    importantForAccessibility={open?'auto':'no-hide-descendants'}>
    <View collapsable={false} style={styles.content} onLayout={event=>{
      const next=event.nativeEvent.layout.height;
      if(next===measured.current)return;
      const first=measured.current===0;
      measured.current=next;
      if(!latest.current)return;
      // Nested disclosures already animate their own height. Follow without restarting timing.
      if(first)expand(next);
      else height.value=next;
    }}>{children()}</View>
  </Animated.View>;
}
const styles=StyleSheet.create({
  clip:{overflow:'hidden'},
  content:{position:'absolute',top:0,left:0,right:0},
});
