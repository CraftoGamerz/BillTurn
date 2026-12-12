import {useFeatureStore} from '../store/useFeatureStore';
import {syncLocalDueReminder, syncPaymentInbox} from '../services/notifications';
import { useReducedMotion } from 'react-native-reanimated';
import { messagingModule } from '../services/firebase';
import { TopBar } from '../components/TopBar';
import { SeasonalAtmosphere } from '../components/SeasonalAtmosphere';
import { withFinancialGate } from '../components/FinancialGate';
import { financialSummary } from '../services/financialSummary';
import { LiveControls } from '../components/LiveControls';
import { AppTour } from '../components/AppTour';
import { AwayUpdatesPrompt } from '../components/AwayUpdatesPrompt';
import { useAppTheme } from '../theme/useAppTheme';
import React, { useEffect, useRef, useState, useMemo } from 'react';
import {roomCode} from '../services/roomPolicy';
import { Linking, View, Text, StyleSheet, AppState, AppStateStatus } from 'react-native';
import { NavigationContainer, DarkTheme, createNavigationContainerRef } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { ToastHost } from '../components/Toast';
import { RootSkeleton } from '../components/RootSkeleton';
import { OverdueStatus } from '../components/OverdueStatus';

import { AuthScreen } from '../screens/AuthScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ExpensesScreen } from '../screens/ExpensesScreen';
import { AddExpenseScreen } from '../screens/AddExpenseScreen';
import { PaymentsScreen } from '../screens/PaymentsScreen';
import { TasksScreen } from '../screens/TasksScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { AdminScreen } from '../screens/AdminScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

import { CircleUserRound, House, ListChecks, ReceiptText, WalletCards } from 'lucide-react-native';
import { RootFAB } from '../components/FAB';
import { AnimatedTabBar } from '../components/AnimatedTabBar';

const Tab = createMaterialTopTabNavigator();
const Stack = createNativeStackNavigator();
const VerifiedHome = withFinancialGate(HomeScreen), VerifiedExpenses = withFinancialGate(ExpensesScreen), VerifiedPayments = withFinancialGate(PaymentsScreen), VerifiedProfile = withFinancialGate(ProfileScreen), VerifiedAdmin = withFinancialGate(AdminScreen), VerifiedComposer = withFinancialGate(AddExpenseScreen);

function ExpenseStackScreen() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ExpensesList" component={VerifiedExpenses} />
    </Stack.Navigator>
  );
}

function MainTabs() {
  const { color: themeColor } = useAppTheme();
  const reducedMotion = useReducedMotion();

  return (
    <View style={{ flex: 1 }}>
    <TopBar />
    <LiveControls />
    <Tab.Navigator
      tabBarPosition="bottom"
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={{
        swipeEnabled: true,
        animationEnabled: !reducedMotion,
        lazy: true,
        lazyPreloadDistance: 0,
        lazyPlaceholder: () => null,
        tabBarStyle: {
          backgroundColor: themeColor("#0D1529"),
          borderTopColor: themeColor("rgba(255, 255, 255, 0.05)"),
          height: 62,
        },
        tabBarShowIcon: true,
      }}
    >
      <Tab.Screen
        name="Home"
        component={VerifiedHome}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, focused }) => <House size={22} strokeWidth={focused ? 2.2 : 1.8} color={color} />,
        }}
      />
      <Tab.Screen
        name="Expenses"
        component={ExpenseStackScreen}
        options={{
          tabBarLabel: 'Expenses',
          tabBarIcon: ({ color, focused }) => <ReceiptText size={22} strokeWidth={focused ? 2.2 : 1.8} color={color} />,
        }}
      />
      <Tab.Screen
        name="Payments"
        component={VerifiedPayments}
        options={{
          tabBarLabel: 'Payments',
          tabBarIcon: ({ color, focused }) => <WalletCards size={22} strokeWidth={focused ? 2.2 : 1.8} color={color} />,
        }}
      />
      <Tab.Screen
        name="Tasks"
        component={TasksScreen}
        options={{
          tabBarLabel: 'Tasks',
          tabBarIcon: ({ color, focused }) => <ListChecks size={22} strokeWidth={focused ? 2.2 : 1.8} color={color} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={VerifiedProfile}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, focused }) => <CircleUserRound size={22} strokeWidth={focused ? 2.2 : 1.8} color={color} />,
        }}
      />
    </Tab.Navigator>
    <SeasonalAtmosphere />
    <RootFAB />
    </View>
  );
}

const CustomDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#080D1C',
    card: '#0D1529',
    text: '#F5F7FF',
    border: 'rgba(255, 255, 255, 0.05)',
  },
};

export const navigationRef = createNavigationContainerRef<ReactNavigation.RootParamList & Record<string,object|undefined>>();

export function RootNavigator() {
  const reducedMotion = useReducedMotion();
  const { color: themeColor } = useAppTheme();

  const user = useBillTurnStore((state) => state.user);
  const currentRoom = useBillTurnStore((state) => state.currentRoom);
  const currentMember = useBillTurnStore((state) => state.currentMember);
  const expenses = useBillTurnStore(s=>s.expenses);
  const members = useBillTurnStore(s=>s.members);
  const [navReady,setNavReady] = useState(false);
  const [remoteNotification,setRemoteNotification] = useState<any>(null);
  const handledRemote = useRef<string|null>(null);
  useEffect(()=>{if(!messagingModule)return;let mounted=true;const messaging=messagingModule();void messaging.getInitialNotification().then((message:any)=>{if(mounted&&message)setRemoteNotification(message);}).catch(()=>undefined);const stop=messaging.onNotificationOpenedApp((message:any)=>setRemoteNotification(message));return ()=>{mounted=false;stop();};},[]);
  const handledNotification = useRef<string|null>(null);
  const payments = useBillTurnStore((state) => state.payments);
  const isLoading = useBillTurnStore((state) => state.isLoading);
  const authResolved = useBillTurnStore((state) => state.authResolved);
  const financialReady = useBillTurnStore(s=>s.financialReady);

  const globalReminders = useFeatureStore(s=>s.features.reminders);
  const payable = useMemo(()=>financialReady && currentMember ? financialSummary(expenses,payments,currentMember.id,members).owedToOthers : 0,[financialReady,currentMember?.id,expenses,payments,members]);
  useEffect(()=>{
    if(financialReady && currentMember) void syncLocalDueReminder(currentMember, payable>0 && globalReminders!==false && currentRoom?.roomRules?.features?.reminders!==false).catch(()=>undefined);
    else if(authResolved && !user) void syncLocalDueReminder(null,false).catch(()=>undefined);
  },[globalReminders,financialReady,currentMember?.id,currentMember?.dueRemindersEnabled,payable,currentRoom?.roomRules?.features?.reminders,authResolved,user?.uid]);

  const pendingInbox = useMemo(() => payments.filter(p => p.status==='pending' && p.toMemberId===currentMember?.id).map(p => p.id),[payments,currentMember?.id]);
  useEffect(() => {
    if(!financialReady || !currentMember) return;
    const sync = () => void syncPaymentInbox(currentMember,pendingInbox).catch(()=>undefined);
    sync();
    const subscription = AppState.addEventListener('change',state=>{if(state==='active')sync();});
    return ()=>subscription.remove();
  },[financialReady,currentMember,pendingInbox]);
  const badgeCount = financialReady ? pendingInbox.length : 0;
  useEffect(()=>{ const update=()=>void Notifications.setBadgeCountAsync(badgeCount).catch(()=>undefined); update(); const sub=AppState.addEventListener('change',state=>{if(state==='active')update();}); return ()=>sub.remove(); },[badgeCount]);
  const lastNotificationResponse = Notifications.useLastNotificationResponse();
  useEffect(()=>{
    if(!navReady || !currentMember || !currentRoom || isLoading || !lastNotificationResponse || !navigationRef.isReady()) return;
    const notification=lastNotificationResponse.notification;
    const deliveryKey = `${notification.request.identifier}:${notification.date}`;
    if(handledNotification.current===deliveryKey || lastNotificationResponse.actionIdentifier!==Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const data=notification.request.content.data;
    if((data.roomId && data.roomId!==currentRoom.id) || (data.memberId && data.memberId!==currentMember.id)) return;
    handledNotification.current=deliveryKey;
    const screen=data.taskId?'Tasks':['Create Payment','Unpaid Reminder','Payment Inbox'].includes(String(data.action))?'Payments':'Expenses';
    (navigationRef as any).navigate('MainTabs',{screen});
    if(data.action!=='Payment Inbox') void Notifications.dismissNotificationAsync(notification.request.identifier).catch(()=>undefined);
  },[lastNotificationResponse,navReady,currentMember?.id,currentRoom?.id,isLoading]);

  useEffect(()=>{
    if(!remoteNotification || !navReady || !currentMember || !currentRoom || isLoading || !navigationRef.isReady())return;
    if(handledRemote.current===remoteNotification.messageId)return;
    const data=remoteNotification.data||{};
    if(data.roomId && data.roomId!==currentRoom.id)return;
    handledRemote.current=remoteNotification.messageId;
    (navigationRef as any).navigate('MainTabs',{screen:data.taskId?'Tasks':'Payments'});
  },[remoteNotification,navReady,currentMember?.id,currentRoom?.id,isLoading]);

  const [invite,setInvite]=useState<string|null>(null);
  const [inviteNavigation,setInviteNavigation]=useState(0);
  useEffect(()=>{
    const receive=(url:string|null)=>{const code=url && roomCode(url,true);if(code)setInvite(code);};
    void Linking.getInitialURL().then(receive).catch(()=>undefined);
    const listener=Linking.addEventListener('url',e=>receive(e.url));
    return ()=>listener.remove();
  },[]);
  const signedIn = !!user && !!currentRoom && !!currentMember;
  const loading = !authResolved || (!!user && isLoading);
  useEffect(()=>{
    if(!navReady||!user||!invite||loading||!navigationRef.isReady())return;
    const frame=requestAnimationFrame(()=>{
      if(!navigationRef.isReady()||navigationRef.getCurrentRoute()?.name==='AddExpense')return;
      (navigationRef as any).navigate(signedIn?'Rooms':'Auth',{invite,request:Date.now()});
      setInvite(null);
    });
    return ()=>cancelAnimationFrame(frame);
  },[navReady,user,invite,loading,signedIn,inviteNavigation]);

  return (
    <View style={{ flex: 1, backgroundColor: themeColor("#080D1C") }}><OverdueStatus /><NavigationContainer theme={{ ...CustomDarkTheme, colors: { ...CustomDarkTheme.colors, background: themeColor('#080D1C'), card: themeColor('#0D1529') } }} ref={navigationRef} onStateChange={invite ? () => setInviteNavigation(n => n + 1) : undefined} onReady={()=>setNavReady(true)}>
      {loading ? (
        <RootSkeleton standalone />
      ) : (
        <Stack.Navigator screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'fade' }}>
          {!signedIn ? (
            <Stack.Screen name="Auth" component={AuthScreen} />
          ) : (
            <>
              <Stack.Screen name="MainTabs" component={MainTabs} />
              <Stack.Screen
                name="AddExpense"
                component={VerifiedComposer}
                options={{
                  presentation: 'transparentModal',
                  animation: 'none',
                  gestureEnabled: false,
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              />
              <Stack.Screen name="Payments" component={VerifiedPayments} />
              <Stack.Screen name="Tasks" component={TasksScreen} />
              <Stack.Screen name="Admin" component={VerifiedAdmin} />
              <Stack.Screen name="Rooms" component={AuthScreen} options={{animation:reducedMotion?'none':'slide_from_bottom'}} />
              <Stack.Screen name="Settings" component={SettingsScreen} options={{animation:reducedMotion?'none':'slide_from_bottom'}} />
            </>
          )}
        </Stack.Navigator>
      )}
      <AppTour />
      <AwayUpdatesPrompt />
      <ToastHost />
    </NavigationContainer></View>
  );
}

