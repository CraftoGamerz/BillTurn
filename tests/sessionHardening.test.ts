import test from 'node:test';
import assert from 'node:assert/strict';
import { authenticatedRequest, signOutProviders, withDeadline, createAuthQueue } from '../src/services/sessionPolicy';

const response = (status: number) => ({ status, ok: status === 200, json: async () => ({ result: 'saved', error: { message: 'denied' } }) });
test('room discovery has a bounded timeout and returns cached responses immediately', async () => {
  assert.equal(await withDeadline(Promise.resolve('cached'), 30), 'cached');
  await assert.rejects(withDeadline(new Promise(() => {}), 5), /timed out/);
});

test('new login waits for logout/provider cleanup and a failed operation does not poison the queue', async () => {
  const run = createAuthQueue(); const events: string[] = [];
  let release: () => void = () => {};
  const logout = run(async () => { events.push('logout'); await new Promise<void>(resolve => { release = resolve; }); events.push('cleared'); });
  const login = run(async () => { events.push('login'); });
  await new Promise(resolve => setImmediate(resolve)); assert.deepEqual(events, ['logout']);
  release(); await Promise.all([logout, login]); assert.deepEqual(events, ['logout', 'cleared', 'login']);
  await assert.rejects(run(async () => { throw new Error('provider failed'); }));
  assert.equal(await run(async () => 'retry'), 'retry');
});
test('expired token retries once with refresh; repeat 401 expires session without looping', async () => {
  const refreshes: boolean[] = []; let expired = 0, calls = 0;
  const auth = { currentUser: { getIdToken: async (force: boolean) => { refreshes.push(force); return 'token'; } } };
  await assert.rejects(authenticatedRequest(auth, async () => { calls++; return response(401); }, async () => { expired++; }), /session expired/);
  assert.deepEqual(refreshes, [false, true]); assert.equal(calls, 2); assert.equal(expired, 1);
});
test('normal requests use native cached token; network and permission errors retain session', async () => {
  let expired = 0; const refreshes: boolean[] = [];
  const auth = { currentUser: { getIdToken: async (force: boolean) => { refreshes.push(force); return 'token'; } } };
  assert.equal(await authenticatedRequest(auth, async () => response(200), async () => { expired++; }), 'saved');
  await assert.rejects(authenticatedRequest(auth, async () => response(403), async () => { expired++; }), /denied/);
  await assert.rejects(authenticatedRequest(auth, async () => { throw new Error('offline'); }, async () => { expired++; }), /offline/);
  assert.deepEqual(refreshes, [false, false, false]); assert.equal(expired, 0);
});
test('account switch during a request discards old response and never signs out new account', async () => {
  const auth: any = { currentUser: { getIdToken: async () => 'old' } }; let expired = 0;
  await assert.rejects(authenticatedRequest(auth, async () => { auth.currentUser = {}; return response(401); }, async () => { expired++; }), /account changed/);
  assert.equal(expired, 0);
});
test('revoked native credentials clear session; provider logout failure cannot skip Firebase', async () => {
  let expired = 0, firebase = 0;
  await assert.rejects(authenticatedRequest({ currentUser: { getIdToken: async () => { throw { code: 'auth/user-token-expired' }; } } }, async () => response(200), async () => { expired++; }));
  assert.equal(expired, 1);
  await signOutProviders(async () => { firebase++; }, async () => { throw new Error('Google unavailable'); });
  assert.equal(firebase, 1);
  await assert.rejects(signOutProviders(async () => { throw new Error('Firebase failure'); }, async () => {}), /Firebase failure/);
});
