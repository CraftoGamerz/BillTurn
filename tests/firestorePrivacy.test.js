// Authenticated REST calls exercise the real rules; privileged writes only seed fixtures.
const test = require('node:test');
const assert = require('node:assert/strict');
const project = 'demo-billturn';
const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host || !/^(127\.0\.0\.1|localhost):\d+$/.test(host)) throw new Error('Local Firestore emulator required');
const root = `http://${host}/v1/projects/${project}/databases/(default)/documents`;
const room = `privacy-${Date.now()}`;
const member = uid => `${room}_${uid}`;
const wire = value => value === null ? { nullValue: null } : typeof value === 'string' ? { stringValue: value }
  : typeof value === 'boolean' ? { booleanValue: value } : typeof value === 'number' ? { doubleValue: value }
  : Array.isArray(value) ? { arrayValue: { values: value.map(wire) } } : { mapValue: { fields: fields(value) } };
const fields = object => Object.fromEntries(Object.entries(object).map(([k, v]) => [k, wire(v)]));
function token(uid) {
  const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: uid, user_id: uid, aud: project, iss: `https://securetoken.google.com/${project}`, iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+3600, firebase: { sign_in_provider: 'custom', identities: {} } })}.`;
}
async function request(path, uid, method = 'GET', data) {
  return fetch(`${root}/${path}`, { method, headers: { Authorization: `Bearer ${uid === 'system' ? 'owner' : token(uid)}`, 'Content-Type': 'application/json' }, ...(data ? { body: JSON.stringify({ fields: fields(data) }) } : {}) });
}
const path = suffix => `rooms/${room}/${suffix}`;
const profile = uid => ({ roomId: room, userId: uid, role: ['creator','promoted'].includes(uid) ? 'admin' : 'member', displayName: uid, gmail: '', homeMode: false, isActive: true, avatarUrl: null, joinedAt: 1 });
const roomData = { name: 'Privacy test', ownerIds: ['creator'], activeSeasonId: 's', currency: 'INR', createdAt: 1 };
test('creator can change own/other Home Mode directly; members and delegated admins cannot forge owner authority',async()=>{
 const own=path(`members/${member('creator')}`),other=path(`members/${member('bob')}`);
 assert.equal((await request(own,'creator','PATCH',{...profile('creator'),homeMode:true})).status,200);
 assert.equal((await request(other,'creator','PATCH',{...profile('bob'),homeMode:true})).status,200);
 for(const uid of ['alice','promoted'])assert.equal((await request(other,uid,'PATCH',{...profile('bob'),homeMode:false})).status,403);
 assert.equal((await request(other,'creator','PATCH',{...profile('bob'),homeMode:'yes'})).status,403);
 await request(own,'creator','PATCH',profile('creator'));await request(other,'creator','PATCH',profile('bob'));
});
test('private push tokens, server notification leases and theme permissions cannot be forged cross-user',async()=>{
 const target=path(`pushTokens/${member('alice')}`);
 assert.equal((await request(target,'alice','PATCH',{token:'private-test-token'})).status,200);
 for(const uid of ['bob','promoted','creator','nonmember'])for(const method of ['GET','PATCH','DELETE'])assert.equal((await request(target,uid,method,method==='PATCH'?{token:'stolen'}:undefined)).status,403);
 assert.equal((await request(path(`members/${member('alice')}`),'alice','PATCH',{...profile('alice'),pushToken:'public-token'})).status,403);
 assert.equal((await request(target,'alice','PATCH',{token:'ok',role:'admin'})).status,403);
 assert.equal((await request(path('notificationDeliveries/payment_fake'),'alice','PATCH',{attemptedAt:0})).status,403);
 for(const uid of ['alice','bob'])assert.equal((await request(`rooms/${room}`,uid,'PATCH',{...roomData,roomRules:{seasonTheme:'Winter'}})).status,403);
 assert.equal((await request(`rooms/${room}`,'promoted','PATCH',{...roomData,roomRules:{seasonTheme:'Winter'}})).status,200);
 assert.equal((await request(`rooms/${room}`,'creator','PATCH',{...roomData,roomRules:{seasonTheme:'invalid'}})).status,403);
 await request(`rooms/${room}`,'system','PATCH',roomData);
});
test('audit inputs cannot forge financial events or arbitrary privileged fields',async()=>{
 const log={id:'note',roomId:room,memberId:member('alice'),timestamp:Date.now(),involvedMemberIds:[member('alice')],action:'Add Food Item',details:'Tea'};
 assert.equal((await request(path('auditLogs/note'),'alice','PATCH',log)).status,200);
 for(const patch of [{action:'Create Payment'},{action:'Lend Money'},{action:'Update Role'},{balance:999},{memberId:member('bob')},{timestamp:1}])assert.equal((await request(path('auditLogs/forged'),'alice','PATCH',{...log,id:'forged',...patch})).status,403);
 for(const method of ['PATCH','DELETE'])assert.equal((await request(path('auditLogs/note'),'bob',method,method==='PATCH'?{...log,details:'forged'}:undefined)).status,403);
});
test.before(async () => {
  assert.equal((await request(`rooms/${room}`, 'system', 'PATCH', roomData)).status, 200);
  for (const uid of ['creator','alice','bob','outsider','promoted']) assert.equal((await request(path(`members/${member(uid)}`), 'system', 'PATCH', profile(uid))).status, 200);
  for (const collection of ['expenses','payments','auditLogs']) assert.equal((await request(path(`${collection}/private`), 'system', 'PATCH', { involvedMemberIds: [member('alice'),member('bob')], memberId: member('alice') })).status, 200);
});
test('financial reads deny unrelated members and promoted admins; involved participants and creator can read', async () => {
  for (const collection of ['expenses','payments','auditLogs']) {
    for (const uid of ['outsider','promoted','nonmember']) assert.equal((await request(path(`${collection}/private`), uid)).status, 403);
    for (const uid of ['creator','alice','bob']) assert.equal((await request(path(`${collection}/private`), uid)).status, 200);
  }
});
test('only creator grants and revokes private history, with immediate read enforcement', async () => {
  const target = path(`members/${member('promoted')}`);
  const granted = { ...profile('promoted'), canViewAllExpenses: true };
  assert.equal((await request(target, 'promoted', 'PATCH', granted)).status, 403);
  assert.equal((await request(target, 'creator', 'PATCH', granted)).status, 200);
  assert.equal((await request(path('expenses/private'), 'promoted')).status, 200);
  assert.equal((await request(target, 'creator', 'PATCH', { ...granted, canViewAllExpenses: false })).status, 200);
  assert.equal((await request(path('expenses/private'), 'promoted')).status, 403);
});
test('owner promotion, ownership, self-deactivation and audit boundaries', async () => {
  assert.equal((await request(path(`members/${member('creator')}`), 'creator', 'PATCH', { ...profile('creator'), isActive: false })).status, 403);
  assert.equal((await request(path(`members/${member('bob')}`), 'promoted', 'PATCH', { ...profile('bob'), role: 'admin' })).status, 403);
  assert.equal((await request(path(`members/${member('bob')}`), 'promoted', 'PATCH', { ...profile('bob'), isActive: false })).status, 403);
  assert.equal((await request(path('auditLogs/private'), 'promoted', 'DELETE')).status, 403);
  assert.equal((await request(`rooms/${room}`, 'promoted', 'PATCH', { ...roomData, ownerIds: ['promoted'] })).status, 403);
});
test('scoped financial query works while unrestricted member query fails', async () => {
  const query = scoped => fetch(`${root}/rooms/${room}:runQuery`, { method: 'POST', headers: { Authorization: `Bearer ${token('alice')}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'expenses' }], ...(scoped ? { where: { fieldFilter: { field: { fieldPath: 'involvedMemberIds' }, op: 'ARRAY_CONTAINS', value: wire(member('alice')) } } } : {}) } }) });
  assert.equal((await query(false)).status, 403);
  assert.equal((await query(true)).status, 200);
});
test('direct financial writes cannot bypass server validation, including owner and legacy approval', async () => {
  for (const collection of ['expenses','payments','expenseRequests','pairLedgers']) for (const uid of ['alice','bob','promoted','creator']) {
    assert.equal((await request(path(`${collection}/forged`), uid, 'PATCH', { createdBy: uid, total: 1, amount: 1, status: 'approved', allocations: [], involvedMemberIds: [member(uid)] })).status, 403);
  }
  for (const collection of ['expenses','payments']) {
    assert.equal((await request(path(`${collection}/private`), 'alice', 'PATCH', { total: 999, amount: 999, involvedMemberIds: [member('alice')] })).status, 403);
    assert.equal((await request(path(`${collection}/private`), 'creator', 'DELETE')).status, 403);
  }
});
test('identity, permission and arbitrary-field injection denied; creator Home permissions update live', async () => {
  const target = path(`members/${member('bob')}`);
  for (const patch of [{ userId: 'alice' },{ role: 'admin' },{ arbitrary: true },{ canManageHomeMode: false }]) assert.equal((await request(target, 'bob', 'PATCH', { ...profile('bob'), ...patch })).status, 403);
  assert.equal((await request(target, 'promoted', 'PATCH', { ...profile('bob'), canManageHomeMode: false })).status, 403);
  assert.equal((await request(target, 'creator', 'PATCH', { ...profile('bob'), canManageHomeMode: false })).status, 200);
 assert.equal((await request(target, 'bob', 'PATCH', { ...profile('bob'),canManageHomeMode:false,homeMode:true })).status,403);
  assert.equal((await request(target, 'creator', 'PATCH', { ...profile('bob'), canManageHomeMode: true })).status, 200);
  assert.equal((await request(path(`members/${member('forged')}`), 'alice', 'PATCH', profile('forged'))).status, 403);
});
test('room mass assignment, rate-limit tampering and revision forgery denied', async () => {
  for (const patch of [{ financialRevision: 0 }, { arbitrary: true }, { lastElectricityEndDate: 0 }]) assert.equal((await request(`rooms/${room}`, 'creator', 'PATCH', { ...roomData, ...patch })).status, 403);
  assert.equal((await request(`rooms/${room}`, 'promoted', 'PATCH', { ...roomData, isDeleted: true })).status, 403);
  assert.equal((await request('_rateLimits/alice', 'alice', 'PATCH', { count: 0, start: 0 })).status, 403);
  assert.equal((await request('_rateLimits/alice', 'alice')).status, 403);
});

