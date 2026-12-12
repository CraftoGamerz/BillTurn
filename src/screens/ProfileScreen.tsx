import { FinancialSummary } from '../components/FinancialSummary';
import { ProfileActivity } from '../components/ProfileActivity';
import { formatError } from '../utils/errorHelpers';
import { MoreMenuSheet } from '../components/MoreMenuSheet';
import { ActionCenterSheet } from '../components/ActionCenterSheet';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { User, Shield, LogOut, Pencil, Copy, Check, RefreshCcw, Settings2, ReceiptText, Users, RotateCw } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import { FadeInView } from '../components/FadeInView';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { ZoomableImageModal } from '../components/ZoomableImageModal';

export const ProfileScreen: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const [showMore, setShowMore] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const user = useBillTurnStore((state) => state.user);
  const currentMember = useBillTurnStore((state) => state.currentMember);
  const currentRoom = useBillTurnStore((state) => state.currentRoom);
  const updateMemberDisplayName = useBillTurnStore((state) => state.updateMemberDisplayName);
  const leaveRoom = useBillTurnStore((state) => state.leaveRoom);
  const signOut = useBillTurnStore((state) => state.signOut);
  const navigation = useNavigation<any>();

  const [displayNameInput, setDisplayNameInput] = useState(currentMember?.displayName || '');
  const [copiedRoomId, setCopiedRoomId] = useState(false);
  const [showProfilePhoto, setShowProfilePhoto] = useState(false);


  const handleUpdateName = async () => {
    if (!currentMember || !displayNameInput.trim()) return;
    try {
      await updateMemberDisplayName(currentMember.id, displayNameInput.trim());
    } catch (error: any) {
      Alert.alert('Cannot save name', formatError(error));
    }
  };

  const handleCopyRoomId = async () => {
    if (!currentRoom?.id) return;
    await Clipboard.setStringAsync(currentRoom.id);
    setCopiedRoomId(true);
    setTimeout(() => setCopiedRoomId(false), 2000);
  };

  const handleLeaveRoom = () => {
    Alert.alert('Leave this room?', 'You will stop receiving shared expenses and task updates.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave room', style: 'destructive', onPress: async () => {
        try { await leaveRoom(); } catch (error: any) { Alert.alert('Cannot leave room', formatError(error)); }
      } },
    ]);
  };

  const handleSignOutGoogle = () => {
    Alert.alert('Sign out of Google?', 'This signs you out of BillTurn on this device. Your room data stays saved on the server, so you can sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: async () => {
        try {
          await signOut();
        } catch (error: any) {
          Alert.alert('Cannot sign out', formatError(error));
        }
      } },
    ]);
  };

  return (
    <View style={styles.container}>
      
      <View style={styles.flex}>
      <KeyboardAwareScrollView enableOnAndroid={true} extraScrollHeight={Platform.OS === 'ios' ? 40 : 60} enableAutomaticScroll={true} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <FadeInView delay={30} duration={360}>
        <Card style={styles.profileCard}>
          <View style={styles.avatarRow}>
            {user?.photoURL ? (
              <AnimatedPressable onPress={() => setShowProfilePhoto(true)} scaleTo={0.94} accessibilityRole="imagebutton" accessibilityLabel="Open profile photo viewer">
                <Image source={{ uri: user.photoURL }} style={styles.avatar} />
              </AnimatedPressable>
            ) : (
              <View style={[styles.avatar, styles.placeholderAvatar]}>
                <User size={30} color={themeColor("#FFFFFF")} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{currentMember?.displayName}</Text>
              <Text style={styles.email}>{currentMember?.gmail || user?.email}</Text>
              <View style={styles.roleTag}>
                <Shield size={12} color={themeColor("#C4BCFF")} />
                <Text style={styles.roleText}>{currentRoom?.ownerIds.includes(currentMember?.userId||'')?'CREATOR':currentMember?.role.toUpperCase()}</Text>
              </View>
            </View>
          </View>
        </Card>
        </FadeInView>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}><Button title="Action center" variant="outline" onPress={() => setShowActions(true)} style={{ flex: 1 }} /><Button title="More" variant="outline" onPress={() => setShowMore(true)} style={{ flex: 1 }} /></View>

        <FinancialSummary />
        <ProfileActivity />


        <Card>
          <Text style={styles.cardTitle}>Personal settings</Text>
          <Text style={styles.cardSub}>Manage home mode, sessions and room sync.</Text>
          <Button title="Settings" onPress={() => navigation.navigate('Settings')} icon={<Settings2 size={16} color={themeColor("#FFFFFF")} />} style={{ marginTop: 12 }} />
        </Card>

        {/* Room Invitation Code */}
        <Card>
          <Text style={styles.cardTitle}>Room invite code</Text>
          <Text style={styles.cardSub}>Share this Room ID with roommates to let them join your room:</Text>

          <View style={styles.roomCodeBox}>
            <Text style={styles.roomCodeText}>{currentRoom?.id}</Text>
            <AnimatedPressable style={styles.copyBtn} onPress={handleCopyRoomId} scaleTo={0.92}>
              {copiedRoomId ? <Check size={16} color={themeColor("#74D6A3")} /> : <Copy size={16} color={themeColor("#A89AFF")} />}
              <Text style={styles.copyText}>{copiedRoomId ? 'Copied' : 'Copy'}</Text>
            </AnimatedPressable>
          </View>
        </Card>

        {/* Edit Display Name */}
        <Card>
          <Text style={styles.cardTitle}>Display name</Text>
          <Input
            label="Display Name"
            value={displayNameInput}
            onChangeText={setDisplayNameInput}
            placeholder="Your name"
          />
          <Button title="Save name" onPress={handleUpdateName} icon={<Pencil size={16} color={themeColor("#FFFFFF")} />} />
        </Card>

        <Button
          title="Sign out of Google"
          variant="outline"
          onPress={handleSignOutGoogle}
          icon={<RefreshCcw size={16} color={themeColor("#FF8A8A")} />}
          style={{ marginTop: 12 }}
        />
        <Button
          title="Leave room"
          variant="danger"
          onPress={handleLeaveRoom}
          icon={<LogOut size={18} color={themeColor("#FFFFFF")} />}
          style={{ marginTop: 12 }}
        />
        <Text style={{ color: themeColor("#9BAAC8"), textAlign: 'center', fontSize: 12, marginTop: 28, marginBottom: 16 }}>Created by COC FUN</Text>
      </KeyboardAwareScrollView>
      </View>
      <MoreMenuSheet visible={showMore} onClose={() => setShowMore(false)} />
      <ActionCenterSheet visible={showActions} onClose={() => setShowActions(false)} />
      <ZoomableImageModal visible={showProfilePhoto} uri={user?.photoURL} title="Your profile photo" onClose={() => setShowProfilePhoto(false)} />
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080D1C',
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    padding: 16,
    paddingBottom: 100,
  },
  profileCard: {
    paddingHorizontal: 0, backgroundColor: 'transparent', borderWidth: 0, marginBottom: 8,
  },
  snapshotCard: { marginBottom: 12 },
  snapshotHeader: { flexWrap: 'wrap', flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  snapshotSession: { maxWidth: 110, color: '#8FBEFF', fontSize: 10, fontWeight: '600', textAlign: 'right' },
  snapshotStats: { flexDirection: 'row', gap: 8, marginTop: 6 },
  snapshotStat: { flex: 1, minHeight: 82, padding: 9, borderRadius: 12, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C' },
  snapshotIcon: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#121B32', marginBottom: 6 },
  snapshotValue: { color: '#F5F7FF', fontSize: 18, fontWeight: '700' },
  snapshotLabel: { color: '#9BAAC8', fontSize: 10, lineHeight: 13, marginTop: 2 },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#293A5C',
  },
  placeholderAvatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    color: '#F5F7FF',
    fontSize: 23,
    fontWeight: '700',
  },
  email: {
    color: '#B0BDD7',
    fontSize: 13,
    marginTop: 2,
  },
  roleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(91, 79, 219, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  roleText: {
    color: '#C4BCFF',
    fontSize: 11,
    fontWeight: '700',
  },
  cardTitle: {
    color: '#F5F7FF',
    fontSize: 15,
    fontWeight: '700',
  },
  cardSub: {
    color: '#B0BDD7',
    fontSize: 12,
    marginTop: 2,
    marginBottom: 10,
  },
  roomCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0D1529',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#293A5C',
  },
  roomCodeText: {
    flex: 1, minWidth: 0,
    color: '#F5F7FF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1,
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
});
