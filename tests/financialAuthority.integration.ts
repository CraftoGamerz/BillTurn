import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { financialAction, consumeRateLimit } from '../functions/server';
import { stableSerialize } from '../src/services/expensePolicy';
import { calculatePendingDebtsBetweenMembers } from '../src/services/waterfallService';
import { calculateMemberNet } from '../src/services/expenseService';
const req = createRequire(`${process.cwd()}/package.json`);
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw new Error('Local emulator required');
const app = req('./functions/node_modules/firebase-admin').initializeApp({ projectId: 'demo-billturn' }, 'authority');
const db = app.firestore();
test.after(() => app.delete());
let sequence = 0;
test('item-specific funding survives API persistence, protects edits and settles only the correct pair',async()=>{
 const {room,users,a,b,c,call,expense}=await fixture();
 const entry={...expense,total:600,payerIds:[a,c],payerAllocations:[{memberId:a,amount:300},{memberId:c,amount:300}],items:[
  {foodId:null,name:'Food',basePrice:300,amountMode:'split-total',consumers:[a,b].map(memberId=>({memberId,extraAmount:0})),payerAllocations:[{memberId:a,amount:300}]},
  {foodId:null,name:'Clothes',basePrice:300,amountMode:'split-total',consumers:[c].map(memberId=>({memberId,extraAmount:0})),payerAllocations:[{memberId:c,amount:300}]}
 ]};
 const created=await call(users[0],'createExpense',{requestId:'item-specific',expense:entry});const saved={...(await room.collection('expenses').doc(created.id).get()).data(),id:created.id};
 assert.equal(calculatePendingDebtsBetweenMembers([saved as any],[],b,a)[0].pendingAmount,150);assert.equal(calculatePendingDebtsBetweenMembers([saved as any],[],b,c).length,0);
 const payment=await call(users[1],'createPayment',{requestId:`${b}__itempayment000001`,toMemberId:a,amount:20,method:'Cash'});
 await call(users[0],'transitionPayment',{id:payment.id,status:'approved'});
 const payments=(await room.collection('payments').get()).docs.map((d:any)=>({...d.data(),id:d.id}));assert.equal(calculatePendingDebtsBetweenMembers([saved as any],payments,b,a)[0].pendingAmount,130);
 await assert.rejects(call(users[0],'updateExpense',{id:created.id,expectedRevision:stableSerialize({...(await room.collection('expenses').doc(created.id).get()).data(),id:created.id}),expense:{...entry,items:entry.items.map(i=>({...i,payerAllocations:[{memberId:c,amount:300}]})),payerIds:[c],payerAllocations:[{memberId:c,amount:600}]}}),/settle|payment|contribution|financial/i);
});
test('creator bypasses room action/export pauses; delegated admins/members remain restricted',async()=>{
 const {room,users,call,expense}=await fixture();await room.update({roomRules:{features:{expenses:false,exports:false}}});
 await call(users[0],'createExpense',{requestId:'creator-paused',expense});assert.ok((await call(users[0],'exportCsv',{})).csv);
 for(const uid of [users[1],users[3]]){await assert.rejects(call(uid,'createExpense',{requestId:'denied-'+uid,expense}),/Admin has paused/);await assert.rejects(call(uid,'exportCsv',{}),/Admin has paused/);}
});
test('electricity belongs to its source session and the duplicate window does not block a new session',async()=>{
 const {room,users,call,expense}=await fixture();const utility={...expense,isUtility:true,utilityPeriodStart:'2026-10-01',utilityPeriodEnd:'2026-10-08'};
 const first=await call(users[0],'createExpense',{requestId:'utility-one',expense:utility});await assert.rejects(call(users[0],'createExpense',{requestId:'utility-duplicate',expense:utility}),/this session/);
 await room.collection('seasons').doc('next').set({startDate:1});await room.update({activeSeasonId:'next'});const second=await call(users[0],'createExpense',{requestId:'utility-two',expense:utility});
 assert.equal((await room.collection('expenses').doc(first.id).get()).data().seasonId,'s');assert.equal((await room.collection('expenses').doc(second.id).get()).data().seasonId,'next');
});
test('every API action rejects a nonmember before accessing resources',async()=>{
 const {call}=await fixture();for(const action of ['createExpense','updateExpense','deleteExpense','createPayment','transitionPayment','settlePairRemainder','anonymizeGuests','setHomeMode','advanceTask','deleteSeason','deleteRoom','exportCsv','createLoan'])await assert.rejects(call('outsider',action,{}),/permission/);
});
test('loan creation derives lender, rejects mass assignment and inactive borrowers; retry is atomic and repays normally',async()=>{
 const {room,users,a,b,c,call}=await fixture();const payload={requestId:'loan-one',toMemberId:b,amount:120.01,note:'Cash lent'};
 for(const patch of [{userId:users[2]},{fromMemberId:c},{status:'approved'},{currency:'USD'},{interest:12}])await assert.rejects(call(users[0],'createLoan',{...payload,...patch}),/Unexpected/);
 await assert.rejects(call(users[0],'createLoan',{...payload,toMemberId:a}),/another active/);await assert.rejects(call(users[0],'createLoan',{...payload,amount:1.001}),/decimal/);
 const saved=await Promise.all([call(users[0],'createLoan',payload),call(users[0],'createLoan',payload)]);assert.equal(saved[0].id,saved[1].id);assert.equal((await room.collection('expenses').get()).size,1);
 const loan=(await room.collection('expenses').doc(saved[0].id).get()).data();assert.equal(loan.kind,'loan');assert.deepEqual(loan.payerIds,[a]);assert.deepEqual(loan.involvedMemberIds,[a,b]);
 await assert.rejects(call(users[2],'createLoan',payload),/already submitted/);
 await assert.rejects(call(users[1],'deleteExpense',{id:loan.id}),/permission/);
 await call(users[1],'createPayment',{requestId:`${b}__abcdefghijklmnop`,toMemberId:a,amount:20.01,method:'Cash'});
 const payment=await call(users[0],'transitionPayment',{id:`${b}__abcdefghijklmnop`,status:'approved'});assert.equal(calculatePendingDebtsBetweenMembers([loan],[payment],b,a)[0].pendingAmount,100);
 await room.collection('members').doc(c).update({isActive:false});await assert.rejects(call(users[0],'createLoan',{...payload,requestId:'loan-two',toMemberId:c}),/active/);
});
async function fixture() {
  const room = db.collection('rooms').doc(`authority-${Date.now()}-${sequence++}`);
  const users = ['a', 'b', 'c', 'admin'].map(x => room.id + x);
  const [a, b, c, promoted] = users.map(uid => `${room.id}_${uid}`);
  await room.set({ name: 'Test', ownerIds: [users[0]], activeSeasonId: 's', currency: '₹', createdAt: Date.now() });
  await room.collection('seasons').doc('s').set({ startDate: 1 });
  await Promise.all(users.map((uid, i) => room.collection('members').doc(`${room.id}_${uid}`).set({ userId: uid, role: i === 0 || i === 3 ? 'admin' : 'member', isActive: true, canViewAllExpenses: false })));
  const call = (uid: string, action: string, payload: any) => financialAction(db, uid, { roomId: room.id, action, payload });
  const expense = { title: 'Meal', note: '', date: Date.now(), splitMethod: 'manual', total: 300, isUtility: false, guests: [], payerIds: [a], payerAllocations: [{ memberId: a, amount: 300 }], items: [{ foodId: null, name: 'Food', basePrice: 100, consumers: [a, b, c].map(memberId => ({ memberId, extraAmount: 0 })) }] };
  return { room, users, a, b, c, promoted, call, expense };
}
test('server rejects cross-room actors, forged identity, mass assignment and forged totals/prices', async () => {
  const { room, users, call, expense, b } = await fixture();
  await assert.rejects(call('outsider', 'createExpense', { requestId: 'one', expense }), /permission/);
  for (const forged of [{ ...expense, createdBy: users[1] }, { ...expense, status: 'approved' }, { ...expense, total: 1 }, { ...expense, items: [{ ...expense.items[0], basePrice: -100 }] }, { ...expense, items: [{ ...expense.items[0], basePrice: Infinity }] }]) {
    await assert.rejects(call(users[0], 'createExpense', { requestId: 'bad', expense: forged }));
  }
  await assert.rejects(financialAction(db, users[0], { roomId: room.id, action: 'createExpense', userId: users[1], payload: { requestId: 'bad', expense } }), /Unexpected/);
  const saved = await call(users[0], 'createExpense', { requestId: 'one', expense });
  assert.equal((await room.collection('expenses').doc(saved.id).get()).data().total, 300);
  const original = (await room.collection('expenses').doc(saved.id).get()).data();
  await assert.rejects(call(users[1], 'updateExpense', { id: saved.id, expectedRevision: stableSerialize(original), expense }), /permission/);
  await assert.rejects(call(users[0], 'createPayment', { requestId: `${b}__abcdefghijklmnop`, toMemberId: b, amount: 1, method: 'Cash', status: 'approved' }), /Unexpected/);
  await assert.rejects(call(users[0], 'createPayment', { requestId: `${b}__abcdefghijklmnop`, toMemberId: b, amount: 1, method: 'Cash' }), /valid request/);
});
test('concurrent requests are idempotent; repeated expenses are distinct and edits/deletion are server governed', async () => {
  const { room, users, call, expense } = await fixture();
  const results = await Promise.all([1, 2, 3].map(() => call(users[0], 'createExpense', { requestId: 'same', expense })));
  assert.equal(new Set(results.map(r => r.id)).size, 1);
  const ref = room.collection('expenses').doc(results[0].id);
  const saved = (await ref.get()).data();
  await call(users[0], 'updateExpense', { id: ref.id, expectedRevision: stableSerialize(saved), expense: { ...expense, title: 'Updated' } });
  await assert.rejects(call(users[0], 'updateExpense', { id: ref.id, expectedRevision: stableSerialize(saved), expense }), /changed/);
  await call(users[0], 'deleteExpense', { id: ref.id });
  await call(users[0], 'createExpense', { requestId: 'same', expense });
  assert.equal((await ref.get()).exists, false);
  await call(users[0], 'createExpense', { requestId: 'separate', expense });
  assert.equal((await room.collection('expenses').get()).size, 1);
});
test('server allocates concurrent partial payments once, enforces recipient and locks sources', async () => {
  const { room, users, a, b, c, call, expense } = await fixture();
  const saved = await call(users[0], 'createExpense', { requestId: 'source', expense });
  const ids = [`${b}__abcdefghijklmnop`, `${b}__qrstuvwxyzabcdef`];
  await Promise.all(ids.map((requestId, i) => call(users[1], 'createPayment', { requestId, toMemberId: a, amount: i ? 60 : 40, method: 'Cash' })));
  await assert.rejects(call(users[1], 'transitionPayment', { id: ids[0], status: 'approved' }), /sender\/recipient/);
  const accepted = await Promise.all(ids.map(id => call(users[0], 'transitionPayment', { id, status: 'approved' })));
  assert.equal(accepted.reduce((s, p) => s + p.allocations.reduce((n: number, v: any) => n + v.allocatedAmount, 0), 0), 100);
  const sources = (await room.collection('expenses').get()).docs.map((d: any) => d.data());
  assert.deepEqual(calculatePendingDebtsBetweenMembers(sources, accepted, b, a), []);
  assert.equal(calculatePendingDebtsBetweenMembers(sources, accepted, c, a)[0].pendingAmount, 100);
  assert.equal([a, b, c].reduce((n, m) => n + calculateMemberNet(sources, m, accepted).net, 0), 0);
  await assert.rejects(call(users[0], 'deleteExpense', { id: saved.id }), /Payment-linked/);
  assert.equal((await call(users[0], 'transitionPayment', { id: ids[0], status: 'approved' })).status, 'approved');
  assert.equal((await room.collection('payments').get()).size, 2);
});
test('creator controls Home mode permissions live; task turn and full-history admin requirements enforced', async () => {
  const { room, users, a, b, call } = await fixture();
  await call(users[1], 'setHomeMode', { memberId: b, homeMode: true });
  await room.collection('members').doc(b).update({ canManageHomeMode: false });
  await assert.rejects(call(users[1], 'setHomeMode', { memberId: b, homeMode: false }), /permission/);
  await assert.rejects(call(users[3], 'setHomeMode', { memberId: b, homeMode: false }), /permission/);
  await call(users[0], 'setHomeMode', { memberId: b, homeMode: false });
  await room.collection('tasks').doc('turn').set({ currentTurnMemberId: b });
  await call(users[0], 'setHomeMode', { memberId: b, homeMode: true });
  await room.collection('members').doc(b).update({canManageHomeMode:true});
  await assert.rejects(call(users[1],'setHomeMode',{memberId:b,homeMode:true}),/task turn/);
  await assert.rejects(call(users[3], 'settlePairRemainder', { fromMemberId: a, toMemberId: b, limit: 1 }), /permission/);
  await room.collection('members').doc(b).update({ isActive: false });
  await assert.rejects(call(users[1], 'createPayment', { requestId: `${b}__abcdefghijklmnop`, toMemberId: a, amount: 10, method: 'Cash' }), /permission/);
});
test('atomic rate limits reject concurrent overflow, preserve other users and reset at boundary', async () => {
  const uid = `limit-${Date.now()}`;
  const attempts = await Promise.allSettled(Array.from({ length: 8 }, () => consumeRateLimit(db, uid, 1000, 3)));
  assert.equal(attempts.filter(r => r.status === 'fulfilled').length, 3);
  assert.ok(attempts.filter(r => r.status === 'rejected').every((r: any) => r.reason.code === 'resource-exhausted'));
  await consumeRateLimit(db, `${uid}-other`, 1000, 3);
  await consumeRateLimit(db, uid, 61000, 3);
});

