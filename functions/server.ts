import { buildHistoryCsv } from '../src/services/csvExport';
import { actionFeature, featureEnabled, restrictionMessage } from '../src/services/featurePolicy';
import { Expense, Member, Room } from '../src/types';
import { calculateExpenseTotal, normalizeExpenseItems } from '../src/services/expenseService';
import { assertItemFunding, assertExpenseAmounts, assertExpenseOptions, assertExpenseWindow, checkExpenseReceipt, expenseTitleIssue, stableSerialize } from '../src/services/expensePolicy';
import { expenseItemIssues } from '../src/services/expenseValidation';
import { canViewAllHistory, expenseAudience, isRoomOwner, isRoomAdmin } from '../src/services/expensePrivacy';
import { createPaymentRequest, transitionPayment, settlePairRemainder } from '../src/services/paymentTransactions';
import { countScheduledDays } from '../src/services/taskRotation';
import { loanExpense } from '../src/services/lendingPolicy';
import {ApiError} from '../src/services/apiError';
export {ApiError} from '../src/services/apiError';
import {createHash} from 'node:crypto';
const deny = () => { throw new ApiError('permission-denied', 'You do not have permission for this action.', 403); };
export function shape(value: any, keys: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !keys.includes(k))) throw new ApiError('invalid-argument', 'Unexpected request fields.');
}
function id(value: any): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,240}$/.test(value)) throw new ApiError('invalid-argument', 'Invalid identifier.');
  return value;
}
function list(value: any, max = 100): any[] {
  if (!Array.isArray(value) || value.length > max) throw new ApiError('invalid-argument', 'Invalid or oversized list.');
  return value;
}
const records = (snap: any) => snap.docs.map((d: any) => ({ ...d.data(), id: d.id }));
const expenseKeys = ['title', 'note', 'date', 'items', 'payerIds', 'payerAllocations', 'splitMethod', 'total', 'guests', 'isUtility', 'utilityPeriodStart', 'utilityPeriodEnd'];
const financial = (e: any) => stableSerialize({
  items: normalizeExpenseItems(e.items), total: e.total, payerIds: e.payerIds,
  payerAllocations: e.payerAllocations, splitMethod: e.splitMethod, guests: e.guests || [],
  isUtility: !!e.isUtility, utilityPeriodStart: e.utilityPeriodStart || null, utilityPeriodEnd: e.utilityPeriodEnd || null,
});

// Rate records are inaccessible to clients. The transaction prevents concurrent bypass.
export async function consumeRateLimit(db: any, uid: string, now = Date.now(), limit = 60) {
  const ref = db.collection('_rateLimits').doc(uid);
  await db.runTransaction(async (tx: any) => {
    const old = (await tx.get(ref)).data();
    const current = old && now < old.start + 60000;
    if (current && old.count >= limit) throw new ApiError('resource-exhausted', 'Too many requests. Try again in a minute.', 429);
    tx.set(ref, { start: current ? old.start : now, count: current ? old.count + 1 : 1 });
  });
}

