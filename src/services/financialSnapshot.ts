import {decodeSparkExpenses,decodeSparkPayments} from './sparkCodec';
import { Expense, Payment, Season } from '../types';

/** All financial writes change financialRevision in the same server transaction.
 * Bracketing the queries prevents mixing expenses from one revision with payments from another. */
export async function readFinancialSnapshot(roomRef: any, memberId: string, fullHistory: boolean) {
  const records = (snapshot: any) => snapshot.docs.map((d: any) => ({ ...d.data(), id: d.id }));
  const query = (name: string) => fullHistory ? roomRef.collection(name) : roomRef.collection(name).where('involvedMemberIds', 'array-contains', memberId);
  for (let attempt = 0; attempt < 3; attempt++) {
    const before = await roomRef.get({ source: 'server' });
    if (!before.exists || before.data().isDeleted) throw new Error('This room is no longer available.');
    const [expenses, payments, seasons] = await Promise.all([
      query('expenses').get({ source: 'server' }), query('payments').get({ source: 'server' }), roomRef.collection('seasons').get({ source: 'server' }),
    ]);
    const after = await roomRef.get({ source: 'server' });
    if ([before, after, expenses, payments, seasons].some(s => s.metadata?.fromCache || s.metadata?.hasPendingWrites)) throw new Error('Connect to verify your latest balances.');
    if (!after.exists || after.data().isDeleted) throw new Error('This room is no longer available.');
    if ((before.data().financialRevision || 0) !== (after.data().financialRevision || 0) || before.data().activeSeasonId !== after.data().activeSeasonId) continue;
    const decoded = decodeSparkExpenses(records(expenses));
    return { expenses: decoded, payments: decodeSparkPayments(records(payments), decoded), seasons: records(seasons) as Season[], activeSeasonId: after.data().activeSeasonId };
  }
  throw new Error('Your room is updating. Please retry in a moment.');
}