test('task turns cannot be forged and populated/last sessions cannot be deleted', async () => {
  const { room, users, a, b, call, expense } = await fixture();
  const anchor = Date.now();
  await room.collection('tasks').doc('turn').set({ currentTurnMemberId: a, rotationMemberIds: [a,b], rotationStartDate: anchor, lastUpdated: anchor, activeDays: [0,1,2,3,4,5,6], daysPerTurn: 1, timezoneOffsetMinutes: -330 });
  await assert.rejects(call(users[1], 'advanceTask', { id: 'turn', automatic: false, expectedUpdatedAt: anchor }), /permission/);
  assert.deepEqual(await call(users[1], 'advanceTask', { id: 'turn', automatic: true, expectedUpdatedAt: anchor }), { unchanged: true });
  await call(users[0], 'advanceTask', { id: 'turn', automatic: false, expectedUpdatedAt: anchor });
  assert.equal((await room.collection('tasks').doc('turn').get()).data().currentTurnMemberId, b);
  assert.deepEqual(await call(users[0], 'advanceTask', { id: 'turn', automatic: false, expectedUpdatedAt: anchor }), { unchanged: true });
  await assert.rejects(call(users[0], 'deleteSeason', { id: 's' }), /one existing session/);
  await call(users[0], 'createExpense', { requestId: 'one', expense });
  await room.collection('seasons').doc('empty').set({ startDate: 2 });
  await assert.rejects(call(users[0], 'deleteSeason', { id: 's' }), /financial source/);
  await assert.rejects(call(users[1], 'deleteSeason', { id: 'empty' }), /permission/);
  await call(users[0], 'deleteSeason', { id: 'empty' });
  assert.equal((await room.collection('seasons').doc('empty').get()).exists, false);
});