export function validateExpense(input: any, room: Room, members: Member[], uid: string, existing?: Expense): Expense {
  shape(input, expenseKeys);
  const issue = expenseTitleIssue(input.title);
  if (issue) throw new Error(issue);
  const active = new Set(members.filter(m => m.isActive).map(m => m.id));
  // Descriptive corrections must remain possible after an involved member leaves.
  if (existing && financial(existing) === financial(input)) {
    expenseAudience(existing).forEach(memberId => active.add(memberId));
  }
  const guests = list(input.guests || []);
  guests.forEach(g => {shape(g, ['id', 'name', 'sponsorMemberId', 'historyDeleted']);if(typeof g.id!=='string'||typeof g.name!=='string'||typeof g.sponsorMemberId!=='string'||(g.historyDeleted!==undefined&&typeof g.historyDeleted!=='boolean'))throw new ApiError('invalid-argument','Invalid guest details.');});
  assertExpenseOptions(input.splitMethod, guests, active, input.note, input.isUtility ? { periodStart: input.utilityPeriodStart, periodEnd: input.utilityPeriodEnd } : undefined);
  if (typeof input.isUtility !== 'boolean') throw new Error('Invalid expense type.');
  const items = list(input.items);
  const food = (f: any) => {shape(f, ['foodId', 'name', 'price', 'quantity', 'extraAmount']);if(typeof f.name!=='string'||!f.name.trim()||f.name.length>500||(f.foodId!==null&&typeof f.foodId!=='string')||!Number.isFinite(f.price)||f.price<0||f.price>10000000)throw new ApiError('invalid-argument','Invalid item details.');};
  items.forEach(item => {
    shape(item, ['lineId', 'parentLineId', 'assignedAmounts', 'payerAllocations', 'foodId', 'name', 'basePrice', 'amountMode', 'consumers']);
    if (item.payerAllocations !== undefined) list(item.payerAllocations, 500).forEach(a => shape(a, ['memberId', 'amount']));
    if(typeof item.name!=='string'||(item.foodId!==null&&typeof item.foodId!=='string')||['lineId','parentLineId'].some(k=>item[k]!==undefined&&(typeof item[k]!=='string'||item[k].length>240)))throw new ApiError('invalid-argument','Invalid item details.');
    if (item.assignedAmounts) list(item.assignedAmounts, 500).forEach(a => shape(a, ['memberId', 'amount']));
    list(item.consumers, 500).forEach(c => {
      shape(c, ['memberId', 'extraAmount', 'quantity', 'additionalFoods', 'overrideFood']);
      list(c.additionalFoods || []).forEach(food);
      if (c.overrideFood) food(c.overrideFood);
    });
  });
  const issues = expenseItemIssues(items, new Set([...active, ...guests.map(g => g.id)]));
  if (issues.length) throw new Error(issues[0]);
  list(input.payerIds, 500);
  list(input.payerAllocations, 500).forEach(a => shape(a, ['memberId', 'amount']));
  const cleanItems = normalizeExpenseItems(items);
  const total = calculateExpenseTotal(cleanItems);
  assertExpenseAmounts(input.total, total, input.payerIds, active, input.payerAllocations);
  assertItemFunding(items, active, input.payerAllocations);
  if (existing?.items.some(i => i.payerAllocations !== undefined) && !items.every(i => i.payerAllocations !== undefined)) throw new Error('Keep the recorded payer amounts for every item.');
  if (!Number.isFinite(input.date) || input.date <= 0 || input.date > Date.now() + 86400000) throw new Error('Invalid expense date.');
  const result: Expense = {
    id: existing?.id || '', roomId: room.id, seasonId: existing?.seasonId || room.activeSeasonId,
    createdBy: existing?.createdBy || uid, createdAt: existing?.createdAt || Date.now(),
    title: input.title.trim(), note: input.note?.trim() || '', date: input.date,
    splitMethod: input.splitMethod, total, items: cleanItems,
    payerIds: input.payerIds, payerAllocations: input.payerAllocations.map((a: any) => ({ memberId: a.memberId, amount: Math.round(a.amount * 100) / 100 })),
    isUtility: input.isUtility,
    ...(guests.length ? { guests } : {}),
    ...(input.isUtility ? { utilityPeriodStart: input.utilityPeriodStart, utilityPeriodEnd: input.utilityPeriodEnd,
      ...(!existing?.isUtility || existing.utilitySettlementVersion ? { utilitySettlementVersion: 1 as const } : {}) } : {}),
    ...(existing?.settledByPaymentId ? { settledByPaymentId: existing.settledByPaymentId } : {}),
  };
  result.involvedMemberIds = expenseAudience(result);
  return result;
}

