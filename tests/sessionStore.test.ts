import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'node:module';
import { createRequire } from 'node:module';

const callbacks = new Map<string, { next: (value: any) => void; error: (error: any) => void }>();
let signouts = 0;
let savedRoom: string | null = null;
let read: (path?:string) => Promise<any> = async () => ({ exists: false });
const ref = (path = ''): any => ({
  id: path.split('/').pop(),
  collection: (name: string) => ref(`${path}/${name}`),
  doc: (name: string) => ref(`${path}/${name}`),
  where: () => ref(path), orderBy: () => ref(path), limit: () => ref(path),
  get: () => read(path),
  onSnapshot: (...args: any[]) => { callbacks.set(path, { next: args.at(-2), error: args.at(-1) }); return () => {}; },
});
const native = { firestoreModule: () => ({ ...ref(), collectionGroup: (name: string) => ref(name) }), signOutFirebase: async () => { signouts++; } };
const originalLoad = (Module as any)._load;
(Module as any)._load = function(request: string, ...args: any[]) {
  const key = request.replace(/\\/g, '/');
  if (key.endsWith('/firebase')) return native;
  if (key.endsWith('/notifications')) return { clearRoomPushToken: async () => {}, syncRoomPushToken: async () => {}, notifyTaskDue: async () => {}, resetPushRegistration() {} };
  if (key.endsWith('/components/Toast')) return { useToastStore: { getState: () => ({ show() {} }) } };
  if (key === '@react-native-async-storage/async-storage') return { getItem: async () => savedRoom, setItem: async () => {}, removeItem: async () => {} };
  return originalLoad.call(this, request, ...args);
};
const req = createRequire(`${process.cwd()}/tests/sessionStore.test.ts`);
const { useBillTurnStore: store } = req('../src/store/useBillTurnStore.ts');
(Module as any)._load = originalLoad;
const user = (uid: string) => ({ uid, email: null, displayName: uid, photoURL: null });
const member = (uid: string) => ({ id: `r_${uid}`, userId: uid, roomId: 'r', role: 'member', isActive: true, homeMode: false });
const snapshot = (rows: any[]) => ({ metadata: { fromCache: false }, docs: rows.map(row => ({ id: row.id, data: () => row })) });
async function load(uid = 'a') {
  read=async path=>path==='/rooms/r'?{exists:true,metadata:{},data:()=>({ownerIds:['creator'],activeSeasonId:'s',financialRevision:1})}:snapshot(path?.endsWith('/expenses')?[{id:'private',date:1,createdAt:1}]:path?.endsWith('/seasons')?[{id:'s'}]:[]);
  store.getState().setUser(user(uid));
  store.getState().loadRoomData('r');
  callbacks.get('/rooms/r')!.next({ id: 'r', exists: true, metadata: {}, data: () => ({ ownerIds: ['creator'], activeSeasonId: 's' }) });
  callbacks.get('/rooms/r/members')!.next(snapshot([member(uid)]));
  callbacks.get('/rooms/r/expenses')!.next(snapshot([{ id: 'private', date: 1, createdAt: 1 }]));
  assert.equal(store.getState().financialReady,false);
  assert.equal(store.getState().expenses.length,0,'partial listeners must never publish a balance');
  await store.getState().refreshFinancialData();
  assert.equal(store.getState().financialReady,true);
}
test.beforeEach(() => { store.getState().setUser(null); callbacks.clear(); savedRoom = null; });
test('same-user auth event preserves loaded data; account change clears it and rejects queued old snapshots', async () => {
  await load(); const late = callbacks.get('/rooms/r/expenses')!.next;
  store.getState().setUser(user('a'));
  assert.equal(store.getState().expenses.length, 1); assert.equal(store.getState().isLoading, false);
  store.getState().setUser(user('b')); late(snapshot([{ id: 'old-secret' }]));
  assert.equal(store.getState().currentRoom, null); assert.deepEqual(store.getState().expenses, []);
});
test('revoked membership clears room immediately; offline retains the last verified values', async () => {
  await load(); callbacks.get('/rooms/r/expenses')!.error({ code: 'unavailable', message: 'offline' });
  assert.equal(store.getState().financialReady,true);
  assert.equal(store.getState().expenses.length, 1);
  callbacks.get('/rooms/r/expenses')!.error({ code: 'permission-denied', message: 'revoked' });
  assert.deepEqual(store.getState().expenses, []); assert.ok(store.getState().currentRoom);
  callbacks.get('/rooms/r/tasks')!.error({ code: 'firestore/permission-denied', message: 'restricted' });
  assert.ok(store.getState().currentRoom, 'restricted tasks must not log out the room');
  assert.deepEqual(store.getState().tasks, []);
  callbacks.get('/rooms/r/members')!.error({ code: 'firestore/permission-denied', message: 'removed' });
  assert.equal(store.getState().currentRoom, null); assert.deepEqual(store.getState().members, []); assert.equal(store.getState().user.uid, 'a');
});
test('same-scope refresh keeps verified content until a new coherent snapshot arrives',async()=>{
 await load();let release:(v:any)=>void=()=>{};let blocked=true;
 read=async path=>path==='/rooms/r'?{exists:true,metadata:{},data:()=>({ownerIds:['creator'],activeSeasonId:'s',financialRevision:1})}:path?.endsWith('/expenses')&&blocked?new Promise(done=>{release=done;}):snapshot(path?.endsWith('/seasons')?[{id:'s'}]:[]);
 const refresh=store.getState().refreshFinancialData();await new Promise(done=>setImmediate(done));assert.equal(store.getState().financialReady,true);assert.equal(store.getState().financialRefreshing,true);assert.equal(store.getState().expenses[0].id,'private');
 blocked=false;release(snapshot([{id:'updated',date:2,createdAt:2}]));await refresh;assert.equal(store.getState().financialReady,true);assert.equal(store.getState().financialRefreshing,false);assert.equal(store.getState().expenses[0].id,'updated');
});
test('failed refresh retains verified values; explicit access denial discards them',async()=>{
 await load();read=async()=>{throw {code:'unavailable',message:'offline'};};await assert.rejects(store.getState().refreshFinancialData());assert.equal(store.getState().financialReady,true);assert.equal(store.getState().expenses[0].id,'private');assert.ok(store.getState().financialError);
 read=async()=>{throw {code:'permission-denied',message:'revoked'};};await assert.rejects(store.getState().refreshFinancialData());assert.equal(store.getState().financialReady,false);assert.deepEqual(store.getState().expenses,[]);
});
test('reconnecting the same room preserves verified state; account and access-scope changes invalidate it',async()=>{
 await load();store.getState().loadRoomData('r',true);assert.equal(store.getState().financialReady,true);
 callbacks.get('/rooms/r')!.next({id:'r',exists:true,metadata:{},data:()=>({ownerIds:['creator'],activeSeasonId:'s'})});callbacks.get('/rooms/r/members')!.next(snapshot([member('a')]));assert.equal(store.getState().financialReady,true);assert.equal(store.getState().expenses[0].id,'private');
 callbacks.get('/rooms/r/members')!.next(snapshot([{...member('a'),role:'admin',canViewAllExpenses:true}]));assert.equal(store.getState().financialReady,false);assert.deepEqual(store.getState().expenses,[]);
});
test('default session changes publish alongside the matching financial snapshot',async()=>{
 await load();let release:(v:any)=>void=()=>{};
 read=async path=>path==='/rooms/r'?{exists:true,metadata:{},data:()=>({ownerIds:['creator'],activeSeasonId:'next',financialRevision:2})}:path?.endsWith('/expenses')?new Promise(done=>{release=done;}):snapshot(path?.endsWith('/seasons')?[{id:'s'},{id:'next'}]:[]);
 callbacks.get('/rooms/r')!.next({id:'r',exists:true,metadata:{},data:()=>({ownerIds:['creator'],activeSeasonId:'next',financialRevision:2})});assert.equal(store.getState().currentRoom.activeSeasonId,'s');assert.equal(store.getState().viewingSeasonId,'s');assert.equal(store.getState().financialReady,true);
 const pending=store.getState().refreshFinancialData();await new Promise(done=>setImmediate(done));release(snapshot([{id:'new-source',date:2,createdAt:2,seasonId:'next'}]));await pending;assert.equal(store.getState().currentRoom.activeSeasonId,'next');assert.equal(store.getState().viewingSeasonId,'next');assert.equal(store.getState().expenses[0].id,'new-source');
});
test('saved room starts native listeners without blocking reads; empty cache never routes to login',async()=>{
 store.getState().setUser(null);store.getState().setUser(user('a'));savedRoom='r';
 read=async()=>{throw new Error('startup must not wait for this read');};
 await store.getState().findAndLoadUserRoom('a');assert.equal(store.getState().isLoading,true);
 callbacks.get('/rooms/r')!.next({id:'r',exists:false,metadata:{fromCache:true}});
 callbacks.get('/rooms/r/members')!.next({...snapshot([]),metadata:{fromCache:true}});
 assert.equal(store.getState().isLoading,true);assert.equal(store.getState().user.uid,'a');assert.equal(store.getState().financialReady,false);
 savedRoom=null;
});

