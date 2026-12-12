import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { RotateCcw, X } from 'lucide-react-native';
import { AnimatedPressable } from './AnimatedPressable';

interface ZoomableImageModalProps {
  visible: boolean;
  uri: string | null | undefined;
  onClose: () => void;
  title?: string;
}

const clamp = (value: number, minimum: number, maximum: number) => {
  'worklet';
  return Math.min(maximum, Math.max(minimum, value));
};

export const ZoomableImageModal: React.FC<ZoomableImageModalProps> = ({
  visible,
  uri,
  onClose,
  title = 'Photo',
}) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const { width, height } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const [imageLoading, setImageLoading] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageError, setImageError] = useState('');
  const progress = useSharedValue(0);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      setImageLoading(true);
      setImageFailed(false);
      setImageError('');
      scale.value = 1;
      savedScale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
      savedX.value = 0;
      savedY.value = 0;
      progress.value = withTiming(1, { duration: 180 });
      return;
    }
    if (mounted) {
      progress.value = withTiming(0, { duration: 150 }, (finished) => {
        if (finished) runOnJS(setMounted)(false);
      });
    }
  }, [mounted, progress, savedScale, savedX, savedY, scale, translateX, translateY, uri, visible]);

  const resetImage = () => {
    scale.value = withSpring(1, { damping: 18, stiffness: 240 });
    savedScale.value = 1;
    translateX.value = withSpring(0, { damping: 18, stiffness: 240 });
    translateY.value = withSpring(0, { damping: 18, stiffness: 240 });
    savedX.value = 0;
    savedY.value = 0;
  };

  const pinch = useMemo(() => Gesture.Pinch()
    .onStart(() => {
      savedScale.value = scale.value;
    })
    .onUpdate((event) => {
      scale.value = clamp(savedScale.value * event.scale, 1, 5);
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1.02) {
        scale.value = withSpring(1);
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
        savedX.value = 0;
        savedY.value = 0;
      }
    }), [savedScale, savedX, savedY, scale, translateX, translateY]);

  const pan = useMemo(() => Gesture.Pan()
    .minDistance(2)
    .onStart(() => {
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    })
    .onUpdate((event) => {
      if (scale.value <= 1) return;
      const horizontalLimit = Math.max(0, (width * (scale.value - 1)) / 2);
      const verticalLimit = Math.max(0, (height * 0.72 * (scale.value - 1)) / 2);
      translateX.value = clamp(savedX.value + event.translationX, -horizontalLimit, horizontalLimit);
      translateY.value = clamp(savedY.value + event.translationY, -verticalLimit, verticalLimit);
    })
    .onEnd(() => {
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    }), [height, savedX, savedY, scale, translateX, translateY, width]);

  const doubleTap = useMemo(() => Gesture.Tap()
    .numberOfTaps(2)
    .maxDuration(260)
    .onEnd(() => {
      if (scale.value > 1.05) {
        scale.value = withSpring(1);
        savedScale.value = 1;
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
        savedX.value = 0;
        savedY.value = 0;
      } else {
        scale.value = withSpring(2.5, { damping: 18, stiffness: 220 });
        savedScale.value = 2.5;
      }
    }), [savedScale, savedX, savedY, scale, translateX, translateY]);

  const gesture = useMemo(() => Gesture.Simultaneous(pinch, pan, doubleTap), [doubleTap, pan, pinch]);
  const overlayStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const stageStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.94, 1]) }],
  }));
  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  if (!mounted || !uri) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
      accessibilityViewIsModal
      hardwareAccelerated
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
      <Animated.View style={[styles.overlay, overlayStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close photo viewer" />
        <View style={styles.header} pointerEvents="box-none">
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          <View style={styles.headerActions}>
            <AnimatedPressable style={styles.iconButton} onPress={resetImage} scaleTo={0.88} accessibilityLabel="Reset photo zoom">
              <RotateCcw size={19} color={themeColor("#F5F7FF")} />
            </AnimatedPressable>
            <AnimatedPressable style={styles.iconButton} onPress={onClose} scaleTo={0.88} accessibilityLabel="Close photo viewer">
              <X size={22} color={themeColor("#F5F7FF")} />
            </AnimatedPressable>
          </View>
        </View>
        <Animated.View style={[styles.stage, stageStyle]}>
          {imageLoading && !imageFailed && <View pointerEvents="none" style={styles.imageState}><ActivityIndicator size="large" color={themeColor("#C4BCFF")} /><Text style={styles.imageStateText}>Loading photo…</Text></View>}
          {imageFailed && <View style={styles.imageState}><Text style={styles.imageErrorTitle}>Photo unavailable</Text><Text style={styles.imageStateText}>{imageError}</Text></View>}
          <GestureDetector gesture={gesture}>
            <Animated.Image source={{ uri }} style={[styles.image, imageStyle, imageFailed && styles.hiddenImage]} resizeMode="contain" onLoad={() => { setImageLoading(false); setImageFailed(false); }} onError={() => { setImageLoading(false); setImageFailed(true); setImageError('This profile photo could not be opened.'); }} accessibilityRole="image" accessibilityLabel={title} />
          </GestureDetector>
        </Animated.View>
        <Text style={styles.hint}>Pinch or double-tap to zoom · drag to inspect</Text>
      </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
};

const baseStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3, 3, 8, 0.96)',
    justifyContent: 'center',
  },
  header: {
    position: 'absolute',
    zIndex: 3,
    top: 0,
    left: 0,
    right: 0,
    minHeight: 86,
    paddingTop: 36,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(3, 3, 8, 0.5)',
  },
  title: { flex: 1, color: '#F5F7FF', fontSize: 15, fontWeight: '700' },
  headerActions: { flexDirection: 'row', gap: 8, marginLeft: 12 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  stage: { width: '100%', height: '78%', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  hiddenImage: { opacity: 0 },
  imageState: { ...StyleSheet.absoluteFillObject, zIndex: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  imageErrorTitle: { color: '#FCA5A5', fontSize: 16, fontWeight: '600', marginBottom: 6 },
  imageStateText: { color: '#B0BDD7', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 },
  hint: {
    position: 'absolute',
    bottom: 34,
    alignSelf: 'center',
    color: '#DBE3F7',
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(20, 20, 31, 0.85)',
  },
});
