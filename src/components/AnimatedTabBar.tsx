import {useTyping} from './useTyping';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Keyboard, StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable } from './AnimatedPressable';
import { useBillTurnStore } from '../store/useBillTurnStore';

interface AnimatedTabBarProps {
  state: any;
  navigation: any;
  descriptors: any;
}

function TabHighlight({selected,style}:{selected:boolean;style:StyleProp<ViewStyle>}) {
  const progress = useSharedValue(selected ? 1 : 0);
  const motion = useAnimatedStyle(()=>({opacity:progress.value,transform:[{scaleX:0.76+0.24*progress.value}]}));
  useEffect(()=>{
    progress.value=withTiming(selected?1:0,{duration:165,easing:Easing.out(Easing.cubic),reduceMotion:ReduceMotion.System});
  },[selected,progress]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject,style,motion]} />;
}

/**
 * Custom animated bottom tab bar for the Material Top Tab navigator.
 * Each tab gets springy press feedback via AnimatedPressable, an icon bubble
 * that lights up when active; labels sit outside the selected icon pill.
 */
export const AnimatedTabBar: React.FC<AnimatedTabBarProps> = ({ state, navigation, descriptors }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const insets = useSafeAreaInsets();
  const currentMember = useBillTurnStore((s) => s.currentMember);
  const payments = useBillTurnStore((s) => s.payments);
  const tasks = useBillTurnStore((s) => s.tasks);
  const ready = useBillTurnStore(s=>s.financialReady);
  const typing=useTyping();
  const pendingPaymentCount = React.useMemo(()=>payments.filter((payment) => payment.status === 'pending' && payment.toMemberId === currentMember?.id).length,[payments,currentMember?.id]);
  const taskAttentionCount = tasks.filter((task) => task.status === 'pending' && task.currentTurnMemberId === currentMember?.id).length;

  if(typing)return null;
  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {state.routes.map((route: any, index: number) => {
        const { options } = descriptors[route.key];
        const isFocused = state.index === index;
        const color = isFocused ? themeColor("#C4BCFF") : themeColor("#B0BDD7");

        const label =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : options.title ?? route.name;
        const attentionCount = !ready ? 0 : route.name === 'Payments' ? pendingPaymentCount : route.name === 'Tasks' ? taskAttentionCount : 0;

        const onPress = () => {
          Keyboard.dismiss();
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const onLongPress = () => {
          navigation.emit({ type: 'tabLongPress', target: route.key });
        };

        return (
          <AnimatedPressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: isFocused }}
            onPress={onPress}
            onLongPress={onLongPress}
            scaleTo={0.96}
            showFocusOutline={false}
            style={[styles.tab,isFocused&&{backgroundColor:themeColor('#1B2743')}]}
          >
            <View collapsable={false} style={styles.iconBubble}>
              <TabHighlight selected={isFocused} style={styles.tabActive} />
              {options.tabBarIcon ? options.tabBarIcon({ focused: isFocused, color }) : null}
              {attentionCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{attentionCount > 9 ? '9+' : attentionCount}</Text></View>}
            </View>
            <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: isFocused ? themeColor("#C4BCFF") : themeColor("#B0BDD7"), fontSize: 11, fontWeight: isFocused ? '700' : '500', paddingHorizontal: 2 }}>{label}</Text>
          </AnimatedPressable>
        );
      })}
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#0D1529',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    paddingTop: 7,
    paddingHorizontal: 8,
  },
  tab: {
    flex: 1,
    minHeight: 58,
    borderWidth: 1, borderColor: 'transparent', minWidth: 0,
    marginHorizontal: 1,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  tabActive: {
    top: -6, left: '28%', right: '28%', height: 3, borderRadius:2,
    backgroundColor: '#A89AFF',
  },
  iconBubble: {
    width: 52,
    height: 32,
    maxWidth:'100%',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: { position: 'absolute', top: -3, right: 0, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: '#BE2546', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1, borderColor: '#0D1529' },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700' },
});
