import React, { ReactNode, useEffect } from 'react';
import { ViewStyle } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay, Easing, useReducedMotion } from 'react-native-reanimated';

interface FadeInViewProps {
  children: ReactNode;
  delay?: number;
  duration?: number;
  translateY?: number;
  style?: ViewStyle;
}

/** Fades in (and slides up slightly) when mounted. Used for staggered list/card entrances. */
export const FadeInView: React.FC<FadeInViewProps> = ({
  children,
  delay = 0,
  duration = 320,
  translateY = 16,
  style,
}) => {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(reducedMotion ? 1 : 0);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * translateY }],
  }));

  useEffect(() => {
    progress.value = reducedMotion ? 1 : withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
  }, [delay, duration, reducedMotion, progress]);

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
};