export async function financialAction(db: any, uid: string, body: any) {
  // Count invalid authenticated requests too, before expensive history reads.
  await consumeRateLimit(db, uid);
  shape(body, ['roomId', 'action', 'payload']);
  const roomRef = db.collection('rooms').doc(id(body.roomId));
  const actor = `${roomRef.id}_${uid}`;
  const payload = body.payload;
  const policies: Record<string, string[]> = {
    exportCsv: [],
    createLoan: ['requestId','toMemberId','amount','note'],
    createExpense: ['requestId', 'expense'], updateExpense: ['id', 'expectedRevision', 'expense'], deleteExpense: ['id'],
    createPayment: ['requestId', 'toMemberId', 'amount', 'method', 'note'], transitionPayment: ['id', 'status'],
    settlePairRemainder: ['fromMemberId', 'toMemberId', 'limit'], anonymizeGuests: ['name'], setHomeMode: ['memberId', 'homeMode'],
    advanceTask: ['id', 'automatic', 'expectedUpdatedAt'], deleteSeason: ['id'], deleteRoom: [],
  };
  if (!Object.hasOwn(policies, body.action)) throw new ApiError('invalid-argument', 'Unknown action.');
  if(body.action==='exportCsv')await consumeRateLimit(db,'export_'+createHash('sha256').update(uid).digest('hex'),Date.now(),5);
  shape(payload, policies[body.action]);
  const [initialRoom, initialMember] = await Promise.all([roomRef.get(), roomRef.collection('members').doc(actor).get()]);
  if (!initialRoom.exists || (initialRoom.data().isDeleted && body.action !== 'deleteRoom') || !initialMember.data()?.isActive || initialMember.data()?.userId !== uid) deny();
  if (body.action === 'settlePairRemainder' && !canViewAllHistory({ ...initialRoom.data(), id: roomRef.id }, { ...initialMember.data(), id: actor })) deny();

  // Every mutation rechecks membership/privilege in its commit transaction.
  // Incrementing the same room revision serializes edits, new expenses and approvals.
  const secured = {
    serverSnapshot: true,
    runTransaction: (fn: any) => db.runTransaction(async (tx: any) => {
      const roomSnap = await tx.get(roomRef);
      const memberSnap = await tx.get(roomRef.collection('members').doc(actor));
      const controls = await tx.get(db.collection('appConfig').doc('controls'));
      const room = { ...roomSnap.data(), id: roomRef.id } as Room;
      const member = { ...memberSnap.data(), id: actor } as Member;
      if (!roomSnap.exists || (room.isDeleted && body.action !== 'deleteRoom') || !member.isActive || member.userId !== uid) deny();
      const feature = actionFeature(body.action);
      if (feature && !featureEnabled(feature, controls.data()?.features, room.roomRules?.features,isRoomOwner(room,member))) throw new ApiError('admin-restricted', restrictionMessage(feature), 403);
      if (body.action === 'settlePairRemainder' && (!isRoomAdmin(room,member) || !canViewAllHistory(room, member))) deny();
      if (body.action === 'settlePairRemainder') {
        const from = await tx.get(roomRef.collection('members').doc(id(payload.fromMemberId)));
        const to = await tx.get(roomRef.collection('members').doc(id(payload.toMemberId)));
        if (!from.data()?.isActive || !to.data()?.isActive) throw new Error('Choose active room members.');
      }
      const result = await fn(tx, room, member);
      if (body.action !== 'exportCsv') tx.update(roomRef, { financialRevision: (roomSnap.data().financialRevision || 0) + 1 });
      return result;
    }),
  };
  if (body.action === 'deleteRoom') {
    await secured.runTransaction(async (tx: any, room: Room, member: Member) => {
      if (!isRoomOwner(room, member)) deny();
      tx.update(roomRef, { isDeleted: true });
    });
    const collections = await roomRef.listCollections();
    for (const collection of collections) if (collection.id !== 'members') await db.recursiveDelete(collection);
    const members = await roomRef.collection('members').get();
    for (const member of members.docs) if (member.id !== actor) await db.recursiveDelete(member.ref);
    const batch = db.batch();
    batch.delete(roomRef.collection('members').doc(actor));
    batch.delete(roomRef);
    await batch.commit();
    return { deleted: true };
  }
  if (body.action === 'createPayment') return createPaymentRequest(secured, roomRef, actor, id(payload.requestId), id(payload.toMemberId), payload.amount, payload.method, payload.note);
  if (body.action === 'transitionPayment') {
    if (!['approved', 'rejected', 'cancelled'].includes(payload.status)) throw new Error('Invalid payment transition.');
    return transitionPayment(secured, roomRef, actor, id(payload.id), payload.status);
  }
  if (body.action === 'settlePairRemainder') {
    if (!Number.isFinite(payload.limit) || payload.limit <= 0 || payload.limit > 10000000) throw new Error('Invalid remainder limit.');
    if (id(payload.fromMemberId) === id(payload.toMemberId)) throw new Error('Choose different members.');
    return settlePairRemainder(secured, roomRef, actor, payload.fromMemberId, payload.toMemberId, payload.limit);
  }
  return secured.runTransaction(async (tx: any, room: Room, member: Member) => {
    if(body.action==='createLoan') {
      const borrowerId=id(payload.toMemberId),receiptRef=roomRef.collection('expenseRequests').doc(id(payload.requestId));
      const fingerprint=stableSerialize({kind:'loan',toMemberId:borrowerId,amount:payload.amount,note:payload.note||''});
      const receipt=await tx.get(receiptRef);
      if(checkExpenseReceipt(receipt.data(),uid,fingerprint))return {id:receipt.data().expenseId};
      const borrower=await tx.get(roomRef.collection('members').doc(borrowerId));
      const season=await tx.get(roomRef.collection('seasons').doc(room.activeSeasonId));
      if(!season.exists)throw new Error('Admin needs to select an active session first.');
      const next=loanExpense(room,member,borrower.exists?{...borrower.data(),id:borrower.id}:undefined,payload.amount,payload.note,Date.now());
      const ref=roomRef.collection('expenses').doc();next.id=ref.id;
      tx.set(ref,next);tx.set(receiptRef,{createdBy:uid,expenseId:ref.id,fingerprint,createdAt:next.createdAt});
      const audit=roomRef.collection('auditLogs').doc();tx.set(audit,{id:audit.id,roomId:room.id,memberId:actor,action:'Lend Money',details:next.title,timestamp:next.createdAt,involvedMemberIds:next.involvedMemberIds});
      return {id:ref.id};
    }
    if (body.action === 'exportCsv') {
      const full = canViewAllHistory(room, member);
      const read = async (collection: string, financial = false) => {
        const ref = roomRef.collection(collection);
        const query = financial && !full ? ref.where('involvedMemberIds','array-contains',actor) : ref;
        const snap = await tx.get(query.limit(10001));
        if (snap.size > 10000) throw new Error('This history is too large for one export. Contact your admin.');
        return records(snap);
      };
      const expenses = await read('expenses', true); const payments = await read('payments', true);
      const members = await read('members'); const seasons = await read('seasons'); const audit = await read('auditLogs', true);
      return { csv: buildHistoryCsv({ expenses, payments, members, seasons, audit, currency: room.currency, scope: full ? 'Room history' : 'Your authorized history', exportedAt: Date.now() }) };
    }
    if (body.action === 'deleteSeason') {
      if (!isRoomAdmin(room,member) || !canViewAllHistory(room, member)) deny();
      const seasonId = id(payload.id);
      const seasons = records(await tx.get(roomRef.collection('seasons'))).sort((a: any, b: any) => b.startDate - a.startDate);
      const expenses = await tx.get(roomRef.collection('expenses').where('seasonId', '==', seasonId).limit(1));
      const payments = await tx.get(roomRef.collection('payments').where('seasonId', '==', seasonId).limit(1));
      if (!expenses.empty || !payments.empty) throw new Error('This session contains financial source records.');
      if (!seasons.some((s: any) => s.id === seasonId) || seasons.length <= 1) throw new Error('At least one existing session must remain.');
      const replacement = seasons.find((s: any) => s.id !== seasonId)!;
      if (room.activeSeasonId === seasonId) {
        tx.update(roomRef, { activeSeasonId: replacement.id });
        tx.update(roomRef.collection('seasons').doc(replacement.id), { isActive: true, endDate: null });
      }
      tx.delete(roomRef.collection('seasons').doc(seasonId));
      return { activeSeasonId: room.activeSeasonId === seasonId ? replacement.id : room.activeSeasonId };
    }
    if (body.action === 'advanceTask') {
      const ref = roomRef.collection('tasks').doc(id(payload.id));
      const snap = await tx.get(ref);
      if (!snap.exists || typeof payload.automatic !== 'boolean') throw new Error('Invalid task.');
      const task = snap.data();
      const anchor = task.lastUpdated ?? task.rotationStartDate;
      if (anchor !== payload.expectedUpdatedAt) return { unchanged: true };
      if (!payload.automatic && !isRoomAdmin(room,member) && task.currentTurnMemberId !== actor) deny();
      const people = records(await tx.get(roomRef.collection('members')));
      const eligible = task.rotationMemberIds.filter((id: string) => people.some((m: any) => m.id === id && m.isActive && !m.homeMode));
      if (!eligible.length) throw new Error('No active members are available for this task rotation.');
      const elapsed = payload.automatic ? Math.floor(countScheduledDays(anchor, Date.now(), task.activeDays?.length ? task.activeDays : [0,1,2,3,4,5,6], task.timezoneOffsetMinutes ?? -330) / Math.max(1, task.daysPerTurn)) : 1;
      if (elapsed <= 0) return { unchanged: true };
      let index = eligible.indexOf(task.currentTurnMemberId);
      if (index < 0 && !payload.automatic) {
        const position = task.rotationMemberIds.indexOf(task.currentTurnMemberId);
        for (let n = 1; n <= task.rotationMemberIds.length; n++) {
          const candidate = task.rotationMemberIds[(position - n + task.rotationMemberIds.length) % task.rotationMemberIds.length];
          if (eligible.includes(candidate)) { index = eligible.indexOf(candidate); break; }
        }
      } else if (index < 0) index = 0;
      const next = eligible[(index + elapsed) % eligible.length];
      tx.update(ref, { currentTurnMemberId: next, lastUpdated: Date.now() });
      return { currentTurnMemberId: next };
    }
    if (body.action === 'setHomeMode') {
      const targetRef = roomRef.collection('members').doc(id(payload.memberId));
      const target = await tx.get(targetRef);
      if (typeof payload.homeMode !== 'boolean' || !target.exists) throw new Error('Invalid Home mode.');
      if (!isRoomOwner(room, member) && (actor !== target.id || (member as any).canManageHomeMode === false)) deny();
      const tasks = await tx.get(roomRef.collection('tasks').where('currentTurnMemberId', '==', target.id));
      if (payload.homeMode && !tasks.empty && !isRoomOwner(room,member)) throw new Error('Home mode cannot be enabled during a current task turn.');
      tx.update(targetRef, { homeMode: payload.homeMode });
      return { homeMode: payload.homeMode };
    }
    if (body.action === 'anonymizeGuests') {
      if (!isRoomAdmin(room,member)) deny();
      if (typeof payload.name !== 'string' || !payload.name.trim() || payload.name.length > 80) throw new Error('Invalid guest name.');
      const name = payload.name.trim().replace(/\s+/g, ' ').toLowerCase();
      const query = canViewAllHistory(room, member) ? roomRef.collection('expenses') : roomRef.collection('expenses').where('involvedMemberIds', 'array-contains', actor);
      const sources = await tx.get(query);
      const targets = sources.docs.filter((d: any) => d.data().seasonId === room.activeSeasonId && d.data().guests?.some((g: any) => g.name.trim().replace(/\s+/g, ' ').toLowerCase() === name));
      if (targets.length > 450) throw new Error('Too many guest records for one update.');
      targets.forEach((d: any) => tx.update(d.ref, { guests: d.data().guests.map((g: any) => g.name.trim().replace(/\s+/g, ' ').toLowerCase() === name ? { ...g, name: 'Deleted guest', historyDeleted: true } : g) }));
      return { count: targets.length };
    }
    const creating = body.action === 'createExpense';
    const deleting = body.action === 'deleteExpense';
    const receiptRef = creating ? roomRef.collection('expenseRequests').doc(id(payload.requestId)) : null;
    const fingerprint = creating ? stableSerialize(payload.expense) : '';
    if (receiptRef) {
      const receipt = await tx.get(receiptRef);
      if (checkExpenseReceipt(receipt.data(), uid, fingerprint)) return { id: receipt.data().expenseId };
    }
    const ref = creating ? roomRef.collection('expenses').doc() : roomRef.collection('expenses').doc(id(payload.id));
    const old = creating ? null : await tx.get(ref);
    if (old && !old.exists) throw new ApiError('not-found','Expense no longer exists.',404);
    const previous = old ? { ...old.data(), id: ref.id } as Expense : undefined;
    if (previous) {
      if(previous.kind==='loan'&&!deleting)throw new Error('Loan records cannot be edited as expenses. Record a repayment in Payments.');
      if (!canViewAllHistory(room, member) && !previous.involvedMemberIds?.includes(actor)) deny();
      if (deleting ? !isRoomAdmin(room,member) : !isRoomAdmin(room,member) && previous.createdBy !== uid) deny();
      assertExpenseWindow(previous, room.roomRules);
      if (!deleting && previous.seasonId !== room.activeSeasonId) throw new Error('Closed sessions are read-only.');
      if (!deleting && payload.expectedRevision !== stableSerialize(previous)) throw new Error('Expense changed. Reopen it before editing.');
    }
    const members = records(await tx.get(roomRef.collection('members'))) as Member[];
    const next = deleting ? null : validateExpense(payload.expense, room, members, uid, previous);
    if (next) next.id = ref.id;
    const changed = deleting || !previous || financial(previous) !== financial(next);
    if (changed && previous) {
      const payments = records(await tx.get(roomRef.collection('payments')));
      if (previous.settledByPaymentId || payments.some((p: any) => ['pending', 'approved'].includes(p.status) && [...(p.allocations || []), ...(p.offsetAllocations || [])].some((a: any) => a.expenseId === ref.id))) throw new Error('Payment-linked financial splits cannot be changed or deleted.');
    }
    if (next && changed) {
      const catalog = records(await tx.get(roomRef.collection('foodCatalog')));
      const locked = room.roomRules?.lockedCategories || [];
      const foodIds = next.items.flatMap(i => [i.foodId, ...i.consumers.flatMap(c => [c.overrideFood?.foodId, ...(c.additionalFoods || []).map(f => f.foodId)])]).filter(Boolean);
      if ((next.isUtility && locked.includes('Electricity')) || foodIds.some(fid => !catalog.some((f: any) => f.id === fid && f.isActive && !locked.includes(f.category)))) throw new Error('An item is unavailable or its category is locked.');
      const season = await tx.get(roomRef.collection('seasons').doc(room.activeSeasonId));
      if (!season.exists || next.date < season.data().startDate) throw new Error('Choose a date within the active session.');
    }
    if (next && previous && !changed) next.involvedMemberIds = [...new Set([...(previous.involvedMemberIds || []), ...next.involvedMemberIds!])];
    if (creating && next?.isUtility) {
      if ((!room.lastElectricitySeasonId || room.lastElectricitySeasonId===room.activeSeasonId) && (room.lastElectricityEndDate || 0) >= Date.now() - 48 * 3600000) throw new Error('An electricity bill was already recorded in this session in the last 48 hours.');
      tx.update(roomRef, { lastElectricityEndDate: Date.now(), lastElectricitySeasonId:room.activeSeasonId });
    }
    if (next) tx.set(ref, next); else tx.delete(ref);
    if (receiptRef) tx.set(receiptRef, { createdBy: uid, expenseId: ref.id, fingerprint, createdAt: Date.now() });
    const audit = roomRef.collection('auditLogs').doc();
    tx.set(audit, { id: audit.id, roomId: room.id, memberId: actor, action: creating ? 'Add Expense' : deleting ? 'Delete Expense' : 'Update Expense', details: (next || previous)!.title, timestamp: Date.now(), involvedMemberIds: [...new Set([actor, ...((next || previous)!.involvedMemberIds || [])])] });
    return { id: ref.id };
  });
}
