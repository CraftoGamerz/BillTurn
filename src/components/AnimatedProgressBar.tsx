import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';

interface AnimatedProgressBarProps {
  /** 0–100 */
  progress: number;
  color: string;
  height?: number;
  trackColor?: string;
}

/** Smoothly animates the fill width toward `progress` whenever it changes. */
export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  progress,
  color,
  height = 8,
  trackColor = '#0D1529',
}) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const clamped = Math.max(0, Math.min(100, progress));
  const pct = useSharedValue(clamped);

  useEffect(() => {
    pct.value = withTiming(clamped, { duration: 650, easing: Easing.out(Easing.cubic) });
  }, [clamped]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${pct.value}%`,
    backgroundColor: color,
  }));

  return (
    <View style={[styles.track, { height, borderRadius: height / 2, backgroundColor: trackColor }]}>
      <Animated.View style={[styles.fill, { borderRadius: height / 2 }, fillStyle]} />
    </View>
  );
};

const baseStyles = StyleSheet.create({
  track: {
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
