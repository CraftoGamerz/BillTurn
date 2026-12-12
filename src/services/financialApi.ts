import { formatError } from '../utils/errorHelpers';
import { authModule, firestoreModule } from './firebase';
import { sparkAction } from './sparkActions';
import { Expense } from '../types';

export const expenseInput = (e: Expense) => ({
  title: e.title, note: e.note || '', date: e.date, items: e.items,
  payerIds: e.payerIds, payerAllocations: e.payerAllocations, splitMethod: e.splitMethod,
  total: e.total, guests: e.guests || [], isUtility: !!e.isUtility,
  ...(e.isUtility ? { utilityPeriodStart: e.utilityPeriodStart, utilityPeriodEnd: e.utilityPeriodEnd } : {}),
});

export async function financialApi(roomId: string, action: string, payload: object): Promise<any> {
  const user = authModule?.().currentUser;
  if (!user || !firestoreModule) throw new Error('Your session has ended. Please sign in again.');
  try {
    const result = await sparkAction(firestoreModule(), () => firestoreModule.FieldValue.serverTimestamp(), user.uid, roomId, action, payload);
    if (authModule().currentUser?.uid !== user.uid) throw new Error('Your account changed. Reopen this action in your current room.');
    return result;
  } catch (error: any) {
    // A database denial can also mean stale membership/rules; never invent an admin decision.
    if (String(error?.code || '').includes('permission-denied') && error?.status !== 403) {
      throw Object.assign(new Error('This change could not be verified. Refresh your room and try again. Your draft is kept.'), {code:'save-verification-failed'});
    }
    throw Object.assign(new Error(formatError(error)), {code:error?.code, status:error?.status});
  }
}
