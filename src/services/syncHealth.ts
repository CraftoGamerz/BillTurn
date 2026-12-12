export type ListenerHealth = 'connecting' | 'live' | 'offline' | 'error';
export function combinedSyncHealth(states: ListenerHealth[]): ListenerHealth {
  if (states.includes('error')) return 'error';
  if (states.includes('offline')) return 'offline';
  if (!states.length || states.includes('connecting')) return 'connecting';
  return 'live';
}
export function revokedAccessScope(scope: string, error: { code?: string }): 'room' | 'financial' | null {
  if (!['permission-denied', 'firestore/permission-denied'].includes(error.code || '')) return null;
  return ['expenses', 'payments', 'auditLogs'].includes(scope) ? 'financial' : ['Room','Members'].includes(scope) ? 'room' : null;
}
