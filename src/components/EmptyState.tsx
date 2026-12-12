import { useAppTheme } from '../theme/useAppTheme';
import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Reusable icon + title + subtitle (+ optional CTA) for empty lists. */
export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, subtitle, action, style }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconBox}>{icon}</View>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  iconBox: { marginBottom: 12 },
  title: {
    color: '#F5F7FF',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    color: '#B0BDD7',
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
  },
  action: {
    marginTop: 16,
  },
});
