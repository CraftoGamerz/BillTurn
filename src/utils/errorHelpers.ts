export function formatError(error: any): string {
  if (!error) return 'Something went wrong. Please try again.';
  const message = typeof error === 'string' ? error : error.message || '';
  const code = String(error.code || '').toLowerCase();
  const lower = `${code} ${message}`.toLowerCase();
  if (code==='service-not-deployed') return 'Saving is unavailable because the server setup is incomplete. This is not an admin permission restriction. Your draft is kept; try again after setup.';
  if (code==='not-found') return message.slice(0,240)||'This record no longer exists. Refresh and try again.';
  if (/permission.denied|insufficient permissions|not authorized|do not have permission/.test(lower)) return 'Admin has restricted this action. Contact your room admin for access.';
  if (error.status>=500) return 'The service could not complete this action. Please try again shortly.';
  if (/timed out|timeout|aborterror/.test(lower)) return 'This is taking too long. Please try again.';
  if (code==='unavailable'||/offline|network|failed to fetch|firestore\/unavailable/.test(lower)) return 'No connection right now. Your changes are still here; please try again.';
  if (/unauthenticated|token.expired|session.expired/.test(lower)) return 'Your session has ended. Please sign in again.';
  if (/resource.exhausted|too many requests/.test(lower)) return 'A little too fast. Please wait a minute and try again.';
  if (/firebase|firestore|grpc|index.*required|internal|stack trace|sql|https?:|unexpected token|doctype|json/.test(lower)) return 'This action is unavailable right now. Please try again shortly.';
  return message.slice(0, 240) || 'Something went wrong. Please try again.';
}
