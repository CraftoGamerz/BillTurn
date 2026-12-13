import React from 'react';
import {StyleSheet,View} from 'react-native';
import Svg,{Defs,LinearGradient,Rect,Stop} from 'react-native-svg';

// A static reflection keeps scrolling inexpensive even on lower-end Android devices.
export const WinterGloss=React.memo(function WinterGloss(){
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id="ice" x1="0%" x2="16%" y1="0%" y2="100%">
          <Stop offset="0" stopColor="#E2FBFF" stopOpacity={0.22}/>
          <Stop offset="0.42" stopColor="#ABDAFF" stopOpacity={0.055}/>
          <Stop offset="0.65" stopColor="#85B8FF" stopOpacity={0}/>
          <Stop offset="1" stopColor="#122B65" stopOpacity={0.16}/>
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#ice)"/>
    </Svg>
  </View>;
});
