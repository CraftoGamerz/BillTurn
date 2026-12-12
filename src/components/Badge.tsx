import { useAppTheme } from '../theme/useAppTheme';
﻿import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export const Badge: React.FC<{ label: string; color?: string; bg?: string }> = ({
  label,
  color = '#A89AFF',
  bg = 'rgba(168, 154, 255, 0.15)',
}) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor: color }]}>
      <Text style={[styles.text, { color }]}>{label}</Text>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
  },
});
