import { WinterGloss } from './WinterGloss';
import { formatError } from '../utils/errorHelpers';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useState, useRef } from 'react';
import { Alert, Text, StyleSheet, ActivityIndicator, ViewStyle, TextStyle, StyleProp } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AnimatedPressable } from './AnimatedPressable';

interface ButtonProps {
  title: string;
  onPress: () => void | Promise<void>;
  onError?: (e: unknown) => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
  accessibilityLabel?: string;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  onError,
  variant = 'primary',
  disabled = false,
  style,
  textStyle,
  icon,
  accessibilityLabel,
}) => {
  const { styles, color: themeColor, season } = useAppTheme(baseStyles);
  const glossy=season==='Winter'&&!disabled&&variant!=='danger';

  const busy = useRef(false);
  const [loading, setLoading] = useState(false);

  const handlePress = async () => {
    if (disabled || busy.current) return;
    busy.current = true;
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      setLoading(true);
      await onPress();
    } catch (e) {
      console.error(e);
      if (onError) onError(e);
      else Alert.alert('Could not complete action', formatError(e));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  const getBackgroundColor = () => {
    if (disabled) return themeColor("#293A5C");
    switch (variant) {
      case 'secondary':
        return themeColor("#293A5C");
      case 'danger':
        return themeColor("#E11D48");
      case 'outline':
        return 'transparent';
      default:
        return themeColor("#4F46C8");
    }
  };

  return (
    <AnimatedPressable
      style={[
        styles.button,
        { backgroundColor: getBackgroundColor() },
        variant === 'outline' && styles.outline,
        glossy&&styles.ice,
        glossy&&variant==='outline'&&{backgroundColor:'rgba(83,145,211,0.14)'},
        (disabled || loading) && styles.disabled,
        style,
      ]}
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityState={{disabled:disabled||loading,busy:loading}}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
    >
      {glossy&&<WinterGloss/>}
      {loading ? (
        <ActivityIndicator color={themeColor("#FFFFFF")} size="small" />
      ) : (
        <>
          {icon}
          <Text style={[styles.text, textStyle]}>{title}</Text>
        </>
      )}
    </AnimatedPressable>
  );
};

const baseStyles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    minHeight: 48,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 8,
    minWidth: 0,
    alignSelf: 'stretch',
  },
  ice:{overflow:'hidden',borderWidth:1,borderColor:'rgba(161,216,255,0.36)',borderTopColor:'rgba(226,250,255,0.68)'},
  outline: {
    borderWidth: 1,
    borderColor: '#394B70',
  },
  disabled: {
    opacity: 0.5,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
  },
});
