import {useTyping} from './useTyping';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {showAddMenu} from '../services/fabPolicy';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useState } from 'react';
import { View, StyleSheet, Animated, Text, Pressable } from 'react-native';
import { Plus, ReceiptText, WalletCards } from 'lucide-react-native';
import { useNavigation, useNavigationState } from '@react-navigation/native';
import { PaymentModal } from './PaymentModal';
import { AnimatedPressable } from './AnimatedPressable';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { calculateMemberNet } from '../services/expenseService';

export const FAB: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const insets = useSafeAreaInsets();
  const financialReady = useBillTurnStore(s=>s.financialReady);
  const [isOpen, setIsOpen] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [animation] = useState(new Animated.Value(0));
  const navigation = useNavigation<any>();

  const currentMember = useBillTurnStore(state => state.currentMember);
  const currentRoom = useBillTurnStore(state => state.currentRoom);
  const expenses = useBillTurnStore(state => state.expenses);
  const payments = useBillTurnStore(state => state.payments);

  const typing=useTyping();
  const { net } = React.useMemo(()=>calculateMemberNet(expenses, currentMember?.id || '', payments),[expenses,currentMember?.id,payments]);

  const today = new Date().toDateString();
  const madePaymentToday = payments.some(p => p.seasonId===currentRoom?.activeSeasonId && p.fromMemberId === currentMember?.id && new Date(p.createdAt).toDateString() === today);
  const shouldShowBadge = financialReady && net < 0 && !madePaymentToday;

  const toggleMenu = () => {
    const toValue = isOpen ? 0 : 1;
    Animated.spring(animation, {
      toValue,
      friction: 5,
      useNativeDriver: true,
    }).start();
    setIsOpen(!isOpen);
  };

  const closeMenu = () => {
    if (isOpen) toggleMenu();
  };

  const goToAddExpense = () => {
    closeMenu();
    navigation.navigate('AddExpense');
  };

  const openAddPayment = () => {
    closeMenu();
    setShowPaymentModal(true);
  };

  const rotation = animation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  const expenseTranslateY = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -58],
  });

  const paymentTranslateY = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -108],
  });

  const opacity = animation.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0, 1],
  });

  return (
    <View style={styles.container} pointerEvents="box-none">
      {!typing && isOpen && <Pressable style={[StyleSheet.absoluteFill, styles.menuBackdrop]} onPress={toggleMenu} />}

      {!typing && <View style={[styles.dial,{bottom:82+Math.max(8,insets.bottom)}]}>
        {isOpen && <Animated.View style={[styles.item, { transform: [{ translateY: paymentTranslateY }], opacity }]}>
          <Text style={styles.label}>Add Payment</Text>
          <AnimatedPressable style={[styles.button, styles.subButton]} onPress={openAddPayment} scaleTo={0.85} accessibilityRole="button" accessibilityLabel="Add payment">
            <WalletCards size={20} color={themeColor("#FFFFFF")} />
            {shouldShowBadge && <View style={styles.badge}><Text style={styles.badgeText}>1</Text></View>}
          </AnimatedPressable>
        </Animated.View>}

        {isOpen && <Animated.View style={[styles.item, { transform: [{ translateY: expenseTranslateY }], opacity }]}>
          <Text style={styles.label}>Add Expense</Text>
          <AnimatedPressable style={[styles.button, styles.subButton]} onPress={goToAddExpense} scaleTo={0.85} accessibilityRole="button" accessibilityLabel="Add expense">
            <ReceiptText size={20} color={themeColor("#FFFFFF")} />
          </AnimatedPressable>
        </Animated.View>}

        <AnimatedPressable style={[styles.button, styles.mainButton]} onPress={toggleMenu} scaleTo={0.85} accessibilityRole="button" accessibilityLabel={isOpen ? 'Close add menu' : 'Open add expense or payment menu'}>
          <Animated.View style={{ transform: [{ rotate: rotation }] }}>
            <Plus size={28} color={themeColor("#FFFFFF")} />
          </Animated.View>
          {!isOpen && shouldShowBadge && <View style={styles.badge}><Text style={styles.badgeText}>1</Text></View>}
        </AnimatedPressable>
      </View>}

      <PaymentModal visible={showPaymentModal} onClose={() => setShowPaymentModal(false)} />
    </View>
  );
};

const baseStyles = StyleSheet.create({
  // Full-screen so the tap-to-close backdrop covers the entire screen.
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 20,
  },
  dial: {
    position: 'absolute',
    right: 20,
    bottom: 80,
    alignItems: 'center',
    width: 56,
    height: 56,
  },
  menuBackdrop: { backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  button: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#080D1C',
  },
  badgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  mainButton: {
    backgroundColor: '#5B4FDB',
    shadowColor: '#5B4FDB',
    shadowOpacity: 0.5,
    shadowRadius: 16,
  },
  subButton: {
    backgroundColor: '#1B2743',
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  item: {
    position: 'absolute',
    right: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    width: 230,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    backgroundColor: '#1B2743',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
});

/* ------------------------------------------------------------------ */
/*  Scoped FAB — hidden on modals (AddExpense) and auth                 */
/* ------------------------------------------------------------------ */

/** The parent tab route is usable before lazy child state is available. */
export const RootFAB: React.FC = () => {
  const show = useNavigationState(showAddMenu);
  return show ? <FAB /> : null;
};
