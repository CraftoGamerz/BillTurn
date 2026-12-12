import { Expense, Payment, RoomRules } from '../types';
import { pairLockId, paymentCancellationOpen, paymentPlan } from './settlementPolicy';
import { paymentAudience } from './expensePrivacy';
import { planSmallBalanceSettlements } from './waterfallService';
import { calculateExpenseDebtTransfers } from './expenseService';
import {ApiError} from './apiError';

const data = (s: any) => ({ ...s.data(), id: s.id });
const changed = 'PAIR_CHANGED_RETRY';

/** Enumerate between lock reads. Any competing payment transition forces a fresh enumeration. */
export async function withPairSnapshot(db: any, roomRef: any, actor: string, from: string, to: string, commit: (tx: any, context: { expenses: Expense[]; payments: Payment[]; room: any; ledgerRef: any; revision: number }) => Promise<any>) {
  const ledgerRef = roomRef.collection('pairLedgers').doc(pairLockId(from, to));
  if (db.serverSnapshot) return db.runTransaction(async (tx: any) => {
    const lock = await tx.get(ledgerRef);
    const room = await tx.get(roomRef);
    // Admin SDK transaction queries include new expenses as well as modified ones.
    // The authenticated server wrapper also serializes all financial room writes.
    const ex = await tx.get(roomRef.collection('expenses'));
    const pay = await tx.get(roomRef.collection('payments'));
    return commit(tx, { expenses: ex.docs.map(data), payments: pay.docs.map(data), room: room.data(), ledgerRef, revision: lock.data()?.revision || 0 });
  });
  for (let attempt = 0; attempt < 4; attempt++) {
    const before = await ledgerRef.get({ source: 'server' });
    const revision = before.data()?.revision || 0;
    const scoped = (name: string) => [from, to].includes(actor) ? roomRef.collection(name).where('involvedMemberIds', 'array-contains', actor) : roomRef.collection(name);
    const [ex, pay] = await Promise.all([
      scoped('expenses').get({ source: 'server' }),
      scoped('payments').get({ source: 'server' }),
    ]);
    const expenseDocs = ex.docs.filter((d: any) => calculateExpenseDebtTransfers(data(d) as Expense).some(t => [from, to].includes(t.debtorMemberId) && [from, to].includes(t.creditorMemberId)));
    const refs = [...expenseDocs, ...pay.docs.filter((d: any) => [from, to].includes(d.data().fromMemberId) && [from, to].includes(d.data().toMemberId))];
    try {
      return await db.runTransaction(async (tx: any) => {
        const lock = await tx.get(ledgerRef);
        if ((lock.data()?.revision || 0) !== revision) throw new Error(changed);
        const room = await tx.get(roomRef);
        const snapshots = await Promise.all(refs.map((d: any) => tx.get(d.ref)));
        const expenses = snapshots.slice(0, expenseDocs.length).filter((s: any) => s.exists).map(data) as Expense[];
        const payments = snapshots.slice(expenseDocs.length).filter((s: any) => s.exists).map(data) as Payment[];
        return commit(tx, { expenses, payments, room: room.data(), ledgerRef, revision });
      });
    } catch (error: any) { if (!String(error?.message).includes(changed) || attempt === 3) throw error; }
  }
}

export async function createPaymentRequest(db: any, roomRef: any, actor: string, requestId: string, to: string, amount: number, method: string, note = ''): Promise<Payment> {
  if (!requestId.startsWith(`${actor}__`) || !/^[\w-]+__[\w-]{16,100}$/.test(requestId)) throw new Error('Reopen the payment form to create a valid request.');
  if (actor === to || !Number.isFinite(amount) || amount <= 0 || amount > 10000000 || Math.round(amount * 100) <= 0 || Math.abs(amount*100-Math.round(amount*100))>0.000001) throw new Error('Choose another member and a positive amount with at most two decimals.');
  if (typeof method !== 'string' || typeof note !== 'string' || !method.trim() || method.length > 50 || note.length > 500) throw new Error('Check the payment method and note length.');
  const ref = roomRef.collection('payments').doc(requestId);
  const audit = roomRef.collection('auditLogs').doc();
  const lock = roomRef.collection('pairLedgers').doc(pairLockId(actor, to));
  return db.runTransaction(async (tx: any) => {
    const existing = await tx.get(ref);
    const cleanAmount = Math.round(amount * 100) / 100;
    if (existing.exists) {
      const p = data(existing) as Payment;
      if (p.fromMemberId !== actor || p.toMemberId !== to || p.amount !== cleanAmount || p.method !== method.trim() || (p.note || '') !== note.trim()) throw new Error('This request was already saved with different details. Start a new payment.');
      return p;
    }
    const room = await tx.get(roomRef);
    const recipient = await tx.get(roomRef.collection('members').doc(to));
    const ledger = await tx.get(lock);
    if (!recipient.data()?.isActive || room.data()?.isDeleted) throw new Error('This room or recipient is no longer available.');
    const p: Payment = { id: requestId, roomId: roomRef.id, seasonId: room.data().activeSeasonId, fromMemberId: actor, toMemberId: to, amount: cleanAmount, method: method.trim(), status: 'pending', settlementVersion: 2, allocations: [], offsetAllocations: [], creditAmount: 0, createdAt: Date.now(), involvedMemberIds: [actor, to], ...(note.trim() ? { note: note.trim() } : {}) };
    tx.set(ref, p);
    tx.set(lock, { revision: (ledger.data()?.revision || 0) + 1 }, { merge: true });
    tx.set(audit, { id: audit.id, roomId: roomRef.id, memberId: actor, action: 'Create Payment', details: `Requested ${p.amount} via ${p.method}`, timestamp: p.createdAt, involvedMemberIds: [actor, to] });
    return p;
  });
}

