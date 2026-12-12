import React, {useEffect,useState} from 'react';
import {AccessibilityInfo,AppState,StyleSheet,View,useWindowDimensions} from 'react-native';
import Animated,{cancelAnimation,Easing,useAnimatedStyle,useSharedValue,withRepeat,withTiming} from 'react-native-reanimated';
import {useSeasonTheme,useAppTheme} from '../theme/useAppTheme';
import {useThemeStore} from '../store/useThemeStore';
import {useBillTurnStore} from '../store/useBillTurnStore';
import Svg,{Path,Ellipse,Rect} from 'react-native-svg';
export function HalloweenEmblem({color}:{color:string}) {
 return <Svg width={21} height={21} viewBox="0 0 24 24" accessible={false}><Path d="M12 6c-1-2 0-4 2-4M12 7C5 3 1 9 3 16c2 6 6 6 9 4 3 2 7 2 9-4 2-7-2-13-9-9Z" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"/><Path d="M9 8c-3 4-3 8 0 12m6-12c3 4 3 8 0 12M12 7v13" fill="none" stroke={color} strokeWidth={1.2} strokeLinecap="round"/></Svg>;
}
function Snowflake({index,width,height}:{index:number;width:number;height:number}) {
 const progress=useSharedValue(0);
 useEffect(()=>{progress.value=0;progress.value=withRepeat(withTiming(1,{duration:9500+index*431,easing:Easing.linear}),-1,false);return()=>cancelAnimation(progress);},[height]);
 const style=useAnimatedStyle(()=>{const t=(progress.value+index/18)%1;return {transform:[{translateX:(index*71%Math.max(width,1))+t*48-24+Math.sin(t*6.28+index)*9},{translateY:t*(height+30)-20}],opacity:0.18+index%3*0.08};});
 return <Animated.View style={[{position:'absolute',width:3+index%3,height:3+index%3,borderRadius:4,backgroundColor:'#EAF6FF'},style]} />;
}
/** Decoration never receives touches or accessibility focus; animation stops in the background. */
export function SeasonalAtmosphere() {
 const season=useSeasonTheme(),snow=useThemeStore(s=>s.snow),adminWinter=useBillTurnStore(s=>s.roomRules.seasonTheme==='Winter');
 const {palette}=useAppTheme();
 const {width,height}=useWindowDimensions();const [reduced,setReduced]=useState(true),[active,setActive]=useState(AppState.currentState==='active');
 useEffect(()=>{let alive=true;void AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(alive)setReduced(v);}).catch(()=>undefined);const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);const app=AppState.addEventListener('change',s=>setActive(s==='active'));return()=>{alive=false;sub.remove();app.remove();};},[]);
 return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFillObject,{overflow:'hidden'}]}>
  {season==='Summer'&&<View style={{position:'absolute',left:0,right:0,bottom:78,height:28,opacity:0.08}}><Svg width="100%" height="28" viewBox="0 0 360 28" preserveAspectRatio="none"><Path d="M0 12 Q45 0 90 12 T180 12 T270 12 T360 12 M0 23 Q45 11 90 23 T180 23 T270 23 T360 23" fill="none" stroke="#A5E3C2" strokeWidth="1.5"/></Svg></View>}
  {season==='Winter'&&adminWinter&&snow&&!reduced&&active&&Array.from({length:18},(_,i)=><Snowflake key={i} index={i} width={width} height={height} />)}
  {season==='Halloween'&&<View style={{position:'absolute',right:12,bottom:78,width:92,height:48,opacity:0.07}}><Svg width="92" height="48" viewBox="0 0 92 48"><Ellipse cx="17" cy="32" rx="12" ry="11" fill="none" stroke={palette.accent} strokeWidth="1.4"/><Path d="M17 21c-1-3 0-5 2-6m-5 8c-4 5-4 11 0 18m6-18c4 5 4 11 0 18" fill="none" stroke={palette.accent} strokeWidth="1.2" strokeLinecap="round"/><Rect x="40" y="25" width="8" height="18" rx="1" fill="none" stroke={palette.accent} strokeWidth="1.4"/><Path d="M44 23c-5-4-1-8 0-10 2 3 4 7 0 10M60 17l-7-7 3 12 7-1 5 4 5-4 7 1 3-12-7 7-5-5-3 3-3-3-5 5Z" fill="none" stroke={palette.accent} strokeWidth="1.3" strokeLinejoin="round"/></Svg></View>}
 </View>;
}
