import {useNavigation,useRoute} from '@react-navigation/native';
import {useReducedMotion} from 'react-native-reanimated';
import {AccessSettings} from '../components/AccessSettings';
import {RoomList} from '../components/RoomList';
import {roomCode} from '../services/roomPolicy';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Animated, Image, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Card } from '../components/Card';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { initGoogleSignIn, signInWithGoogle } from '../services/firebase';
import { formatError } from '../utils/errorHelpers';
import {
  LogIn, PlusCircle, ChevronRight, Users, ChevronLeft,
} from 'lucide-react-native';

const APP_ICON = require('../../assets/icon.png');

export const AuthScreen: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const insets = useSafeAreaInsets();
  const user = useBillTurnStore((s) => s.user);
  const signOut = useBillTurnStore((s) => s.signOut);
  const createRoom = useBillTurnStore((s) => s.createRoom);
  const joinRoom = useBillTurnStore((s) => s.joinRoom);
  const navigation=useNavigation<any>();
  const route=useRoute<any>();
  const invite=route.params?.invite as string|undefined;
  const current=useBillTurnStore(s=>s.currentRoom);
  const reduced=useReducedMotion();
  const syncError = useBillTurnStore((s) => s.syncError);
  const findAndLoadUserRoom = useBillTurnStore((s) => s.findAndLoadUserRoom);

  const [roomNameInput, setRoomNameInput] = useState('');
  const [joinRoomIdInput, setJoinRoomIdInput] = useState('');
  const [mode, setMode] = useState<'welcome' | 'signup' | 'create' | 'join'>(user&&invite?'join':'welcome');
  const [isLoading, setIsLoading] = useState(false);

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const signingIn = useRef(false);
  const submitting = useRef(false);

  React.useEffect(() => {
    initGoogleSignIn();
  }, []);

  React.useEffect(()=>{
    if (user && invite) {setJoinRoomIdInput(invite);setMode('join');}
  },[invite,route.params?.request,user?.uid]);
  const switchMode = (newMode: typeof mode) => {
    setMode(newMode);
    fadeAnim.setValue(reduced?1:0.6);
    if (!reduced) Animated.timing(fadeAnim,{toValue:1,duration:160,useNativeDriver:true}).start();
  };

  const handleGoogleSignIn = async () => {
    if (signingIn.current) return;
    signingIn.current = true;
    try {
      setIsLoading(true);
      // When switching accounts, clear the current Google + Firebase session first
      // so the native account picker actually reappears (otherwise Google reuses
      // the already-signed-in account and "switching" is a no-op).
      if (user) {
        await signOut();
      }
      await signInWithGoogle(); // Auth observer owns identity and room loading.
    } catch (error: any) {
      if (error?.code === 'SIGN_IN_CANCELLED' || error?.code === 'IN_PROGRESS') return;
      Alert.alert('Login Failed', formatError(error));
    } finally {
      signingIn.current = false;
      setIsLoading(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!user) {
      Alert.alert('Please sign up', 'Please sign in with Google first to create a room.');
      return;
    }
    if (!roomNameInput.trim() || submitting.current) return;
    submitting.current=true;
    try {
      setIsLoading(true);
      await createRoom(roomNameInput.trim());
    } catch (error: any) {
      Alert.alert('Error', formatError(error));
    } finally {
      submitting.current=false;
      setIsLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!user) {
      Alert.alert('Please sign up', 'Please sign in with Google first to join a room.');
      return;
    }
    if (!joinRoomIdInput.trim() || submitting.current) return;
    submitting.current=true;
    try {
      setIsLoading(true);
      const code=roomCode(joinRoomIdInput);
      if(!code){Alert.alert('Invalid invite','Paste the full BillTurn link or room code.');return;}
      if(current?.id===code){navigation.goBack();return;}
      const success = await joinRoom(code);
      if (!success) {
        Alert.alert('Error', 'Room not found or could not join');
      }
    } catch (error: any) {
      Alert.alert('Error', formatError(error));
    } finally {
      submitting.current=false;
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 40,
            flexGrow: 1,
            justifyContent: 'center'
          }
        ]}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        {current ? <AnimatedPressable accessibilityRole="button" accessibilityLabel="Back to room" style={[styles.backBtn,{minHeight:44}]} onPress={()=>navigation.goBack()} disabled={isLoading}>
          <ChevronLeft size={20} color={themeColor('#C4BCFF')}/><Text numberOfLines={1} style={styles.backText}>{current.name}</Text>
        </AnimatedPressable> : <View style={styles.heroSection}>
          <View style={styles.logoContainer}>
            <Image source={APP_ICON} style={styles.logo} />
          </View>
          <Text style={styles.appName}>BillTurn</Text>
          <Text style={styles.tagline}>
            Split bills, settle balances and share chores.
          </Text>
        </View>}

        <Animated.View style={[styles.animatedCard, { opacity: fadeAnim }]}>
          {mode==='signup' && <Card style={styles.card}>
            <Text style={styles.cardTitle}>Create your account</Text>
            <Text style={styles.cardSub}>Choose a Google account to sign up. BillTurn uses your name and profile photo in rooms you join. Room members can see your account email.</Text>
            <Button title="Sign up with Google" disabled={isLoading} onPress={handleGoogleSignIn}/>
            <Button title="Already registered? Sign in" variant="outline" disabled={isLoading} style={{marginTop:10}} onPress={()=>switchMode('welcome')}/>
          </Card>}
          {mode === 'welcome' && (
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>{user ? 'Your rooms' : 'Sign in'}</Text>
              <Text style={styles.cardSub}>
                {user
                  ? `Signed in as ${user.displayName || user.email}. Manage your rooms below.`
                  : 'Use your Google account to access your rooms.'}
              </Text>
              {user && syncError && <View>
                <Text style={styles.cardSub}>{syncError}</Text>
                <Button title="Retry connection" variant="outline" onPress={() => { void findAndLoadUserRoom(user.uid); }} disabled={isLoading} />
              </View>}

              {user && <RoomList key={user.uid} uid={user.uid} onBack={()=>navigation.goBack()}/>}
              {!current && <Button
                title={user ? 'Switch account' : 'Continue with Google'}
                onPress={handleGoogleSignIn}
                icon={<LogIn size={18} color={themeColor("#FFFFFF")} />}
                style={user ? styles.secondaryBtn : styles.primaryBtn}
                disabled={isLoading}
              />}
              {!user && <Button title="Create an account" variant="outline" disabled={isLoading} onPress={()=>switchMode('signup')}/>}
              {user && <><View style={styles.dividerRow}>
                <View style={styles.line} />
                <Text style={styles.orText}>Add a room</Text>
                <View style={styles.line} />
              </View>

              <View style={styles.actionRow}>
                <AnimatedPressable
                  style={styles.optionCard}
                  onPress={() => switchMode('create')}
                  disabled={isLoading}
                  scaleTo={0.95}
                >
                  <PlusCircle size={20} color={themeColor("#A89AFF")} />
                  <Text style={styles.optionTitle}>Create room</Text>
                  <ChevronRight size={18} color={themeColor('#B0BDD7')} />
                </AnimatedPressable>
                <AnimatedPressable
                  style={styles.optionCard}
                  onPress={() => switchMode('join')}
                  disabled={isLoading}
                  scaleTo={0.95}
                >
                  <Users size={20} color={themeColor("#8FBEFF")} />
                  <Text style={styles.optionTitle}>Join room</Text>
                  <ChevronRight size={18} color={themeColor('#B0BDD7')} />
                </AnimatedPressable>
              </View></>}
              {user && !current && <AccessSettings accountOnly/>}
            </Card>
          )}

          {mode === 'create' && (
            <Card style={styles.card}>
              <AnimatedPressable style={styles.backBtn} onPress={() => switchMode('welcome')} disabled={isLoading} scaleTo={0.92}>
                <ChevronLeft size={18} color={themeColor("#A89AFF")} />
                <Text style={styles.backText}>Back</Text>
              </AnimatedPressable>
              <Text style={styles.cardTitle}>Create a room</Text>
              <Input
                label="Room name" maxLength={64}
                placeholder="e.g. Flat 402 Silicon Mess"
                value={roomNameInput}
                onChangeText={setRoomNameInput}
                editable={!isLoading}
              />
              <Button
                title="Create room"
                onPress={handleCreateRoom}
                disabled={!roomNameInput.trim() || isLoading}
              />

            </Card>
          )}

          {mode === 'join' && (
            <Card style={styles.card}>
              <AnimatedPressable style={styles.backBtn} onPress={() => switchMode('welcome')} disabled={isLoading} scaleTo={0.92}>
                <ChevronLeft size={18} color={themeColor("#A89AFF")} />
                <Text style={styles.backText}>Back</Text>
              </AnimatedPressable>
              <Text style={styles.cardTitle}>Join a room</Text>
              <Text style={styles.cardSub}>Confirm the code with your host. Joining shares your name, photo and email with room members.</Text>
              <Input
                label="Invite link or room code" autoCapitalize="none" maxLength={240}
                placeholder="Paste a link or code"
                value={joinRoomIdInput}
                onChangeText={setJoinRoomIdInput}
                editable={!isLoading}
              />
              <Button
                title={current?.id===roomCode(joinRoomIdInput)?"Return to room":"Join room"}
                onPress={handleJoinRoom}
                disabled={!joinRoomIdInput.trim() || isLoading}
              />
            </Card>
          )}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const baseStyles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#080D1C' },
  container: { flex: 1 },
  content: { paddingHorizontal: 20 },
  heroSection: { width: '100%', maxWidth: 450, alignSelf: 'center', marginBottom: 26 },
  logoContainer: { position: 'relative', marginBottom: 12 },
  logo: { width: 54, height: 54, borderRadius: 12 },
  appName: { color: '#FFFFFF', fontSize: 34, fontWeight: '700', letterSpacing: -1 },
  tagline: { color: '#B0BDD7', fontSize: 15, marginTop: 6, lineHeight: 22 },
  animatedCard: { width: '100%', maxWidth: 450, alignSelf: 'center' },
  card: { padding: 0, borderWidth: 0, backgroundColor: 'transparent' },
  cardTitle: { color: '#F5F7FF', fontSize: 18, fontWeight: '700', marginBottom: 4 },
  cardSub: { color: '#B0BDD7', fontSize: 12, marginBottom: 16, lineHeight: 16 },
  primaryBtn: { backgroundColor: '#5B4FDB', borderRadius: 10, marginBottom: 16 },
  secondaryBtn: { backgroundColor: '#293A5C', borderRadius: 10, marginBottom: 16 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 12 },
  line: { flex: 1, height: 1, backgroundColor: '#293A5C' },
  orText: { color: '#9BAAC8', fontSize: 12, fontWeight: '600', marginHorizontal: 10 },
  actionRow: { gap: 1, borderRadius: 12, overflow: 'hidden', backgroundColor: '#293A5C' },
  optionCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: '#121B32', padding: 16, minHeight: 56,
  },
  optionTitle: { color: '#F5F7FF', fontSize: 15, fontWeight: '500', flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 10 },
  backText: { color: '#A89AFF', fontSize: 12, fontWeight: '600' },
  ownedRooms: { marginTop: 14, borderTopWidth: 1, borderTopColor: '#293A5C', paddingTop: 12 },
  ownedLabel: { color: '#B0BDD7', fontSize: 11, fontWeight: '700', marginBottom: 6 },
  ownedRoom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, backgroundColor: '#0D1529', borderRadius: 8, marginBottom: 6 },
  ownedName: { color: '#F5F7FF', fontSize: 13, fontWeight: '700' },
  ownedId: { color: '#9BAAC8', fontSize: 10, marginTop: 2 },
  ownedRole: { color: '#C4BCFF', fontSize: 10, fontWeight: '600' },
});
