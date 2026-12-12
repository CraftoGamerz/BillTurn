import {ShareLinks} from '../components/ShareLinks';
import {AccessSettings} from '../components/AccessSettings';
import {UpdateSettings} from '../components/AppUpdates';
import { useThemeStore } from '../store/useThemeStore';
import { SettingsSearch } from '../components/SettingsSearch';
import { seasonNames } from '../theme/palettes';
import { useTourStore } from '../components/AppTour';
import { RoomWideSettings } from '../components/RoomWideSettings';
import { useFeatureStore } from '../store/useFeatureStore';
import { featureEnabled, restrictionMessage } from '../services/featurePolicy';
import { requestNotificationPermission, syncPaymentInbox } from '../services/notifications';
import { firestoreModule } from '../services/firebase';
import { financialApi } from '../services/financialApi';
import {readCreatorCsv} from '../services/creatorControls';
import {authModule} from '../services/firebase';
import {isRoomOwner} from '../services/expensePrivacy';
import { saveCsv } from '../services/saveCsv';
import { useToastStore } from '../components/Toast';
import { formatError } from '../utils/errorHelpers';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ArrowUpRight, CalendarRange, Check, ChevronLeft, ChevronRight, Eye, Gauge, House, ListChecks, ReceiptText, RefreshCw, Settings2, ShieldCheck, WalletCards } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { useBillTurnStore } from '../store/useBillTurnStore';

