import { formatError } from '../utils/errorHelpers';
import { PanelBackdrop, usePanelBackdrop, SmartBottomPanel, PanelScrollView } from './SmartBottomPanel';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useState } from 'react';
import { Modal, View, Text, StyleSheet, Pressable, Alert, ScrollView, Switch } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { AnimatedPressable } from './AnimatedPressable';
import { Avatar } from './Avatar';
import {
  Building2, CheckSquare, Shield, Settings2, Copy, LogOut, Check, ChevronRight, X,
} from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';

interface MoreMenuSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Animated slide-up sheet with the room's advanced options (opened from the TopBar ⋯). */
export const MoreMenuSheet: React.FC<MoreMenuSheetProps> = ({ visible, onClose }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);
  const panelProgress = usePanelBackdrop();

  const user = useBillTurnStore((s) => s.user);
  const currentMember = useBillTurnStore((s) => s.currentMember);
  const currentRoom = useBillTurnStore((s) => s.currentRoom);
  const leaveRoom = useBillTurnStore((s) => s.leaveRoom);

  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [homeBusy,setHomeBusy] = useState(false);
  const canHome = !!currentMember && (currentRoom?.ownerIds.includes(currentMember.userId) || currentMember.canManageHomeMode!==false);
  const [copied, setCopied] = useState(false);

  const isCreator=!!currentMember?.isActive&&!!currentRoom?.ownerIds.includes(currentMember.userId);const isAdmin = isCreator||currentMember?.role === 'admin';

  const go = (screen: string) => {
    onClose();
    if (screen === 'Payments' || screen === 'Tasks') {
      navigation.navigate('MainTabs', { screen });
      return;
    }
    navigation.navigate(screen);
  };

  const handleCopy = async () => {
    if (!currentRoom?.id) return;
    await Clipboard.setStringAsync(currentRoom.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLeave = () => Alert.alert('Leave this room?', 'You can join again later with the room code.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Leave room', style: 'destructive', onPress: async () => {
      try { await leaveRoom(); } catch (error: any) { Alert.alert('Cannot leave room', formatError(error)); }
    } },
  ]);

  const menuItems = [
    { label: 'My rooms', icon: Building2, screen: 'Rooms' },
    { label: 'Settings', icon: Settings2, screen: 'Settings' },
    { label: 'Tasks', icon: CheckSquare, screen: 'Tasks' },
    ...(isAdmin ? [{ label: 'Room admin', icon: Shield, screen: 'Admin' }] : []),
  ];

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <PanelBackdrop progress={panelProgress} />
        <SmartBottomPanel progress={panelProgress} visible={visible} onClose={onClose} disabled={false} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>More</Text>
            <AnimatedPressable style={styles.closeBtn} onPress={onClose} scaleTo={0.85} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close menu">
              <X size={18} color={themeColor("#B0BDD7")} />
            </AnimatedPressable>
          </View>

          <PanelScrollView keyboardShouldPersistTaps="handled">
          <View style={[styles.menuCard,{flexDirection:'row',alignItems:'center',gap:12}]}>
            <View style={{flex:1,minWidth:0}}><Text style={styles.cardTitle}>Home Mode</Text><Text style={styles.memberName}>{canHome?'Exclude yourself from default food selection.':'Managed by the room creator.'}</Text></View>
            <Switch accessibilityLabel="Home mode" disabled={!canHome||homeBusy} value={currentMember?.homeMode===true} onValueChange={async value=>{if(!currentMember)return;setHomeBusy(true);try{await useBillTurnStore.getState().updateMemberHomeMode(currentMember.id,value);}catch(error){Alert.alert('Cannot change Home Mode',formatError(error));}finally{setHomeBusy(false);}}} trackColor={{false:themeColor('#293A5C'),true:themeColor('#5B4FDB')}} thumbColor="#FFFFFF" />
          </View>
          <View style={styles.roomCard}>
            <Avatar
              size={44}
              uri={user?.photoURL || currentMember?.avatarUrl}
              name={currentMember?.displayName || user?.displayName || ''}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.roomName}>{currentRoom?.name || 'My Room'}</Text>
              <Text style={styles.memberName}>{currentMember?.displayName || user?.displayName}</Text>
              {isAdmin && <Text style={styles.adminBadge}>{isCreator?'Room creator':'Room admin'}</Text>}
            </View>
          </View>

          <View style={styles.menuCard}>
            {menuItems.map((item, idx) => {
              const IconComp = item.icon;
              return (
                <AnimatedPressable
                  key={item.label}
                  style={[styles.menuRow, idx < menuItems.length - 1 && styles.menuRowBordered]}
                  onPress={() => go(item.screen)}
                  scaleTo={0.97}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                >
                  <View style={styles.menuIcon}>
                    <IconComp size={18} color={themeColor("#A89AFF")} />
                  </View>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                  <ChevronRight size={18} color={themeColor("#9BAAC8")} />
                </AnimatedPressable>
              );
            })}
          </View>

          <View style={styles.menuCard}>
            <Text style={styles.cardTitle}>Room invite code</Text>
            <View style={styles.inviteRow}>
              <Text style={styles.inviteCode} numberOfLines={1}>{currentRoom?.id}</Text>
              <AnimatedPressable style={styles.copyBtn} onPress={handleCopy} scaleTo={0.92} accessibilityRole="button" accessibilityLabel="Copy room invite code">
                {copied ? <Check size={16} color={themeColor("#74D6A3")} /> : <Copy size={16} color={themeColor("#A89AFF")} />}
                <Text style={styles.copyText}>{copied ? 'Copied' : 'Copy'}</Text>
              </AnimatedPressable>
            </View>
          </View>

          <AnimatedPressable style={styles.leaveBtn} onPress={handleLeave} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Leave room">
            <LogOut size={18} color={themeColor("#FF6B6B")} />
            <Text style={styles.leaveText}>Leave room</Text>
          </AnimatedPressable>
          </PanelScrollView>
        </SmartBottomPanel>
      </View>
    </Modal>
  );
};

const baseStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: '#0D1529',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#394B70',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitle: {
    color: '#F5F7FF',
    fontSize: 18,
    fontWeight: '600',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#1B2743',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#1B2743',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    marginBottom: 12,
  },
  roomName: {
    color: '#F5F7FF',
    fontSize: 16,
    fontWeight: '600',
  },
  memberName: {
    color: '#B0BDD7',
    fontSize: 12,
    marginTop: 1,
  },
  adminBadge: {
    color: '#C4BCFF',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 3,
  },
  menuCard: {
    backgroundColor: '#1B2743',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    marginBottom: 12,
  },
  cardTitle: {
    color: '#F5F7FF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    gap: 12,
  },
  menuRowBordered: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(168, 154, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flex: 1,
    color: '#F5F7FF',
    fontSize: 14,
    fontWeight: '600',
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0D1529',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#293A5C',
    gap: 10,
  },
  inviteCode: {
    color: '#F5F7FF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
    flex: 1,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  copyText: {
    color: '#C4BCFF',
    fontSize: 12,
    fontWeight: '600',
  },
  leaveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.3)',
    borderRadius: 12,
    paddingVertical: 14,
  },
  leaveText: {
    color: '#FF6B6B',
    fontSize: 15,
    fontWeight: '700',
  },
});
