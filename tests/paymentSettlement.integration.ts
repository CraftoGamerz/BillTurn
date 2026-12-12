import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createPaymentRequest, transitionPayment, settlePairRemainder } from '../src/services/paymentTransactions';
import { calculatePendingDebtsBetweenMembers } from '../src/services/waterfallService';
const requireAdmin = createRequire(`${process.cwd()}/package.json`);
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw new Error('Local emulator required');
const admin = requireAdmin('./functions/node_modules/firebase-admin');
const app = admin.initializeApp({ projectId: 'demo-billturn' }, 'settlement');
const db = app.firestore();
test.after(() => app.delete());

test('concurrent requests/acceptance carry old dues once and immediately expose final history', async () => {
  const room = db.collection('rooms').doc(`settlement-${Date.now()}`);
  const a = room.id + '_a', b = room.id + '_b';
  await room.set({ activeSeasonId: 'new', roomRules: { expenseEditWindowHours: 24 } });
  await Promise.all([a, b].map(id => room.collection('members').doc(id).set({ isActive: true })));
  const e: any = { id: 'old', roomId: room.id, seasonId: 'old', title: 'Old meal', createdAt: Date.now() - 30 * 86400000, date: Date.now() - 30 * 86400000, total: 100, payerIds: [a], payerAllocations: [{ memberId: a, amount: 100 }], items: [{ foodId: null, name: 'Rice', basePrice: 100, consumers: [{ memberId: b, extraAmount: 0 }] }], involvedMemberIds: [a, b] };
  await room.collection('expenses').doc('old').set(e);
  const id = b + '__requestabcdefghijkl';
  await Promise.all(Array.from({ length: 4 }, () => createPaymentRequest(db, room, b, id, a, 60, 'Cash')));
  assert.equal((await room.collection('payments').get()).size, 1);
  await createPaymentRequest(db, room, b, b + '__secondabcdefghijkl', a, 40, 'Cash');
  const accepted = await Promise.all([transitionPayment(db, room, a, id, 'approved'), transitionPayment(db, room, a, b + '__secondabcdefghijkl', 'approved')]);
  assert.equal(accepted.reduce((s, p) => s + p.allocations.reduce((n, v) => n + v.allocatedAmount, 0), 0), 100);
  assert.deepEqual(calculatePendingDebtsBetweenMembers([e], accepted, b, a), []);
  assert.equal((await transitionPayment(db, room, a, id, 'approved')).status, 'approved');
  assert.equal((await room.collection('auditLogs').get()).size, 4);
  await assert.rejects(transitionPayment(db, room, b, id, 'approved'));
  await assert.rejects(createPaymentRequest(db, room, b, id, a, 70, 'Cash'));
});

test('parallel admin remainder adjustments write once; expired cancellations refuse', async () => {
  const room = db.collection('rooms').doc(`remainder-${Date.now()}`);
  const a = room.id + '_a', b = room.id + '_b';
  await room.set({ activeSeasonId: 's', roomRules: { expenseEditWindowHours: 1 } });
  await Promise.all([a, b].map(id => room.collection('members').doc(id).set({ isActive: true })));
  await room.collection('expenses').doc('e').set({ id: 'e', roomId: room.id, seasonId: 'old', title: 'Remainder', date: Date.now(), createdAt: Date.now(), total: .01, payerIds: [a], payerAllocations: [{ memberId: a, amount: .01 }], items: [{ foodId: null, name: 'Rice', basePrice: .01, consumers: [{ memberId: b, extraAmount: 0 }] }], involvedMemberIds: [a, b] });
  const results = await Promise.all([settlePairRemainder(db, room, a, a, b, .01), settlePairRemainder(db, room, a, a, b, .01)]);
  assert.equal(results.filter(Boolean).length, 1);
  const id = b + '__expiredabcdefghijk';
  await createPaymentRequest(db, room, b, id, a, 1, 'Cash');
  await room.collection('payments').doc(id).update({ createdAt: Date.now() - 2 * 3600000 });
  await assert.rejects(transitionPayment(db, room, b, id, 'cancelled'), /window/);
  assert.equal((await transitionPayment(db, room, a, id, 'rejected')).status, 'rejected');
});
