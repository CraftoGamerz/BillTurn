import { useAppTheme } from '../theme/useAppTheme';
import React from 'react';
import { ScrollView, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { AnimatedPressable } from './AnimatedPressable';

export interface ChipOption {
  key: string;
  label: string;
}

interface FilterChipsProps {
  options: ChipOption[];
  value: string;
  onChange: (key: string) => void;
  leading?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Reusable horizontal chip filter row with an optional leading toggle chip. */
export const FilterChips: React.FC<FilterChipsProps> = ({ options, value, onChange, leading, style }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.row, style, {height:undefined,minHeight:44}]}
      contentContainerStyle={styles.rowContent}
    >
      {leading}
      {options.map((opt) => {
        const active = value === opt.key;
        return (
          <AnimatedPressable
            key={opt.key}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onChange(opt.key)}
            scaleTo={0.94}
            hitSlop={{top:4,bottom:4}}
            accessibilityRole="button"
            accessibilityLabel={`Filter by ${opt.label}`}
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>{opt.label}</Text>
          </AnimatedPressable>
        );
      })}
    </ScrollView>
  );
};

const baseStyles = StyleSheet.create({
  row: {
    flexGrow: 0,
    marginBottom: 8,
  },
  rowContent: {
    paddingHorizontal: 16,
    paddingVertical: 3,
    alignItems: 'center',
  },
  chip: {
    flexShrink: 0,
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#0D1529',
    borderWidth: 1,
    borderColor: '#293A5C',
    marginRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipActive: {
    backgroundColor: '#1B2743',
    borderColor: '#A89AFF',
  },
  chipText: {
    flexShrink: 0,
    color: '#B0BDD7',
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
});

/** Convenience helper to build options arrays. */
export function chipOption(key: string, label: string): ChipOption {
  return { key, label };
}
