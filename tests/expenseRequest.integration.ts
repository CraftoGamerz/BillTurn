import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { commitExpenseRequest } from '../src/services/expenseRequest';
import { expenseRequestFingerprint } from '../src/services/expensePolicy';
import { createSearchIndex, expenseSearchFields } from '../src/services/search';
import { Expense } from '../src/types';
const requireAdmin = createRequire(`${process.cwd()}/package.json`);
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw new Error('Local emulator required');
const admin = requireAdmin('./functions/node_modules/firebase-admin');
const app = admin.initializeApp({ projectId: 'demo-billturn' }, 'requests');
const db = app.firestore();
test.after(() => app.delete());

test('reconnected history listener receives additions, edits and removals made while away', async () => {
  const collection = db.collection('rooms').doc(`resume-${Date.now()}`).collection('expenses');
  const snapshotOnce = () => new Promise<any[]>((resolve, reject) => {
    const timer = setTimeout(() => { unsubscribe(); reject(new Error('Listener timeout')); }, 10000);
    const unsubscribe = collection.onSnapshot((snapshot: any) => { clearTimeout(timer); unsubscribe(); resolve(snapshot.docs.map((d: any) => ({ id: d.id, ...d.data() }))); }, (error: any) => { clearTimeout(timer); reject(error); });
  });
  await collection.doc('old').set({ title: 'Old title' });
  await collection.doc('removed').set({ title: 'To remove' });
  assert.equal((await snapshotOnce()).length, 2);
  await collection.doc('old').update({ title: 'Changed while away' });
  await collection.doc('removed').delete();
  await collection.doc('new').set({ title: 'New while away' });
  const resumed = await snapshotOnce();
  assert.equal(resumed.length, 2);
  assert.equal(resumed.find(d => d.id === 'old').title, 'Changed while away');
  assert.ok(resumed.some(d => d.id === 'new'));
  assert.ok(!resumed.some(d => d.id === 'removed'));
});

test('concurrent Add/retry commits one expense and audit; edit/delete/search and legitimate repeats work', async () => {
  const room = db.collection('rooms').doc(`requests-${Date.now()}`);
  const requestRef = room.collection('expenseRequests').doc('stable-request');
  const expense: Expense = { id: 'original', roomId: room.id, seasonId: 's', title: 'Dinner', createdBy: 'alice', createdAt: Date.now(), date: Date.now(), total: 120, splitMethod: 'equal', payerIds: ['a'], items: [{ foodId: null, name: 'Biryani', basePrice: 120, consumers: [{ memberId: 'a', extraAmount: 0 }] }] };
  const fingerprint = expenseRequestFingerprint(expense);
  const save = (receipt = requestRef, data = expense) => commitExpenseRequest(db, receipt, 'alice', expenseRequestFingerprint(data), async tx => {
    const expenseRef = room.collection('expenses').doc();
    tx.set(expenseRef, { ...data, id: expenseRef.id });
    tx.set(receipt, { expenseId: expenseRef.id, createdBy: 'alice', fingerprint: expenseRequestFingerprint(data) });
    tx.set(room.collection('auditLogs').doc(), { action: 'Add Expense' });
  });
  const results = await Promise.all(Array.from({ length: 5 }, () => save()));
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal((await room.collection('expenses').get()).size, 1);
  assert.equal((await room.collection('auditLogs').get()).size, 1);
  assert.equal(await save(), false); // lost response / retry
  await assert.rejects(() => save(requestRef, { ...expense, title: 'Changed after ambiguous save' }), /different details/);
  const original = (await room.collection('expenses').get()).docs[0];
  await original.ref.update({ title: 'Lunch', items: [{ ...expense.items[0], name: 'Rice' }] });
  const records = (await room.collection('expenses').get()).docs.map((d: any) => d.data()) as Expense[];
  assert.equal(createSearchIndex(records, e => expenseSearchFields(e, [], []))('lunch rice').length, 1);
  await original.ref.delete();
  assert.equal(await save(), false); // must not resurrect deleted financial data
  assert.equal((await room.collection('expenses').get()).size, 0);
  await save(room.collection('expenseRequests').doc('new-purchase'), { ...expense, date: expense.date + 1000 });
  assert.equal((await room.collection('expenses').get()).size, 1);
  const failed = room.collection('expenseRequests').doc('failed');
  await assert.rejects(() => commitExpenseRequest(db, failed, 'alice', fingerprint, async tx => { tx.set(failed, { createdBy: 'alice' }); throw new Error('failure before commit'); }));
  assert.equal((await failed.get()).exists, false);
});
