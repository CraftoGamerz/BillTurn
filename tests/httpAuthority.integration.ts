import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const requireLocal = createRequire(`${process.cwd()}/package.json`);
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
if (![authHost, firestoreHost].every(host => /^(127\.0\.0\.1|localhost):\d+$/.test(host || ''))) throw new Error('Local Auth and Firestore emulators required');
const admin = requireLocal('./functions/node_modules/firebase-admin');
const app = admin.initializeApp({ projectId: 'demo-billturn' }, 'http-authority');
test.after(() => app.delete());
const url = 'http://127.0.0.1:5001/demo-billturn/us-central1/financialApi';

test('real HTTPS handler validates emulator-issued identity, financial intent and disabled sessions', async () => {
  const signup = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `http-${Date.now()}@example.test`, password: 'local-emulator-only-password', returnSecureToken: true }),
  });
  assert.equal(signup.status, 200);
  const { localId: uid, idToken } = await signup.json() as any;
  const room = app.firestore().collection('rooms').doc(`http-${Date.now()}`);
  const actor = `${room.id}_${uid}`;
  await room.set({ ownerIds: [uid], activeSeasonId: 's' });
  await room.collection('members').doc(actor).set({ userId: uid, isActive: true, role: 'admin' });
  await room.collection('seasons').doc('s').set({ startDate: 1 });
  const body: any = { roomId: room.id, action: 'createExpense', payload: { requestId: 'http-request', expense: {
    title: 'Own expense', date: Date.now(), splitMethod: 'equal', total: 100, isUtility: false,
    payerIds: [actor], payerAllocations: [{ memberId: actor, amount: 100 }],
    items: [{ foodId: null, name: 'Meal', basePrice: 100, consumers: [{ memberId: actor, extraAmount: 0 }] }],
  } } };
  const send = (data: any, token = idToken) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(data) });
  assert.equal((await send(body, 'forged')).status, 401);
  const saved = await send(body); assert.equal(saved.status, 200, await saved.clone().text());
  const result = await saved.json() as any;
  const expense = (await room.collection('expenses').doc(result.result.id).get()).data();
  assert.equal(expense.createdBy, uid); assert.equal(expense.total, 100);
  assert.equal((await send({ ...body, userId: 'forged' })).status, 400);
  assert.equal((await send({ ...body, roomId: 'another-room' })).status, 403);
  assert.equal((await send({roomId:room.id,action:'transitionPayment',payload:{id:'missing',status:'approved'}})).status,404);
  await app.firestore().collection('_rateLimits').doc(uid).set({start:Date.now(),count:60});
  const limited=await send(body);assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'60');
  await app.auth().updateUser(uid, { disabled: true });
  assert.equal((await send(body)).status, 401);
});
