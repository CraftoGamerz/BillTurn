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