test('logout clears displayed data before native sign-out; pending old room lookup cannot restore it', async () => {
  await load(); savedRoom = 'r';
  let resolve: (value: any) => void = () => {};
  read = () => new Promise(done => { resolve = done; });
  const pending = store.getState().findAndLoadUserRoom('a');
  await new Promise(done => setImmediate(done));
  const logout = store.getState().signOut();
  assert.equal(store.getState().user, null); assert.deepEqual(store.getState().expenses, []);
  store.getState().setUser(user('b'));
  resolve({ exists: true, data: () => ({ isActive: true }) });
  await Promise.all([pending, logout]);
  assert.equal(store.getState().currentRoom, null); assert.equal(store.getState().user.uid, 'b'); assert.equal(signouts, 1);
});

test('switching rooms clears old financial data and ignores queued snapshots', async()=>{
 await load();
 const late=callbacks.get('/rooms/r/members')!.next;
 read=async path=>({exists:true,data:()=>path==='/rooms/new'?{name:'Second'}:{...member('a'),roomId:'new'}});
 await store.getState().switchRoom('new');
 late(snapshot([member('a')]));
 assert.equal(store.getState().currentMember,null);
 assert.equal(store.getState().financialReady,false);
 assert.deepEqual(store.getState().expenses,[]);
 assert.ok(callbacks.has('/rooms/new/members'));
});
test('switch cannot reactivate a revoked membership or discard the active room',async()=>{
 await load();
 read=async()=>({exists:true,data:()=>({userId:'a',isActive:false})});
 await assert.rejects(store.getState().switchRoom('other'));
 assert.equal(store.getState().currentRoom.id,'r');
 assert.equal(store.getState().financialReady,true);
});
