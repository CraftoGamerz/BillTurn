import React from 'react';
import { Text, TextStyle } from 'react-native';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  duration?: number;
  style?: TextStyle | TextStyle[];
  prefix?: string;
}

/** Stable formatted amount. Native Text avoids unsupported animated text props on Android. */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({ value, decimals = 2, duration = 550, style, prefix = '' }) => {
  void duration;
  return <Text style={style}>{`${prefix}${Number.isFinite(value) ? value.toFixed(decimals) : (0).toFixed(decimals)}`}</Text>;
};
