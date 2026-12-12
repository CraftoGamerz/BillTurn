// Keep token verification outside the action dispatcher; body identity is never used.
exports.createFinancialHandler = ({ auth, db, financialAction, ApiError, logger }) => async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: { code: 'invalid-argument', message: 'POST required.' } });
  const token = /^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1];
  let identity;
  try {
    if (!token) throw new Error('Missing token');
    identity = await auth.verifyIdToken(token, true);
  } catch {
    return res.status(401).json({ error: { code: 'unauthenticated', message: 'Please sign in again.' } });
  }
  if (!req.is('application/json') || Buffer.byteLength(JSON.stringify(req.body || {})) > 500000) return res.status(400).json({ error: { code: 'invalid-argument', message: 'Invalid or oversized request.' } });
  try {
    const result = await financialAction(db, identity.uid, req.body);
    return res.json({ result: result ?? null });
  } catch (error) {
    const expected = error instanceof ApiError;
    const internal = !expected && (error.code || error instanceof TypeError || error instanceof RangeError || error instanceof SyntaxError);
    if (internal) logger.error('Financial operation failed', { code: String(error.code) });
    if(expected && error.status===429)res.set('Retry-After','60');
    return res.status(expected ? error.status : internal ? 500 : 400).json({ error: { code: expected ? error.code : internal ? 'internal' : 'invalid-argument', message: internal ? 'Could not save. Please retry.' : error.message } });
  }
};
