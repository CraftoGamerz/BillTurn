import { checkExpenseReceipt } from './expensePolicy';

// Shared by the native store and lifecycle integration tests. All reads in the
// callback precede writes; Firestore retries on a concurrent receipt commit.
export async function commitExpenseRequest(db: any, receiptRef: any, creator: string, fingerprint: string, commit: (transaction: any) => Promise<void>): Promise<boolean> {
  return db.runTransaction(async (transaction: any) => {
    const snapshot = await transaction.get(receiptRef);
    if (checkExpenseReceipt(snapshot.exists ? snapshot.data() : null, creator, fingerprint)) return false;
    await commit(transaction);
    return true;
  });
}
