import { useAppTheme } from '../theme/useAppTheme';
import React, { useState, useEffect } from 'react';
import { Pressable, PressableProps, GestureResponderEvent, StyleSheet, View } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, useReducedMotion, withTiming, Easing, ReduceMotion } from 'react-native-reanimated';

const AnimatedPressableCore = Animated.createAnimatedComponent(Pressable);

interface AnimatedPressableProps extends PressableProps {
  scaleTo?: number;
  showFocusOutline?: boolean;
}

/** Keeps feedback on the UI thread and layout stable during keyboard focus. */
export const AnimatedPressable: React.FC<AnimatedPressableProps> = ({
  scaleTo = 0.96,
  showFocusOutline = true,
  style,
  onPressIn,
  onPressOut,
  onFocus, onBlur,
  children,
  ...rest
}) => {
  const { palette } = useAppTheme();
  const reducedMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  useEffect(()=>{if(rest.disabled){setPressed(false);scale.value=1;}},[rest.disabled,scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressableCore
      {...rest}
      accessibilityState={{...rest.accessibilityState,disabled:!!rest.disabled}}
      onFocus={e => { setFocused(true); onFocus?.(e); }}
      onBlur={e => { setFocused(false); setPressed(false); scale.value = 1; onBlur?.(e); }}
      style={[
        typeof style === 'function' ? style({ pressed }) : style,
        animatedStyle,
      ]}
      onPressIn={(e: GestureResponderEvent) => {
        if (typeof style==='function' || typeof children==='function') setPressed(true);
        if(!reducedMotion) scale.value = withTiming(Math.max(0.94,scaleTo), { duration: 85, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System });
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        if (typeof style==='function' || typeof children==='function') setPressed(false);
        scale.value = withTiming(1, { duration: 145, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
        onPressOut?.(e);
      }}
    >
      {typeof children==='function' ? children({pressed}) : children}
      {focused && showFocusOutline && <View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{borderWidth:1,borderRadius:12,borderColor:palette.accent}]} />}
    </AnimatedPressableCore>
  );
};
