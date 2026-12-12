import { formatError } from '../utils/errorHelpers';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Platform } from 'react-native';
import { create } from 'zustand';
import { CheckCircle2, XCircle, Info, AlertTriangle } from 'lucide-react-native';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastState {
  message: string | null;
  type: ToastType;
  visible: boolean;
  show: (message: string, type?: ToastType) => void;
  hide: () => void;
}

/** Tiny global toast store — fire from anywhere with `useToastStore.getState().show(...)`. */
export const useToastStore = create<ToastState>((set) => ({
  message: null,
  type: 'info',
  visible: false,
  show: (message, type = 'info') => set({ message: type === 'error' ? formatError(message) : message, type, visible: true }),
  hide: () => set({ visible: false, message: null }),
}));

const TOAST_THEMES: Record<ToastType, { icon: React.ReactNode; bg: string; border: string }> = {
  success: { icon: <CheckCircle2 size={20} color="#74D6A3" />, bg: 'rgba(116, 214, 163, 0.18)', border: '#74D6A3' },
  error: { icon: <XCircle size={20} color="#FF6B6B" />, bg: 'rgba(255,107,107,0.18)', border: '#FF6B6B' },
  warning: { icon: <AlertTriangle size={20} color="#E8C57D" />, bg: 'rgba(232, 197, 125, 0.18)', border: '#E8C57D' },
  info: { icon: <Info size={20} color="#8FBEFF" />, bg: 'rgba(143, 190, 255, 0.18)', border: '#8FBEFF' },
};

/** Mount once in the root navigator. Slide-up pill, auto-dismisses. */
export const ToastHost: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const message = useToastStore((s) => s.message);
  const type = useToastStore((s) => s.type);
  const visible = useToastStore((s) => s.visible);
  const hide = useToastStore((s) => s.hide);

  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(48)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible || !message) return;
    opacity.stopAnimation(); translateY.stopAnimation();
    opacity.setValue(0);
    translateY.setValue(48);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.spring(translateY, { toValue: 0, friction: 8, useNativeDriver: true }),
    ]).start();

    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 48, duration: 200, useNativeDriver: true }),
      ]).start(({finished}) => {if(finished)hide();});
    }, type === 'error' ? 5000 : 3000);

    return () => {
      opacity.stopAnimation(); translateY.stopAnimation();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [visible, message, type, opacity, translateY, hide]);

  if (!visible || !message) return null;

  const theme = TOAST_THEMES[type];
  return (
    <Animated.View pointerEvents="none" style={[styles.host, { opacity, transform: [{ translateY }] }]}>
      <View accessible accessibilityLiveRegion="polite" style={[styles.toast, { backgroundColor: theme.bg, borderColor: theme.border }]}>
        {theme.icon}
        <Text style={styles.text}>{message}</Text>
      </View>
    </Animated.View>
  );
};

const baseStyles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: Platform.OS === 'ios' ? 116 : 104,
    zIndex: 2000,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    maxWidth: '100%',
  },
  text: {
    color: '#F5F7FF',
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
  },
});
