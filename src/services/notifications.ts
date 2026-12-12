import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AppStateStatus, Platform } from 'react-native';
import { Member, Task } from '../types';
import { messagingModule } from './firebase';

let remoteRegistrationKey: string | null = null;
let unsubscribeTokenRefresh: (() => void) | null = null;
let unsubscribeForegroundMessage: (() => void) | null = null;
let registrationEpoch = 0;
let registrationInFlight: { key: string; promise: Promise<void> } | null = null;
let registeredToken: string | null = null;

export function resetPushRegistration() {
  registrationEpoch++;
  void syncLocalDueReminder(null, false).catch(() => undefined);
  void syncPaymentInbox(null, []).catch(() => undefined);
  remoteRegistrationKey = null;
  registeredToken = null;
  registrationInFlight = null;
  unsubscribeTokenRefresh?.();
  unsubscribeForegroundMessage?.();
  unsubscribeTokenRefresh = null;
  unsubscribeForegroundMessage = null;
}

let foreground = true;
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: !foreground,
    shouldShowBanner: !foreground,
    shouldShowList: !foreground,
    shouldPlaySound: !foreground,
    shouldSetBadge: !foreground,
  }),
});

export function setNotificationAppState(nextState: AppStateStatus) {
  foreground = nextState !== 'background';
  if (nextState === 'active' && Platform.OS !== 'android') {
    void Notifications.setBadgeCountAsync(0).catch(() => undefined);
  }
}

function immediateTaskTrigger() {
  // Expo expects a channel-aware trigger object on Android. Supplying a made-up
  // `type` leaves the notification scheduled without a usable delivery trigger.
  return Platform.OS === 'android' ? { channelId: 'task-reminders' } : null;
}

export async function initializeNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('payment-requests', {
      name: 'Payment requests',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 120, 180],
      sound: 'default',
      showBadge: true,
    });
    await Notifications.setNotificationChannelAsync('unpaid-reminders-quiet', { name: 'Unpaid reminders', importance: Notifications.AndroidImportance.DEFAULT, showBadge: false, sound: 'default' });
    await Notifications.setNotificationChannelAsync('task-reminders', {
      name: 'Task reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
    });
  }
}

export async function requestNotificationPermission() {
  const current = await Notifications.getPermissionsAsync();
  return current.granted || (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Registers the signed-in device for FCM. Remote notification payloads are
 * intentionally left silent while the app is open; Android displays them when
 * the app is backgrounded or closed.
 */
export async function syncRoomPushToken(member: Member, persistToken: (token: string | null) => Promise<void>) {
  if (registrationInFlight?.key === member.id) return registrationInFlight.promise;
  if (remoteRegistrationKey === member.id && registeredToken && registeredToken === member.pushToken) return;
  const promise = registerRoomPushToken(member, persistToken);
  registrationInFlight = { key: member.id, promise };
  try { await promise; }
  finally { if (registrationInFlight?.promise === promise) registrationInFlight = null; }
}

async function registerRoomPushToken(member: Member, persistToken: (token: string | null) => Promise<void>) {
  const epoch = registrationEpoch;
  const key = member.id;
  const registrationAlreadyActive = key === remoteRegistrationKey;

  if (!registrationAlreadyActive) {
    unsubscribeTokenRefresh?.();
    unsubscribeForegroundMessage?.();
    unsubscribeTokenRefresh = null;
    unsubscribeForegroundMessage = null;
  }

  if (!messagingModule) return;
  try {
    const messaging = messagingModule();
    await messaging.setAutoInitEnabled(true);
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    if (epoch !== registrationEpoch) return;
    // An installation token must never remain registered to two Google accounts.
    // Persist only the owner UID, never the auth token. A failed rotation blocks
    // registration instead of sharing the old account's notification token.
    const owner = await AsyncStorage.getItem('billturn:push-owner');
    if (epoch !== registrationEpoch) return;
    if (owner !== member.userId) await messaging.deleteToken();
    // If FCM rejected and the backend cleared the stored token, rotate the
    // installation token instead of writing the same invalid value back.
    if (registrationAlreadyActive && member.pushToken == null) await messaging.deleteToken();
    const token = await messaging.getToken();
    if (!token || epoch !== registrationEpoch) return;
    await AsyncStorage.setItem('billturn:push-owner', member.userId);
    if (epoch !== registrationEpoch) return;

    remoteRegistrationKey = key;
    if (member.pushToken !== token) await persistToken(token);
    if (epoch !== registrationEpoch) return;
    registeredToken = token;
    if (registrationAlreadyActive && unsubscribeTokenRefresh && unsubscribeForegroundMessage) return;
    unsubscribeTokenRefresh = messaging.onTokenRefresh((nextToken: string) => {
      if (epoch !== registrationEpoch) return;
      registeredToken = nextToken;
      void persistToken(nextToken).catch((error) => console.warn('[notifications] Could not refresh this device push token', error));
    });
    // FCM notification payloads are not shown in the foreground. Listening
    // here makes that behavior explicit and avoids a duplicate local alert.
    unsubscribeForegroundMessage = messaging.onMessage(() => undefined);
  } catch (error) {
    if (epoch === registrationEpoch) remoteRegistrationKey = null;
    console.warn('[notifications] Could not register this device for push', error);
  }
}

export async function clearRoomPushToken(member: Member, persistToken: (token: string | null) => Promise<void>) {
  resetPushRegistration();
  try {
    if (messagingModule) await messagingModule().deleteToken();
    if (member.pushToken) await persistToken(null);
  } catch (error) {
    console.warn('[notifications] Could not clear this device push token', error);
  }
}

export async function notifyTaskDue(task: Task, isHomeMode: boolean, isMyTurn: boolean) {
  if (isHomeMode || !isMyTurn) return;
  const activeDays = task.activeDays?.length ? task.activeDays : [0, 1, 2, 3, 4, 5, 6];
  if (!activeDays.includes(new Date().getDay())) return;
  const key = `billturn:task-reminder:${task.id}:${new Date().toISOString().slice(0, 10)}`;
  if (await AsyncStorage.getItem(key)) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Task turn today', body: `${task.title} is assigned to you.`, sound: 'default', data: { taskId: task.id } },
    trigger: immediateTaskTrigger(),
  });
  await AsyncStorage.setItem(key, 'sent');
}