test('approval racing a new expense keeps all cash and shares consistent; descriptive edit survives member exit', async () => {
  const { room, users, a, b, call, expense } = await fixture();
  const source = await call(users[0], 'createExpense', { requestId: 'first', expense });
  const paymentId = `${b}__abcdefghijklmnop`;
  await call(users[1], 'createPayment', { requestId: paymentId, toMemberId: a, amount: 150, method: 'Cash' });
  await Promise.all([call(users[0], 'transitionPayment', { id: paymentId, status: 'approved' }), call(users[0], 'createExpense', { requestId: 'second', expense })]);
  const sources = (await room.collection('expenses').get()).docs.map((d: any) => d.data());
  const payments = (await room.collection('payments').get()).docs.map((d: any) => d.data());
  const forward = calculatePendingDebtsBetweenMembers(sources, payments, b, a).reduce((n, d) => n + d.pendingAmount, 0);
  const reverse = calculatePendingDebtsBetweenMembers(sources, payments, a, b).reduce((n, d) => n + d.pendingAmount, 0);
  assert.equal(forward - reverse, 50);
  await room.collection('members').doc(b).update({ isActive: false });
  const old = (await room.collection('expenses').doc(source.id).get()).data();
  await call(users[0], 'updateExpense', { id: source.id, expectedRevision: stableSerialize(old), expense: { ...expense, title: 'Description corrected' } });
});

