import React, { createContext, useCallback, useContext, useMemo, useEffect, useRef } from 'react';
import { View, Pressable, StyleProp, ViewStyle, ScrollView, FlatList, Keyboard } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring, withTiming, ReduceMotion, SharedValue } from 'react-native-reanimated';
import { useAppTheme } from '../theme/useAppTheme';
import { shouldCollapsePanel } from '../services/panelGesture';
const PanelContext = createContext<{touchScrollY: SharedValue<number>; rootScrollY: SharedValue<number>; pan: ReturnType<typeof Gesture.Pan>}|null>(null);
export function usePanelBackdrop() { return useSharedValue(1); }
export function PanelBackdrop({progress}:{progress:SharedValue<number>}) {
 const fade=useAnimatedStyle(()=>({opacity:1-progress.value}));
 return <Animated.View pointerEvents="none" style={[{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'rgba(0,0,0,0.6)'},fade]} />;
}
/** Each scroll owner reports its own offset; nested list touches do not overwrite it with the outer offset. */
function trackedScroll(Component: any) {
 return React.forwardRef<any,any>((props,ref)=>{
  const panel=useContext(PanelContext); const offset=useSharedValue(0);
  const {panelRoot=false,preventPanelCollapse=false,...nativeProps}=props;
  const native=useMemo(()=>{
   const gesture=Gesture.Native();
   if(!panel)return gesture;
   // A bounded catalogue owns its entire gesture, even when it reaches the top.
   if(preventPanelCollapse)return gesture.disallowInterruption(true).blocksExternalGesture(panel.pan);
   return gesture.simultaneousWithExternalGesture(panel.pan).onTouchesDown(()=>{if(!props.horizontal)panel.touchScrollY.value=Math.max(offset.value,panel.rootScrollY.value);});
  },[panel?.pan,props.horizontal,preventPanelCollapse]);
  const content=<Component {...nativeProps} ref={ref} bounces={false} overScrollMode="never" scrollEventThrottle={16}
   onTouchStart={(e:any)=>{if(panel&&!props.horizontal){panel.touchScrollY.value=Math.max(offset.value,panel.rootScrollY.value);e.stopPropagation();}props.onTouchStart?.(e);}}
   onScroll={(e:any)=>{if(!props.horizontal){offset.value=Math.max(0,e.nativeEvent.contentOffset.y);if(panel&&panelRoot)panel.rootScrollY.value=offset.value;}props.onScroll?.(e);}} />;
  return panel?<GestureDetector gesture={native}>{content}</GestureDetector>:content;
 });
}
export const PanelScrollView=trackedScroll(ScrollView);
export const PanelFlatList=trackedScroll(FlatList);
export const PanelKeyboardScrollView=trackedScroll(KeyboardAwareScrollView);
/** UI-thread drag; scrolling wins unless a downward gesture starts at the top. No React updates per frame. */
export function SmartBottomPanel({ children, style, onClose, disabled = false, visible=true, progress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onClose: () => void; disabled?: boolean; visible?:boolean; progress?:SharedValue<number> }) {
 const { palette } = useAppTheme();
 const reducedMotion=useReducedMotion();
 const y=useSharedValue(0),height=useSharedValue(0),entrance=useSharedValue(reducedMotion?0:1),closing=useSharedValue(false),touchScrollY=useSharedValue(0);
 const startX=useSharedValue(0),startY=useSharedValue(0),rootScrollY=useSharedValue(0);
 const shown=useRef(visible);shown.current=visible;
 const resetTimer=useRef<ReturnType<typeof setTimeout>>();
 useEffect(()=>()=>{clearTimeout(resetTimer.current);},[]);
 useEffect(()=>{
  if (!visible) {
   clearTimeout(resetTimer.current);
   height.value=0; entrance.value=reducedMotion?0:1;
   closing.value=false; touchScrollY.value=0; rootScrollY.value=0; y.value=0;
  }
 },[visible,reducedMotion]);
 const finish=useCallback(()=>{
  Keyboard.dismiss();clearTimeout(resetTimer.current);
  // Navigation may veto closing to protect an unsaved draft. Restore only if still visible/mounted.
  resetTimer.current=setTimeout(()=>{if(shown.current){closing.value=false;y.value=withSpring(0,{damping:24,stiffness:260,reduceMotion:ReduceMotion.System});}},250);
  onClose();
 },[onClose]);
 const settle=(distance:number,velocity:number)=>{
  'worklet';
  if(closing.value)return;
  if(shouldCollapsePanel(distance,velocity,height.value)){
   closing.value=true;
   y.value=withTiming(height.value,{duration:180,reduceMotion:ReduceMotion.System},done=>{if(done)runOnJS(finish)();});
  }else y.value=withSpring(0,{damping:30,stiffness:280,overshootClamping:true,velocity,reduceMotion:ReduceMotion.System});
 };
 const pan=Gesture.Pan().enabled(!disabled).manualActivation(true)
  .onTouchesDown(e=>{const t=e.allTouches[0];if(!t)return;startX.value=t.absoluteX;startY.value=t.absoluteY;})
  .onTouchesMove((e,state)=>{
   const t=e.allTouches[0];if(!t)return;const dx=t.absoluteX-startX.value,dy=t.absoluteY-startY.value;
   if(touchScrollY.value>1||dy < -10||Math.abs(dx)>Math.max(12,Math.abs(dy)))state.fail();
   else if(dy>12)state.activate();
  })
  .onUpdate(e=>{if(!closing.value)y.value=Math.max(0,e.absoluteY-startY.value);})
  .onEnd(e=>settle(y.value,e.velocityY))
  .onFinalize((_e,success)=>{if(!success&&!closing.value&&y.value>0)y.value=withSpring(0,{damping:30,stiffness:280,overshootClamping:true,reduceMotion:ReduceMotion.System});});
 const handle=Gesture.Pan().enabled(!disabled).activeOffsetY([-8,8]).failOffsetX([-20,20])
  .onBegin(e=>{startY.value=e.absoluteY;})
  .onUpdate(e=>{if(!closing.value)y.value=Math.max(0,e.absoluteY-startY.value);})
  .onEnd(e=>settle(y.value,e.velocityY))
  .onFinalize((_e,success)=>{if(!success&&!closing.value&&y.value>0)y.value=withSpring(0,{damping:30,stiffness:280,overshootClamping:true,reduceMotion:ReduceMotion.System});});
 useDerivedValue(()=>{
  if(progress)progress.value=Math.min(1,entrance.value+y.value/Math.max(1,height.value));
 });
 const animated=useAnimatedStyle(()=>({
  opacity:height.value>0?1:0,
  transform:[{translateY:y.value+height.value*entrance.value}],
 }));
 return <Animated.View key={visible?'open':'closed'} onLayout={e=>{
   const measured=e.nativeEvent.layout.height;
   if(!shown.current||measured<=0)return;
   const first=height.value===0;
   height.value=measured;
   if(first)entrance.value=withTiming(0,{duration:290,easing:Easing.out(Easing.cubic),reduceMotion:ReduceMotion.System});
  }} style={[style,animated]}>
  <GestureHandlerRootView style={{flexGrow:1,flexShrink:1}}>
  <PanelContext.Provider value={{touchScrollY,rootScrollY,pan}}>
   <GestureDetector gesture={handle}><Pressable disabled={disabled} onPress={finish} accessibilityRole="button" accessibilityLabel="Close panel; or drag down" style={{height:36,alignItems:'center',justifyContent:'center'}}><View style={{width:42,height:4,borderRadius:2,backgroundColor:palette.border}} /></Pressable></GestureDetector>
   <GestureDetector gesture={pan}><Animated.View style={{flexGrow:1,flexShrink:1}}>{children}</Animated.View></GestureDetector>
  </PanelContext.Provider>
 </GestureHandlerRootView>
 </Animated.View>;
}