// Spark has no scheduled server process. Keep one private, device-local reminder.
let reminderQueue: Promise<void> = Promise.resolve();
export function syncLocalDueReminder(member: Member | null, hasDues: boolean): Promise<void> {
  const owner = member?.isActive && member.dueRemindersEnabled !== false && hasDues ? member.id : null;
  reminderQueue = reminderQueue.catch(() => undefined).then(async () => {
    const identifier = 'billturn-local-unpaid';
    const existing = (await Notifications.getAllScheduledNotificationsAsync()).find(n => n.identifier === identifier);
    if (existing && existing.content.data?.memberId === owner) return;
    if (existing) await Notifications.cancelScheduledNotificationAsync(identifier);
    if (!owner || !(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {title:'Unpaid room balance',body:'Open Payments to review the expenses you still owe.',sound:'default',data:{roomId:member!.roomId,memberId:owner,action:'Unpaid Reminder'}},
      trigger: {type:Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,seconds:3*24*60*60,repeats:true,channelId:'unpaid-reminders-quiet'},
    });
  });
  return reminderQueue;
}

let inboxQueue = Promise.resolve();
export function syncPaymentInbox(member: Member | null, pendingIds: string[]) {
  const identifier = 'billturn-payment-inbox';
  const signature = member && pendingIds.length ? JSON.stringify([member.id, ...pendingIds.slice().sort()]) : '';
  inboxQueue = inboxQueue.catch(() => undefined).then(async () => {
    const key = 'billturn:payment-inbox';
    const prior = await AsyncStorage.getItem(key);
    if (!signature) {
      await Notifications.dismissNotificationAsync(identifier);
      await AsyncStorage.removeItem(key);
      return;
    }
    if (prior === signature) return;
    // A request shown in-app must not recreate a dismissed launcher notification.
    if (foreground) {
      await AsyncStorage.setItem(key, signature);
      return;
    }
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.dismissNotificationAsync(identifier);
    if (foreground) {
      await AsyncStorage.setItem(key, signature);
      return;
    }
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: pendingIds.length === 1 ? 'Payment ready to review' : `${pendingIds.length} payments ready to review`,
        body: 'Open BillTurn to confirm or decline.',
        badge: pendingIds.length,
        data: {roomId: member!.roomId, memberId: member!.id, action: 'Payment Inbox'},
      },
      trigger: Platform.OS === 'android' ? { channelId: 'payment-requests' } : null,
    });
    await AsyncStorage.setItem(key, signature);
  });
  return inboxQueue;
}
