import React, {useEffect,useId,useState} from 'react';
import {AccessibilityInfo,AppState,DimensionValue,ScrollView,StyleProp,StyleSheet,View,ViewStyle} from 'react-native';
import Animated,{cancelAnimation,Easing,SharedValue,useAnimatedStyle,useSharedValue,withRepeat,withTiming} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg,{Defs,LinearGradient,Rect,Stop} from 'react-native-svg';
import {useAppTheme} from '../theme/useAppTheme';

function ShimmerBlock({progress,width,height,radius=4,style}:{progress:SharedValue<number>;width:DimensionValue;height:number;radius?:number;style?:StyleProp<ViewStyle>}) {
 const {color}=useAppTheme();const measured=useSharedValue(120);const gradient='shimmer'+useId().replace(/[^a-z0-9]/gi,'');
 const band=240;
 const motion=useAnimatedStyle(()=>({transform:[{translateX:progress.value*(measured.value+band*2)-band},{rotate:'45deg'}]}));
 return <View onLayout={e=>{measured.value=e.nativeEvent.layout.width;}} style={[{width,height,borderRadius:radius,backgroundColor:color('rgba(27,39,67,0.45)'),overflow:'hidden'},style]}>
  <Animated.View pointerEvents="none" style={[{position:'absolute',left:0,top:-Math.max(60,height),width:band,height:Math.max(160,height*4)},motion]}>
   <Svg width="100%" height="100%"><Defs><LinearGradient id={gradient} x1="0%" y1="0%" x2="100%" y2="0%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0"/><Stop offset="0.25" stopColor="#FFFFFF" stopOpacity="0.015"/><Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.08"/><Stop offset="0.75" stopColor="#FFFFFF" stopOpacity="0.015"/><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0"/></LinearGradient></Defs><Rect width="100%" height="100%" fill={'url(#'+gradient+')'}/></Svg>
  </Animated.View>
 </View>;
}

/** One shared UI-thread shimmer; placeholders mirror Home, including the typography metrics. */
export function RootSkeleton({standalone=false}:{standalone?:boolean}) {
 const {palette}=useAppTheme();const insets=useSafeAreaInsets();const progress=useSharedValue(0);
 const [reduced,setReduced]=useState(true),[active,setActive]=useState(AppState.currentState==='active');
 useEffect(()=>{let alive=true;void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(alive)setReduced(value);}).catch(()=>undefined);const motion=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced),app=AppState.addEventListener('change',value=>setActive(value==='active'));return()=>{alive=false;motion.remove();app.remove();};},[]);
 useEffect(()=>{cancelAnimation(progress);progress.value=0;if(active&&!reduced)progress.value=withRepeat(withTiming(1,{duration: 1900,easing:Easing.linear}),-1,false);return()=>cancelAnimation(progress);},[active,reduced]);
 const block=(width:DimensionValue,height:number,style?:StyleProp<ViewStyle>,radius=4)=><ShimmerBlock progress={progress} width={width} height={height} style={style} radius={radius}/>;
 return <ScrollView pointerEvents="none" scrollEnabled={false} accessible accessibilityRole="progressbar" accessibilityLabel="Checking your latest balances" contentContainerStyle={[styles.content,{paddingTop:standalone?insets.top+16:16}]} style={{flex:1,backgroundColor:palette.background}}>
  <View style={styles.hero}><View style={{flex:1,minWidth:0,gap:9}}>{block('88%',25)}</View>{block(78,26,undefined,8)}</View>
  <View style={[styles.balance,{backgroundColor:palette.background}]}>
   {block('48%',10)}{block('65%',46,{marginVertical:12})}{block('36%',12,{marginBottom:10})}
   <View style={[styles.balanceBottom,{borderColor:palette.subtleBorder}]}>{[0,1,2].map(i=><View key={i} style={{flex:1,minWidth:0,gap:7}}>{block('66%',9)}{block('88%',17)}</View>)}</View>
  </View>
  <View style={styles.actions}>{block('48%',44,undefined,12)}{block('48%',44,undefined,12)}</View>
  <View style={styles.members}>{block(72,11)}<View style={{flex:1,flexDirection:'row',gap:8,justifyContent:'space-evenly'}}>{[0,1,2].map(i=><View key={i}>{block(36,36,undefined,18)}</View>)}</View></View>
  {block('100%',175,undefined,16)}
 </ScrollView>;
}
const styles=StyleSheet.create({
 content:{width:'100%',maxWidth:760,alignSelf:'center',padding:16,paddingBottom:100},
 hero:{flexDirection:'row',alignItems:'flex-start',gap:16,marginBottom:20},
 balance:{padding:0,marginBottom:16},
 balanceBottom:{flexDirection:'row',gap:14,borderTopWidth:1,paddingTop:14},
 actions:{flexDirection:'row',justifyContent:'space-between',marginBottom:20},
 metrics:{flexDirection:'row',flexWrap:'wrap',columnGap:16,rowGap:18,marginBottom:20},
 metric:{flexBasis:'46%',flexGrow:1,minWidth:110,paddingVertical:4},
 insight:{paddingVertical:12,borderTopWidth:1,marginBottom:14},
 members:{flexDirection:'row',alignItems:'center',gap:16,marginBottom:16},
});
