import { useAppTheme } from '../theme/useAppTheme';
import React from 'react';
import { View, Pressable, StyleSheet, StyleProp, ViewStyle, LayoutChangeEvent } from 'react-native';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onLongPress?: () => void;
  delayLongPress?: number;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  onLayout?: (event: LayoutChangeEvent) => void;
}

export const Card: React.FC<CardProps> = ({ children, style, onLongPress, delayLongPress = 450, accessibilityLabel, accessibilityHint, onLayout }) => {
  const { styles, season } = useAppTheme(baseStyles);

  if (onLongPress) {
    return <Pressable style={[styles.card, season==='Winter'&&styles.ice, style]} onLayout={onLayout} onLongPress={onLongPress} delayLongPress={delayLongPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint}>{children}</Pressable>;
  }
  return <View style={[styles.card, season==='Winter'&&styles.ice, style]} onLayout={onLayout}>{children}</View>;
};

const baseStyles = StyleSheet.create({
  ice:{backgroundColor:'rgba(23,51,86,0.82)',borderWidth:1,borderColor:'rgba(145,207,255,0.24)',borderTopColor:'rgba(201,239,255,0.48)'},
  card: {
    backgroundColor: '#121B32',
    borderRadius: 12,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#293A5C',
    marginBottom: 12,

  },
});