export async function transitionPayment(db: any, roomRef: any, actor: string, id: string, status: 'approved' | 'rejected' | 'cancelled'): Promise<Payment> {
  const ref = roomRef.collection('payments').doc(id);
  const initial = await ref.get({ source: 'server' });
  if (!initial.exists) throw new ApiError('not-found','Payment no longer exists.',404);
  const p = data(initial) as Payment;
  const expectedActor = status === 'cancelled' ? p.fromMemberId : p.toMemberId;
  if (actor !== expectedActor) throw new ApiError('permission-denied','Only the payment sender/recipient can perform this action.',403);
  const audit = roomRef.collection('auditLogs').doc();
  const finish = async (tx: any, context: any) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error('Payment no longer exists.');
    const current = data(snap) as Payment;
    if (current.status === status) return current;
    if (current.status !== 'pending') throw new Error('This payment was already reviewed.');
    if (status === 'cancelled' && !paymentCancellationOpen(current, context.room?.roomRules as RoomRules)) throw new Error('The cancellation window has ended. Ask the recipient to review this request.');
    const result: Payment = status === 'approved'
      ? { ...current, ...paymentPlan(context.expenses, context.payments, current.fromMemberId, current.toMemberId, current.amount), status, approvedAt: Date.now(), settlementVersion: 2 }
      : { ...current, status, reviewedAt: Date.now() };
    if (status === 'approved') {
      result.involvedMemberIds = paymentAudience(result, context.expenses);
      const ids = new Set([...result.allocations, ...(result.offsetAllocations || [])].map(a => a.expenseId));
      result.settlementExpenseIds = context.expenses.filter((e: Expense) => ids.has(e.id)).map((e: Expense) => e.id);
      if (result.settlementExpenseIds!.length > 450) throw new Error('This payment covers more than 450 expense sources. Use smaller partial payments so each settlement can commit atomically.');
      result.settlementExpenseIds!.forEach(id => tx.update(roomRef.collection('expenses').doc(id), { settledByPaymentId: result.id }));
    }
    tx.set(ref, result);
    tx.set(context.ledgerRef, { revision: context.revision + 1 }, { merge: true });
    tx.set(audit, { id: audit.id, roomId: roomRef.id, memberId: actor, action: `${status} Payment`, details: `${current.amount} ${current.fromMemberId} → ${current.toMemberId}`, timestamp: Date.now(), involvedMemberIds: result.involvedMemberIds || [current.fromMemberId, current.toMemberId] });
    return result;
  };
  if (status === 'approved') return withPairSnapshot(db, roomRef, actor, p.fromMemberId, p.toMemberId, finish);
  const ledgerRef = roomRef.collection('pairLedgers').doc(pairLockId(p.fromMemberId, p.toMemberId));
  return db.runTransaction(async (tx: any) => {
    const ledger = await tx.get(ledgerRef);
    const room = await tx.get(roomRef);
    return finish(tx, { room: room.data(), ledgerRef, revision: ledger.data()?.revision || 0 });
  });
}

export async function settlePairRemainder(db: any, roomRef: any, actor: string, from: string, to: string, limit: number): Promise<Payment | null> {
  const ref = roomRef.collection('payments').doc();
  const audit = roomRef.collection('auditLogs').doc();
  return withPairSnapshot(db, roomRef, actor, from, to, async (tx, ctx) => {
    const plan = planSmallBalanceSettlements(ctx.expenses, ctx.payments, [from, to], limit)[0];
    if (!plan) return null;
    const p: Payment = { ...plan, id: ref.id, roomId: roomRef.id, seasonId: ctx.room.activeSeasonId, amount: plan.amount, creditAmount: 0, method: 'Admin settlement', status: 'approved', createdAt: Date.now(), approvedAt: Date.now(), isAdminAdjustment: true, approvedByMemberId: actor, note: `Admin remainder adjustment (limit ${limit}); not a cash transfer.`, settlementVersion: 2 };
    p.involvedMemberIds = [...new Set([actor, ...paymentAudience(p, ctx.expenses)])];
    const ids = new Set([...p.allocations, ...(p.offsetAllocations || [])].map(a => a.expenseId));
    p.settlementExpenseIds = ctx.expenses.filter(e => ids.has(e.id)).map(e => e.id);
    if (p.settlementExpenseIds.length > 450) throw new Error('This pair spans too many expense sources for a single automatic adjustment. Settle with smaller ordinary payments first.');
    p.settlementExpenseIds.forEach(id => tx.update(roomRef.collection('expenses').doc(id), { settledByPaymentId: p.id }));
    tx.set(ref, p);
    tx.set(ctx.ledgerRef, { revision: ctx.revision + 1 }, { merge: true });
    tx.set(audit, { id: audit.id, roomId: roomRef.id, memberId: actor, action: 'Admin settlement', timestamp: Date.now(), details: p.note, involvedMemberIds: p.involvedMemberIds });
    return p;
  });
}
