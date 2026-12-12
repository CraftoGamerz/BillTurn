import { useAppTheme } from '../theme/useAppTheme';
import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';

export const Avatar: React.FC<{ size?: number; uri?: string | null; name?: string }> = ({
  size = 40,
  uri,
  name,
}) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  if (uri) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  }
  const initials = (name || '?')
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <View style={[styles.placeholder, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials}</Text>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  placeholder: {
    backgroundColor: '#5B4FDB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(91, 79, 219, 0.3)',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