/** Device-level preferences and room viewing controls. Accounting stays room-scoped. */
export const SettingsScreen: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const seasonTheme = useThemeStore(s=>s.season);
  const snow=useThemeStore(s=>s.snow),setSnow=useThemeStore(s=>s.setSnow);
  const roomTheme=useBillTurnStore(s=>s.roomRules.seasonTheme);
  const [snowSaving,setSnowSaving]=useState(false);
  const global = useFeatureStore(s=>s.features);
  const setSeasonTheme = useThemeStore(s=>s.setSeason);
  const [reminderSaving,setReminderSaving] = useState(false);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route=useRoute<any>();
  const scroll=useRef<ScrollView>(null),anchors=useRef<Record<string,number>>({});
  const focusSection=()=>{const y=anchors.current[route.params?.focus];if(y!==undefined)scroll.current?.scrollTo({y:Math.max(0,y-12),animated:true});};
  useEffect(focusSection,[route.params?.requestKey,route.params?.focus]);
  const seasons = useBillTurnStore((state) => state.seasons);
  const room = useBillTurnStore((state) => state.currentRoom);
  const member = useBillTurnStore((state) => state.currentMember);
  const creator=isRoomOwner(room,member);
  const viewingSeasonId = useBillTurnStore((state) => state.viewingSeasonId);
  const setViewingSeason = useBillTurnStore((state) => state.setViewingSeason);
  const updateMemberHomeMode = useBillTurnStore((state) => state.updateMemberHomeMode);
  const syncStatus = useBillTurnStore((state) => state.syncStatus);
  const lastSyncedAt = useBillTurnStore((state) => state.lastSyncedAt);
  const refreshRoomData = useBillTurnStore((state) => state.refreshRoomData);
  const [refreshing, setRefreshing] = useState(false);
  const [homeSaving,setHomeSaving]=useState(false);
  const homeModeOn = member?.homeMode === true;
  const canChangeHome = !!member && (room?.ownerIds.includes(member.userId) || member.canManageHomeMode !== false);

  const selectedId = viewingSeasonId || room?.activeSeasonId || seasons[0]?.id;
  const selectedSeason = seasons.find((season) => season.id === selectedId);
  const isViewingDefault = selectedId === room?.activeSeasonId;
  const syncCopy = syncStatus === 'live'
    ? 'Live sync is active'
    : syncStatus === 'offline'
      ? 'Offline cache is being used'
      : syncStatus === 'error'
        ? 'Sync needs attention'
        : 'Connecting to the room';
  const syncColor = syncStatus === 'live' ? themeColor("#74D6A3") : syncStatus === 'error' ? themeColor("#FB7185") : themeColor("#E8C57D");
  const seasonRows = useMemo(() => [...seasons].sort((a, b) => b.startDate - a.startDate), [seasons]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshRoomData();
    } catch (error: any) {
      Alert.alert('Could not refresh', formatError(error));
    } finally {
      setRefreshing(false);
    }
  };

  const toggleHomeMode = async (value: boolean) => {
    if (!member || homeSaving) return;
    setHomeSaving(true);
    try {
      await updateMemberHomeMode(member.id, value);
    } catch (error: any) {
      Alert.alert('Cannot change Home Mode', formatError(error));
    } finally {setHomeSaving(false);}
  };

  const openPayments = () => navigation.navigate('MainTabs', { screen: 'Payments' });

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} /><AnimatedPressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => navigation.goBack()} style={{width:44,height:44,alignItems:'center',justifyContent:'center',marginHorizontal:16}}><ChevronLeft size={24} color={themeColor("#C4BCFF")} /></AnimatedPressable>
      <ScrollView
        ref={scroll}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(112, insets.bottom + 96) }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={themeColor("#8FBEFF")} />}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text accessibilityRole="header" style={styles.title}>Settings</Text>
          </View>
        </View>

        <SettingsSearch />
        <Button title="My rooms" onPress={()=>navigation.navigate('Rooms')} variant="outline" />
        <ShareLinks/>
        <Card onLayout={e=>{anchors.current.device=e.nativeEvent.layout.y;if(route.params?.focus==='device')focusSection();}}>
          <Text style={styles.cardTitle}>This device</Text>
          <Text style={styles.cardSub}>{roomTheme?`Admin has selected ${roomTheme} for this room. Your personal palette applies in rooms without a shared theme.`:'Seasonal colors keep the same layout and actions.'}</Text>
          {roomTheme==='Winter'&&<View style={{flexDirection:'row',alignItems:'center',gap:12,marginVertical:12}}><View style={{flex:1}}><Text style={styles.cardTitle}>Falling snow</Text><Text style={styles.cardSub}>Subtle flakes on this device. Respects reduced motion.</Text></View><Switch accessibilityLabel="Falling snow" value={snow} disabled={snowSaving} onValueChange={async value=>{setSnowSaving(true);try{await setSnow(value);}catch(e){useToastStore.getState().show(formatError(e),'error');}finally{setSnowSaving(false);}}} /></View>}
          <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginVertical:12}}>{seasonNames.map(name=><AnimatedPressable key={name} accessibilityRole="radio" accessibilityState={{checked:seasonTheme===name}} disabled={!!roomTheme} onPress={()=>void setSeasonTheme(name).catch(error=>useToastStore.getState().show(formatError(error),'error'))} style={[styles.resetButton,{minHeight:44},seasonTheme===name&&styles.seasonRowSelected]}><Text style={styles.resetText}>{name}</Text></AnimatedPressable>)}</View>
          <Button title="Replay quick tour" variant="outline" onPress={()=>useTourStore.getState().open()} />
          <Button title="Enable notifications" variant="outline" style={{marginTop:8}} onPress={async()=>{
            const granted=await requestNotificationPermission();
            if(granted){
              const state=useBillTurnStore.getState();
              if(state.financialReady && state.currentMember){
                const pending=state.payments.filter(p=>p.status==='pending'&&p.toMemberId===state.currentMember?.id);
                void syncPaymentInbox(state.currentMember,pending.map(p=>p.id)).catch(()=>undefined);
              }
              void state.refreshPushToken().catch(()=>undefined);
            }
            useToastStore.getState().show(granted?'Notifications are enabled.':'Notifications are off. You can enable them in your phone settings.','info');
          }} />
        </Card>
        <Card>
          <View style={styles.cardHeading}><View style={styles.cardHeadingCopy}><Text style={styles.cardTitle}>Unpaid reminders</Text><Text style={styles.cardSub}>A device reminder every 3 days, based on your last synced dues. It updates when you open the app.</Text></View><Switch accessibilityLabel="Unpaid reminders" value={member?.dueRemindersEnabled!==false} disabled={!member||reminderSaving} onValueChange={async value=>{ if(!member||!firestoreModule)return; setReminderSaving(true); try{await firestoreModule().collection('rooms').doc(member.roomId).collection('members').doc(member.id).update({dueRemindersEnabled:value});}catch(error){useToastStore.getState().show(formatError(error),'error');}finally{setReminderSaving(false);} }} /></View>
          {!featureEnabled('reminders',global,room?.roomRules?.features)&&<Text style={styles.cardSub}>{restrictionMessage('reminders')}</Text>}
        </Card>
        <View onLayout={e=>{anchors.current['room-wide']=e.nativeEvent.layout.y;if(route.params?.focus==='room-wide')focusSection();}}><RoomWideSettings /></View>
        <Card>
          <Text style={styles.cardTitle}>Export history</Text><Text style={styles.cardSub}>Members, expenses, dues and payments.</Text>
          <Button title="Save CSV" disabled={!room||!member?.isActive||(!creator&&(syncStatus!=='live'||!featureEnabled('exports',global,room?.roomRules?.features)))} onPress={async()=>{if(!room)return;const saved=await saveCsv(async()=>{if(creator){const uid=authModule?.().currentUser?.uid;if(!uid)throw new Error('Please sign in again.');const csv=await readCreatorCsv(firestoreModule().collection('rooms').doc(room.id),uid);if(authModule().currentUser?.uid!==uid||useBillTurnStore.getState().currentRoom?.id!==room.id)throw new Error('Your account or room changed. Please reopen export.');return csv;}else{const result=await financialApi(room.id,'exportCsv',{});return result.csv;}});if(saved)useToastStore.getState().show('CSV saved in your selected folder.','success');}} />
          <Text style={styles.cardSub}>{creator?'Creator export reads the latest room history directly. Choose a folder when prompted.':!featureEnabled('exports',global,room?.roomRules?.features)?restrictionMessage('exports'):syncStatus!=='live'?'Connect and refresh before exporting a complete snapshot.':'Choose a folder when prompted. Exported files contain personal financial history.'}</Text>
        </Card>
        <Card>
          <View style={styles.cardHeading}>
            <View style={styles.cardHeadingIcon}><ArrowUpRight size={18} color={themeColor("#C4BCFF")} /></View>
            <View style={styles.cardHeadingCopy}>
              <Text style={styles.cardTitle}>Quick actions</Text>

            </View>
          </View>
          <View style={styles.quickGrid}>
            <AnimatedPressable style={styles.quickAction} onPress={() => navigation.navigate('AddExpense')} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Add expense">
              <View style={[styles.quickIcon, styles.quickIconPurple]}><ReceiptText size={18} color={themeColor("#C4BCFF")} /></View>
              <Text style={styles.quickTitle}>Add expense</Text>
              <Text style={styles.quickMeta}>Record a shared cost</Text>
            </AnimatedPressable>
            <AnimatedPressable style={styles.quickAction} onPress={openPayments} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Open payments">
              <View style={[styles.quickIcon, styles.quickIconBlue]}><WalletCards size={18} color={themeColor("#8FBEFF")} /></View>
              <Text style={styles.quickTitle}>Payments</Text>
              <Text style={styles.quickMeta}>Review dues & requests</Text>
            </AnimatedPressable>
            <AnimatedPressable style={styles.quickAction} onPress={() => navigation.navigate('MainTabs',{screen:'Tasks'})} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Open task rotations">
              <View style={[styles.quickIcon, styles.quickIconGreen]}><ListChecks size={18} color={themeColor("#74D6A3")} /></View>
              <Text style={styles.quickTitle}>Tasks</Text>
              <Text style={styles.quickMeta}>See your next turn</Text>
            </AnimatedPressable>
            {(creator||member?.role === 'admin') && <AnimatedPressable style={styles.quickAction} onPress={() => navigation.navigate('Admin')} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Open admin panel">
              <View style={[styles.quickIcon, styles.quickIconAmber]}><Settings2 size={18} color={themeColor("#E8C57D")} /></View>
              <Text style={styles.quickTitle}>Admin</Text>
              <Text style={styles.quickMeta}>Manage room controls</Text>
            </AnimatedPressable>}
          </View>
        </Card>

        <Card>
          <View style={styles.cardHeading}>
            <View style={styles.cardHeadingIcon}><House size={18} color={homeModeOn ? themeColor("#C4BCFF") : themeColor("#9BAAC8")} /></View>
            <View style={styles.cardHeadingCopy}>
              <Text style={styles.cardTitle}>Home Mode</Text>
              <Text style={styles.cardSub}>Keep yourself out of the default eater selection when you are away. You can still be added manually.</Text>
            </View>
            <Switch accessibilityLabel="Home mode" disabled={!canChangeHome||homeSaving} value={homeModeOn} onValueChange={toggleHomeMode} trackColor={{ false: themeColor("#293A5C"), true: themeColor("#5B4FDB") }} thumbColor={themeColor("#FFFFFF")} />
          </View>
          <Text style={styles.preferenceState}>{homeModeOn ? 'ON · You are excluded from default food selection.' : 'OFF · You are included in default food selection.'}</Text>
          {!canChangeHome && <Text style={styles.preferenceState}>Home mode is managed by the room creator.</Text>}
        </Card>

        <Card>
          <View style={styles.cardHeading}>
            <View style={styles.cardHeadingIcon}><CalendarRange size={18} color={themeColor("#8FBEFF")} /></View>
            <View style={styles.cardHeadingCopy}>
              <Text style={styles.cardTitle}>Viewing session</Text>
              <Text style={styles.cardSub}>This changes your local history view only. The room default controls new entries for everyone.</Text>
            </View>
          </View>

          <View style={styles.currentSession}>
            <View style={styles.currentSessionIcon}><Eye size={16} color={isViewingDefault ? themeColor("#74D6A3") : themeColor("#E8C57D")} /></View>
            <View style={styles.currentSessionCopy}>
              <Text style={styles.currentSessionLabel}>{isViewingDefault ? 'Following room default' : 'Viewing another session'}</Text>
              <Text style={styles.currentSessionName} numberOfLines={1}>{selectedSeason?.name || 'No session selected'}</Text>
            </View>
            {!isViewingDefault && room?.activeSeasonId && (
              <AnimatedPressable style={styles.resetButton} onPress={() => setViewingSeason(room.activeSeasonId)} scaleTo={0.95} accessibilityRole="button" accessibilityLabel="Return to room default session">
                <Text style={styles.resetText}>Default</Text>
              </AnimatedPressable>
            )}
          </View>

          <Text style={styles.sectionLabel}>Available sessions</Text>
          {seasonRows.length ? seasonRows.map((season) => {
            const selected = season.id === selectedId;
            const isDefault = season.id === room?.activeSeasonId;
            return (
              <AnimatedPressable
                key={season.id}
                style={[styles.seasonRow, selected && styles.seasonRowSelected]}
                onPress={() => setViewingSeason(season.id)}
                scaleTo={0.985}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`View ${season.name}${isDefault ? ', room default' : ''}`}
              >
                <View style={[styles.seasonIcon, selected && styles.seasonIconSelected]}>{selected ? <Check size={16} color={themeColor("#FFFFFF")} /> : <CalendarRange size={16} color={themeColor("#9BAAC8")} />}</View>
                <View style={styles.seasonCopy}>
                  <Text style={[styles.seasonName, selected && styles.seasonNameSelected]} numberOfLines={1}>{season.name}</Text>
                  <Text style={styles.seasonMeta}>{isDefault ? 'Room default' : 'View only'} · {new Date(season.startDate).toLocaleDateString()}</Text>
                </View>
                <ChevronRight size={16} color={selected ? themeColor("#C4BCFF") : themeColor("#6F7E9D")} />
              </AnimatedPressable>
            );
          }) : <Text style={styles.emptyText}>No sessions have been created yet.</Text>}
        </Card>

        <Card>
          <View style={styles.cardHeading}>
            <View style={styles.cardHeadingIcon}><Gauge size={18} color={themeColor("#8FBEFF")} /></View>
            <View style={styles.cardHeadingCopy}>
              <Text style={styles.cardTitle}>Sync & room health</Text>
              <Text style={styles.cardSub}>Refresh shared data here when returning after a long offline period.</Text>
            </View>
          </View>
          <View style={styles.healthRow}>
            <View style={[styles.statusDot, { backgroundColor: syncColor }]} />
            <Text style={[styles.healthText, { color: syncColor }]}>{syncCopy}</Text>
            <Text style={styles.healthTime}>{lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '—'}</Text>
          </View>
          <Button title="Refresh room data" variant="outline" onPress={refresh} icon={<RefreshCw size={16} color={themeColor("#C4BCFF")} />} disabled={refreshing} />
        </Card>



        <View onLayout={e=>{anchors.current.updates=e.nativeEvent.layout.y;if(route.params?.focus==='updates')focusSection();}}><UpdateSettings /></View>
        <View onLayout={e=>{anchors.current.access=e.nativeEvent.layout.y;if(route.params?.focus==='access')focusSection();}}><AccessSettings /></View>
        <Text style={styles.footer}>Personal choices stay on this device. Room-wide settings apply live.</Text>
      </ScrollView>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#080D1C' },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 16 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  headerCopy: { flex: 1, minWidth: 0 },
  title: { color: '#F5F7FF', fontSize: 26, letterSpacing: -0.5, lineHeight: 32, fontWeight: '700', marginTop: 2 },
  cardHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 14 },
  cardHeadingIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#1B2743', alignItems: 'center', justifyContent: 'center' },
  cardHeadingCopy: { flex: 1, minWidth: 0 },
  cardTitle: { color: '#F5F7FF', fontSize: 16, lineHeight: 21, fontWeight: '700' },
  cardSub: { color: '#B0BDD7', fontSize: 11, lineHeight: 16, marginTop: 3 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickAction: { flexGrow: 1, flexBasis: '46%', minWidth: 132, minHeight: 104, padding: 11, borderRadius: 14, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C' },
  quickIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  quickIconPurple: { backgroundColor: 'rgba(196,188,255,0.12)' },
  quickIconBlue: { backgroundColor: 'rgba(143,190,255,0.12)' },
  quickIconGreen: { backgroundColor: 'rgba(116,214,163,0.12)' },
  quickIconAmber: { backgroundColor: 'rgba(232,197,125,0.12)' },
  quickTitle: { color: '#F5F7FF', fontSize: 12, fontWeight: '600' },
  quickMeta: { color: '#9BAAC8', fontSize: 10, lineHeight: 14, marginTop: 2 },
  preferenceState: { color: '#9BAAC8', fontSize: 11, lineHeight: 16, marginTop: -6 },
  currentSession: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 11, borderRadius: 13, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#394B70', marginBottom: 14 },
  currentSessionIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#1B2743', alignItems: 'center', justifyContent: 'center' },
  currentSessionCopy: { flex: 1, minWidth: 0 },
  currentSessionLabel: { color: '#9BAAC8', fontSize: 10, fontWeight: '700' },
  currentSessionName: { color: '#F5F7FF', fontSize: 13, fontWeight: '600', marginTop: 2 },
  resetButton: { minHeight: 34, paddingHorizontal: 11, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(196,188,255,0.12)', borderWidth: 1, borderColor: 'rgba(196,188,255,0.3)' },
  resetText: { color: '#C4BCFF', fontSize: 11, fontWeight: '600' },
  sectionLabel: { color: '#9BAAC8', fontSize: 10, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase', marginBottom: 7 },
  seasonRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, borderRadius: 12, marginTop: 6, borderWidth: 1, borderColor: '#293A5C', backgroundColor: '#0D1529' },
  seasonRowSelected: { borderColor: '#5B4FDB', backgroundColor: 'rgba(91,79,219,0.14)' },
  seasonIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1B2743' },
  seasonIconSelected: { backgroundColor: '#5B4FDB' },
  seasonCopy: { flex: 1, minWidth: 0 },
  seasonName: { color: '#DBE3F7', fontSize: 13, fontWeight: '700' },
  seasonNameSelected: { color: '#FFFFFF' },
  seasonMeta: { color: '#9BAAC8', fontSize: 10, marginTop: 2 },
  emptyText: { color: '#9BAAC8', fontSize: 12, paddingVertical: 8 },
  healthRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12, paddingHorizontal: 11, borderRadius: 11, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  healthText: { flex: 1, fontSize: 12, fontWeight: '600' },
  healthTime: { color: '#9BAAC8', fontSize: 10, fontWeight: '700' },
  permissionNote: { color: '#9BAAC8', fontSize: 11, lineHeight: 16, marginTop: 10, textAlign: 'center' },
  footer: { color: '#6F7E9D', fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 3, marginBottom: 8 },
});
