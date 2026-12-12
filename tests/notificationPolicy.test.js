const test = require('node:test');
const assert = require('node:assert/strict');
const { shouldPushPayment, messageForPayment, isEligibleRecipient } = require('../functions/notificationPolicy');

const pendingPayment = {
  status: 'pending',
  fromMemberId: 'sender',
  toMemberId: 'recipient',
  amount: 120,
};

test('only a newly-created pending payment request is eligible for push delivery', () => {
  assert.equal(shouldPushPayment(pendingPayment), true);
  assert.equal(shouldPushPayment({ ...pendingPayment, status: 'approved' }), false);
  assert.equal(shouldPushPayment({ ...pendingPayment, status: 'rejected' }), false);
  assert.equal(shouldPushPayment({ ...pendingPayment, isAdminAdjustment: true }), false);
  assert.equal(shouldPushPayment({ ...pendingPayment, amount: 0 }), false);
});

test('payment request push clearly asks the recipient to review it', () => {
  assert.equal(
    messageForPayment(pendingPayment, 'Asha', '₹'),
    'Asha sent you a ₹120.00 payment request. Tap to review.',
  );
  assert.equal(messageForPayment({ ...pendingPayment, status: 'approved' }, 'Asha'), null);
});

test('only the active requested recipient is eligible, regardless of Home Mode', () => {
  assert.equal(isEligibleRecipient({ id: 'recipient', isActive: true, homeMode: true, pushToken: 'token' }, pendingPayment), true);
  assert.equal(isEligibleRecipient({ id: 'outsider', isActive: true, pushToken: 'token' }, pendingPayment), false);
  assert.equal(isEligibleRecipient({ id: 'recipient', isActive: false, pushToken: 'token' }, pendingPayment), false);
  assert.equal(isEligibleRecipient({ id: 'recipient', isActive: true, pushToken: '' }, pendingPayment), false);
});

test('opening clears launcher alerts without replaying existing requests or suppressing new background arrivals', async () => {
  const Module = require('node:module');
  const original = Module._load;
  const sent = [];
  let signature, handler;
  const storage = {
    getItem: async () => signature,
    setItem: async (_, value) => { signature = value; },
    removeItem: async () => { signature = undefined; },
  };
  const notifications = {
    setNotificationHandler: h => { handler = h; },
    getPermissionsAsync: async () => ({granted:true}),
    dismissNotificationAsync: async () => {},
    scheduleNotificationAsync: async n => { sent.push(n); },
  };
  let inbox;
  try {
    Module._load = function(id, ...args) {
      if (id === 'react-native') return {Platform:{OS:'android'}};
      if (id === '@react-native-async-storage/async-storage') return storage;
      if (id === 'expo-notifications') return notifications;
      if (id === './firebase') return {};
      return original.call(this, id, ...args);
    };
    inbox = require('../src/services/notifications.ts');
  } finally {
    Module._load = original;
  }
  const member = {id:'me',roomId:'room'};
  inbox.setNotificationAppState('active');
  await inbox.syncPaymentInbox(member,['one']);
  assert.equal((await handler.handleNotification()).shouldSetBadge,false);
  inbox.setNotificationAppState('background');
  await inbox.syncPaymentInbox(member,['one']);
  assert.equal(sent.length,0);
  await inbox.syncPaymentInbox(member,['one','two']);
  assert.equal(sent.length,1);
  inbox.setNotificationAppState('active');
  await inbox.syncPaymentInbox(member,['two','one']);
  assert.equal(sent.length,1);
  const resume = require('node:fs').readFileSync('android/app/src/main/java/com/billturn/app/MainActivity.kt','utf8');
  assert.match(resume,/override fun onResume\(\)[\s\S]*cancelAll\(\)/);
  assert.match(resume,/ShortcutBadger\.removeCount/);
  assert.doesNotMatch(require('node:fs').readFileSync('src/navigation/RootNavigator.tsx','utf8'), /setBadgeCountAsync/);
});