test('only the creator can tear down a room, including immutable financial receipts', async () => {
  const { room, users, call, expense } = await fixture();
  await call(users[0], 'createExpense', { requestId: 'one', expense });
  await assert.rejects(call(users[1], 'deleteRoom', {}), /permission/);
  await assert.rejects(call(users[3], 'deleteRoom', {}), /permission/);
  await call(users[0], 'deleteRoom', {});
  assert.equal((await room.get()).exists, false);
  for (const name of ['members','expenses','expenseRequests','seasons','auditLogs']) assert.equal((await room.collection(name).get()).size, 0);
});

test('runtime room pauses enforce server endpoints live and export authorized history only', async () => {
 const {room,users,call,expense,a,b}=await fixture();
 await room.update({roomRules:{features:{expenses:false}}});
 await assert.rejects(call(users[1],'createExpense',{requestId:'paused',expense}),/Admin has paused/);
 await room.update({roomRules:{features:{expenses:true}}});
 const saved=await call(users[0],'createExpense',{requestId:'resumed',expense});
 const privateExpense={...expense,title:'Private owner only',total:100,payerIds:[a],payerAllocations:[{memberId:a,amount:100}],items:[{foodId:null,name:'Solo',basePrice:100,consumers:[{memberId:a,extraAmount:0}]}]};
 await call(users[0],'createExpense',{requestId:'private',expense:privateExpense});
 const csv=(await call(users[1],'exportCsv',{})).csv;
 assert.ok(csv.includes(saved.id));assert.ok(!csv.includes('Private owner only'));assert.ok(csv.includes('Your authorized history'));assert.ok(!csv.includes('pushToken'));
 assert.ok((await call(users[0],'exportCsv',{})).csv.includes('Private owner only'));
 await room.update({roomRules:{features:{exports:false,payments:false,tasks:false}}});
 assert.ok((await call(users[0],'exportCsv',{})).csv.includes('Private owner only'));
 await assert.rejects(call(users[1],'exportCsv',{}),/Admin has paused/);
 await assert.rejects(call(users[1],'createPayment',{requestId:`${b}__abcdefghijklmnop`,toMemberId:a,amount:10,method:'Cash'}),/Admin has paused/);
 await assert.rejects(call(users[3],'advanceTask',{id:'none',automatic:false,expectedUpdatedAt:1}),/Admin has paused/);
});
