const test = require('node:test');
const assert = require('node:assert/strict');
const { createFinancialHandler } = require('../functions/httpHandler');
class ApiError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }
function setup(verify, action = async () => 'ok') {
  let status = 200, body;
  return {
    handler: createFinancialHandler({ auth: { verifyIdToken: verify }, db: {}, financialAction: action, ApiError, logger: { error() {} } }),
    res: { set() {}, status(n) { status = n; return this; }, json(b) { body = b; } },
    result: () => ({ status, body }),
    req: { method: 'POST', headers: { authorization: 'Bearer valid' }, is: () => true, body: {} },
  };
}
test('missing, invalid and revoked credentials never reach financial actions', async () => {
  for (const token of [undefined, 'Bearer forged', 'Bearer revoked']) {
    let actions = 0;
    const f = setup(async () => { throw new Error('bad'); }, async () => { actions++; });
    f.req.headers.authorization = token;
    await f.handler(f.req, f.res);
    assert.equal(f.result().status, 401); assert.equal(actions, 0);
  }
});
test('HTTP identity comes solely from a verified token, with revocation check enabled', async () => {
  const f = setup(async (token, revoked) => { assert.equal(token, 'valid'); assert.equal(revoked, true); return { uid: 'verified' }; }, async (db, uid) => { assert.equal(uid, 'verified'); return 'saved'; });
  f.req.body = { userId: 'forged' };
  await f.handler(f.req, f.res);
  assert.deepEqual(f.result(), { status: 200, body: { result: 'saved' } });
});
test('rate-limit errors retain 429 and internal SDK errors do not expose internals', async () => {
  for (const [error, status] of [[new ApiError('resource-exhausted', 429), 429], [Object.assign(new Error('private credentials'), { code: 13 }), 500]]) {
    const f = setup(async () => ({ uid: 'a' }), async () => { throw error; });
    await f.handler(f.req, f.res); assert.equal(f.result().status, status);
    assert.doesNotMatch(JSON.stringify(f.result().body), /private credentials/);
  }
});
test('wrong method/content type and oversized request rejected before database access', async () => {
  for (const patch of [{ method: 'GET' }, { is: () => false }, { body: { input: 'x'.repeat(500001) } }]) {
    let calls = 0;
    const f = setup(async () => ({ uid: 'a' }), async () => { calls++; });
    Object.assign(f.req, patch); await f.handler(f.req, f.res);
    assert.ok([400, 405].includes(f.result().status)); assert.equal(calls, 0);
  }
});
test('programming errors never expose private implementation details',async()=>{
 const f=setup(async()=>({uid:'a'}),async()=>{throw new TypeError('private-field internal detail');});await f.handler(f.req,f.res);assert.equal(f.result().status,500);assert.doesNotMatch(JSON.stringify(f.result().body),/private-field|internal detail/);
});