test('direct task-turn changes and session deletion cannot bypass server checks', async () => {
  await request(path('tasks/turn'), 'system', 'PATCH', { currentTurnMemberId: member('alice'), lastUpdated: 1 });
  await request(path('seasons/s'), 'system', 'PATCH', { name: 'Current' });
  for (const uid of ['alice','bob','promoted','creator']) {
    assert.equal((await request(path('tasks/turn'), uid, 'PATCH', { currentTurnMemberId: member('bob'), lastUpdated: Date.now() })).status, 403);
    assert.equal((await request(path('seasons/s'), uid, 'DELETE')).status, 403);
  }
});

test('creator-only live feature switches, scoped reminder preferences and global operator document protection', async () => {
 const paused={...roomData,roomRules:{features:{tasks:false,catalogue:false,joining:false}}};
 assert.equal((await request(`rooms/${room}`,'promoted','PATCH',paused)).status,403);
 assert.equal((await request(`rooms/${room}`,'creator','PATCH',paused)).status,200);
 assert.equal((await request(path('foodCatalog/paused'),'creator','PATCH',{roomId:room,name:'Tea',category:'Food',defaultPrice:1,isActive:true})).status,200);
 for(const uid of ['alice','promoted'])assert.equal((await request(path('foodCatalog/member-paused-'+uid),uid,'PATCH',{roomId:room,name:'Tea',category:'Food',defaultPrice:1,isActive:true})).status,403);
 assert.equal((await request(path(`members/${member('newcomer')}`),'newcomer','PATCH',profile('newcomer'))).status,403);
 assert.equal((await request('appConfig/controls','creator','PATCH',{features:{exports:false}})).status,403);
 const target=path(`members/${member('bob')}`);
 assert.equal((await request(target,'bob','PATCH',{...profile('bob'),canManageHomeMode:true,dueRemindersEnabled:false})).status,200);
 assert.equal((await request(target,'alice','PATCH',{...profile('bob'),canManageHomeMode:true,dueRemindersEnabled:true})).status,403);
 assert.equal((await request(path('reminderState/x'),'creator','PATCH',{lastAttemptAt:0})).status,403);
 assert.equal((await request(`rooms/${room}`,'creator','PATCH',roomData)).status,200);
 assert.equal((await request(path('foodCatalog/resumed'),'creator','PATCH',{roomId:room,name:'Tea',category:'Food',defaultPrice:1,isActive:true})).status,200);
});

test('permanent removal only allows self or creator, keeps immutable history and protects ownership',async()=>{
 const remove=async(target,actor)=>{
   const id=member(target);
   const name='projects/'+project+'/databases/(default)/documents/'+path('members/'+id);
   const data={...profile(target),role:'member',displayName:'Former member',isActive:false};
   return fetch(root+':commit',{method:'POST',headers:{Authorization:'Bearer '+token(actor),'Content-Type':'application/json'},
     body:JSON.stringify({writes:[{update:{name,fields:fields(data)},updateTransforms:[{fieldPath:'removedAt',setToServerValue:'REQUEST_TIME'}]},
        {delete:name.replace('/members/','/pushTokens/')},
        ...(actor===target?[]:[{update:{name:name.replace('/members/','/auditLogs/'),fields:fields({id,roomId:room,memberId:member(actor),timestamp:Date.now(),action:'Remove Member',involvedMemberIds:[member(actor),id]})}}])]})});
 };
 for(const uid of ['former','self'])await request(path('members/'+member(uid)),'system','PATCH',profile(uid));
 for(const actor of ['promoted','alice'])assert.equal((await remove('former',actor)).status,403);
 assert.equal((await remove('creator','creator')).status,403);
 for(const [uid,actor] of [['former','creator'],['self','self']]){
   const res=await remove(uid,actor);assert.equal(res.status,200,await res.text());
   const ref=path('members/'+member(uid));
   assert.equal((await request(ref,'creator','PATCH',profile(uid))).status,403);
   assert.equal((await request(ref,uid,'PATCH',profile(uid))).status,403);
   assert.equal((await request(ref,'creator','DELETE')).status,403);
   assert.equal((await request(path('members/'+member('alice')),uid)).status,403);
 }
});

test('account cleanup can discover own memberships and ownership but never enumerate another user',async()=>{
 const query=(uid,collectionId,fieldPath,op,value)=>fetch(root+':runQuery',{
   method:'POST',headers:{Authorization:'Bearer '+token(uid),'Content-Type':'application/json'},
   body:JSON.stringify({structuredQuery:{
     from:[{collectionId,allDescendants:collectionId==='members'}],
     where:{fieldFilter:{field:{fieldPath},op,value:wire(value)}},
     ...(collectionId==='members'?{orderBy:[{field:{fieldPath:'isActive'},direction:'ASCENDING'}]}:{})
   }})
 });
 for(const id of ['alice','creator']){
   for(const response of [await query(id,'members','userId','EQUAL',id),await query(id,'rooms','ownerIds','ARRAY_CONTAINS',id)])
     assert.equal(response.status,200,await response.text());
 }
 assert.equal((await query('alice','members','userId','EQUAL','bob')).status,403);
 assert.equal((await query('alice','rooms','ownerIds','ARRAY_CONTAINS','creator')).status,403);
});
