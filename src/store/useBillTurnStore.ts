import { persistPushToken } from '../services/pushRegistration';
import {setCreatorHomeMode} from '../services/creatorControls';
import { formatError } from '../utils/errorHelpers';
import { readFinancialSnapshot } from '../services/financialSnapshot';
import { financialApi, expenseInput } from '../services/financialApi';
import { withDeadline, invalidSession } from '../services/sessionPolicy';
import { canViewAllHistory, expenseAudience, isRoomOwner, isRoomAdmin, paymentAudience } from '../services/expensePrivacy';
import { parseCatalogueJson } from '../services/catalogueJson';
import { privacyMigration } from '../services/privacyMigration';
import { combinedSyncHealth, ListenerHealth, revokedAccessScope } from '../services/syncHealth';
import { expenseItemIssues } from '../services/expenseValidation';
import { assertExpenseAmounts, assertExpenseOptions, assertExpenseWindow, expenseTitleIssue, stableSerialize } from '../services/expensePolicy';
import { settlementExpenses, validateOverdueSettings } from '../services/settlementPolicy';
import { create } from 'zustand';
import {
  UserProfile,
  Room,
  Member,
  FoodCatalogItem,
  Expense,
  Payment,
  Task,
  Season,
  AuditLog,
  RoomRules,
  SplitMethod,
  ExpenseItem,
  ExpenseGuest,
  PayerAllocation,
} from '../types';
import { allocateWaterfallPayment, calculatePairPaymentAmounts, calculatePendingDebtsBetweenMembers, planSmallBalanceSettlements } from '../services/waterfallService';
import { calculateExpenseTotal, calculatePayerAllocations, normalizeExpenseItems, roundMoney } from '../services/expenseService';
import { compareExpensesByHistoryOrder } from '../services/expensePresentation';
import { firestoreModule, signOutFirebase } from '../services/firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useToastStore } from '../components/Toast';
import { clearRoomPushToken, notifyTaskDue, syncRoomPushToken, resetPushRegistration } from '../services/notifications';
import { countScheduledDays } from '../services/taskRotation';

import { activeRoomIds, defaultRoomKey, roomCode } from '../services/roomPolicy';

async function forgetRoom(uid:string, roomId:string) {
  for (const key of [defaultRoomKey(uid), lastRoomKey(uid)]) {
    if (await AsyncStorage.getItem(key) === roomId) await AsyncStorage.removeItem(key);
  }
}
const lastRoomKey = (uid: string) => `billturn:last-room:${uid}`;
let subscriptionEpoch = 0;
let identityEpoch = 0;
let roomLookupEpoch = 0;
let refreshInFlight: Promise<void> | null = null;
let financialFlight: { epoch: number; access: boolean; promise: Promise<void> } | null = null;
let financialDirty = false;

interface BillTurnState {
  user: UserProfile | null;
  currentRoom: Room | null;
  currentMember: Member | null;
  members: Member[];
  foodCatalog: FoodCatalogItem[];
  expenses: Expense[];
  payments: Payment[];
  tasks: Task[];
  seasons: Season[];
  viewingSeasonId: string | null;
  auditLogs: AuditLog[];
  roomRules: RoomRules;
  isLoading: boolean;
  financialReady: boolean;
  financialRefreshing: boolean;
  financialError: string | null;
  refreshFinancialData: () => Promise<void>;
  authResolved: boolean;
  syncStatus: 'connecting' | 'live' | 'offline' | 'error';
  lastSyncedAt: number | null;
  syncError: string | null;

  // Subscriptions
  unsubscribes: (() => void)[];

  // Actions
  setUser: (user: UserProfile | null) => void;
  signOut: () => Promise<void>;
  clearRoom: () => void;

  createRoom: (name: string, currency?: string) => Promise<string>;
  joinRoom: (roomId: string) => Promise<boolean>;
  leaveRoom: () => Promise<void>;
  getOwnedRooms: () => Promise<Room[]>;
  listMyRooms: () => Promise<Room[]>;
  switchRoom: (roomId: string) => Promise<void>;
  deleteRoom: (roomId: string) => Promise<void>;
  loadRoomData: (roomId: string, reconnect?: boolean) => void;
  refreshRoomData: () => Promise<void>;
  findAndLoadUserRoom: (uid: string) => Promise<void>;
  updateRoomMeta: (updates: { name?: string; currency?: string }) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  refreshPushToken: () => Promise<void>;

  // Food Catalog
  addFoodItem: (name: string, category: string, defaultPrice: number | null) => Promise<FoodCatalogItem>;
  updateFoodItem: (id: string, updates: Partial<FoodCatalogItem>) => Promise<void>;
  deleteFoodItem: (id: string) => Promise<void>;

  importCatalogue: (text: string) => Promise<number>;
  upgradeHistoryPrivacy: () => Promise<void>;
  setMemberPrivacyAccess: (memberId: string, allowed: boolean) => Promise<void>;
  anonymizeGuestHistory: (name: string) => Promise<void>;

  // Members
  updateMemberRole: (memberId: string, role: 'admin' | 'member') => Promise<void>;
  deactivateMember: (memberId: string, isActive: boolean) => Promise<void>;
  setMemberHomePermission: (memberId: string, allowed: boolean) => Promise<void>;
  updateMemberHomeMode: (memberId: string, homeMode: boolean) => Promise<void>;
  updateMemberDisplayName: (memberId: string, displayName: string) => Promise<void>;

  // Expenses
  addExpense: (
    title: string,
    items: ExpenseItem[],
    payerIds: string[],
    splitMethod: SplitMethod,
    customTotal?: number,
    payerAllocations?: PayerAllocation[],
    options?: {
      requestId?: string;
      expenseDate?: number;
      guests?: ExpenseGuest[];
      note?: string;
      utilityDetails?: { periodStart: string; periodEnd: string };
    }
  ) => Promise<void>;
  updateExpense: (
    id: string,
    title: string,
    items: ExpenseItem[],
    payerIds: string[],
    splitMethod: SplitMethod,
    customTotal: number,
    payerAllocations: PayerAllocation[],
    options: {
      expectedRevision?: string;
      expenseDate: number;
      guests?: ExpenseGuest[];
      note?: string;
      utilityDetails?: { periodStart: string; periodEnd: string };
    }
  ) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  // Payments
  createPayment: (toMemberId: string, amount: number, method: string, note?: string, requestId?: string) => Promise<void>;
  approvePayment: (paymentId: string) => Promise<void>;
  rejectPayment: (paymentId: string) => Promise<void>;
  cancelPayment: (paymentId: string) => Promise<void>;
  settleSmallRemainders: (maximumRemainder: number) => Promise<{ count: number; total: number }>;

  // Tasks
  addTask: (title: string, rotationMemberIds: string[], daysPerTurn: number, activeDays?: number[]) => Promise<void>;
  completeTaskTurn: (taskId: string) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;

  // Seasons
  startNewSeason: (seasonName: string) => Promise<void>;
  setViewingSeason: (seasonId: string) => void;
  setDefaultSeason: (seasonId: string) => Promise<void>;
  deleteSeason: (seasonId: string) => Promise<void>;

  // Rules & Audit
  updateRoomRules: (rules: Partial<RoomRules>) => Promise<void>;
  addAuditLog: (action: string, details?: string, involvedMemberIds?: string[]) => Promise<void>;
  deleteAuditLog: (id: string) => Promise<void>;
  clearAuditLogs: () => Promise<void>;
}

export const useBillTurnStore = create<BillTurnState>((set, get) => ({
  user: null,
  currentRoom: null,
  currentMember: null,
  members: [],
  foodCatalog: [],
  expenses: [],
  payments: [],
  tasks: [],
  seasons: [],
  viewingSeasonId: null,
  auditLogs: [],
  roomRules: {
    spendingLimit: 5000,
    approvalThreshold: 1000,
    lockedCategories: [],
  },
  isLoading: false,
  financialReady: false,
  financialRefreshing: false,
  financialError: null,
  authResolved: false,
  syncStatus: 'connecting',
  lastSyncedAt: null,
  syncError: null,
  unsubscribes: [],

  // Keep the launch screen up until Firebase has reported the first auth state.
  // This prevents the onboarding navigator from mounting before a saved sign-in.
  setUser: (user) => {
    if (get().user?.uid === user?.uid && get().authResolved) { set({ user }); return; }
    identityEpoch++;
    get().clearRoom();
    set({ user, isLoading: !!user, authResolved: true });
  },

  clearRoom: () => {
    resetPushRegistration();
    identityEpoch++;
    subscriptionEpoch++;
    get().unsubscribes.forEach(unsub => unsub());
    set({ isLoading: false, financialReady: false, financialRefreshing:false, financialError: null, currentRoom: null, currentMember: null,
      members: [], foodCatalog: [], expenses: [], payments: [], tasks: [], seasons: [], auditLogs: [],
      viewingSeasonId: null, unsubscribes: [], syncStatus: 'connecting', lastSyncedAt: null, syncError: null,
      roomRules: { spendingLimit: 5000, approvalThreshold: 1000, lockedCategories: [] } });
  },

  refreshPushToken: async () => {
    const room = get().currentRoom;
    const member = get().currentMember;
    if (!room || !member?.isActive || !firestoreModule) return;
    await syncRoomPushToken(member, async (pushToken) => {
      if (get().currentRoom?.id !== room.id || get().currentMember?.id !== member.id) return;
      await persistPushToken(room.id,member.id,pushToken);
    });
  },

  signOut: async () => {
    const { currentMember: member, currentRoom: room } = get();
    get().setUser(null);
    // Reserve the auth queue immediately so a new login cannot overtake logout.
    const nativeSignOut = signOutFirebase();
    void nativeSignOut.catch(() => undefined);
    // UI is clear immediately; give push cleanup a bounded chance before revoking auth.
    if (member && room && firestoreModule) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          clearRoomPushToken(member, async pushToken => {
            await persistPushToken(room.id,member.id,pushToken);
          }),
          new Promise(resolve => { timer = setTimeout(resolve, 1500); }),
        ]);
      } catch { /* Firebase logout must still run. */ }
      finally { if (timer) clearTimeout(timer); }
    }
    await nativeSignOut;
  },

  refreshRoomData: async () => {
    if (refreshInFlight) return refreshInFlight;
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    get().loadRoomData(room.id, true);
    refreshInFlight = (async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          get().refreshFinancialData(),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Refresh timed out. Check your connection.')), 15000); }),
        ]);
      } finally { if (timer) clearTimeout(timer); refreshInFlight = null; }
    })();
    return refreshInFlight;
  },

  refreshFinancialData: async () => {
    const { currentRoom: room, currentMember: member } = get();
    if (!room || !member || !firestoreModule) return;
    const epoch = subscriptionEpoch;
    const access = canViewAllHistory(room, member);
    const current = () => epoch === subscriptionEpoch && get().currentMember?.id === member.id && canViewAllHistory(get().currentRoom, get().currentMember) === access;
    set({ financialRefreshing: true, financialError: null });
    if (financialFlight?.epoch === epoch && financialFlight.access === access) { financialDirty = true; return financialFlight.promise; }
    let promise!: Promise<void>;
    promise = (async () => {
      try {
        for (let attempt = 0; attempt < 4; attempt++) {
          financialDirty = false;
          const data = await withDeadline(readFinancialSnapshot(firestoreModule!().collection('rooms').doc(room.id), member.id, access), 15000);
          if (!current()) return;
          if (financialDirty) continue;
          set(state => ({ expenses: data.expenses.sort(compareExpensesByHistoryOrder), payments: data.payments.sort((a,b)=>b.createdAt-a.createdAt), seasons: data.seasons,
            currentRoom: state.currentRoom ? {...state.currentRoom,activeSeasonId:data.activeSeasonId} : null,
            viewingSeasonId: !state.viewingSeasonId || state.viewingSeasonId===state.currentRoom?.activeSeasonId || !data.seasons.some(s=>s.id===state.viewingSeasonId) ? data.activeSeasonId : state.viewingSeasonId,
            financialReady: true, financialRefreshing:false, financialError: null }));
          return;
        }
        throw new Error('Your room is updating. Please retry in a moment.');
      } catch (error) {
        if (current()) {
          const accessLost=revokedAccessScope('expenses',error as any)==='financial'||invalidSession(error)||String((error as any)?.code).includes('unauthenticated');
          set({financialRefreshing:false,financialError:formatError(error),...(accessLost?{financialReady:false,expenses:[],payments:[],auditLogs:[]}:{})});
        }
        throw error;
      } finally { if (financialFlight?.promise === promise) financialFlight = null; }
    })();
    financialFlight = { epoch, access, promise };
    return promise;
  },

  loadRoomData: (roomId, reconnect = false) => {
    const retained=get();
    if (retained.currentRoom && retained.currentRoom.id !== roomId) {
      resetPushRegistration();
      if (retained.currentMember?.pushToken) {
        void persistPushToken(retained.currentRoom.id, retained.currentMember.id, null).catch(()=>undefined);
      }
    }
    const keepVerified=reconnect&&retained.currentRoom?.id===roomId&&retained.financialReady&&!!retained.currentMember?.isActive;
    const retainedAccessKey=keepVerified?`${retained.currentMember!.id}:${canViewAllHistory(retained.currentRoom,retained.currentMember)}`:'';
    roomLookupEpoch++;
    const epoch = ++subscriptionEpoch;
    set({ financialReady:keepVerified, financialRefreshing:true, financialError:null });
    // Clear previous unsubscribes
    get().unsubscribes.forEach((unsub) => unsub());

    if (!firestoreModule) {
      set({ isLoading: false, financialRefreshing:false, financialError:'Sync is unavailable on this device.', syncStatus: 'error', syncError: 'Sync is unavailable on this device.' });
      return;
    }

    if (reconnect && get().currentRoom?.id === roomId) set({ syncStatus: 'connecting', syncError: null });
    else set({ isLoading: true, currentRoom: null, currentMember: null, members: [], tasks: [], foodCatalog: [], seasons: [], roomRules: { spendingLimit: 5000, approvalThreshold: 1000, lockedCategories: [] }, expenses: [], payments: [], auditLogs: [], viewingSeasonId: null, syncStatus: 'connecting', lastSyncedAt: null, syncError: null });

    const db = firestoreModule();
    const roomRef = db.collection('rooms').doc(roomId);
    const roomUser = get().user;
    if (roomUser) AsyncStorage.setItem(lastRoomKey(roomUser.uid), roomId).catch(() => undefined);

    const unavailable = () => {
      if (epoch !== subscriptionEpoch) return;
      if (roomUser) void forgetRoom(roomUser.uid,roomId).catch(()=>undefined);
      get().clearRoom();
      useToastStore.getState().show('Room unavailable. Choose another room.', 'error');
    };
    const health: Record<string, ListenerHealth> = Object.fromEntries(['Room', 'Members', 'expenses', 'payments', 'auditLogs', 'Tasks', 'Food catalog', 'Sessions'].map(scope => [scope, 'connecting']));
    const errors: Record<string, string> = {};
    const markSnapshot = (scope: string, snapshot: any) => {
      health[scope] = snapshot?.metadata?.fromCache ? 'offline' : snapshot?.metadata?.hasPendingWrites ? 'connecting' : 'live';
      delete errors[scope];
      const syncStatus = combinedSyncHealth(Object.values(health));
      set({
        syncStatus,
        ...(syncStatus === 'live' ? { lastSyncedAt: Date.now() } : {}),
        syncError: Object.values(errors)[0] || null,
      });
    };
    const markSyncError = (scope: string, error: any) => {
      if (epoch !== subscriptionEpoch) return;
      const revoked = revokedAccessScope(scope, error);
      if(invalidSession(error)||String(error?.code).includes('unauthenticated')) { get().clearRoom(); return; }
      if (['Room', 'expenses', 'payments', 'Sessions'].includes(scope)) set({ financialRefreshing:false, financialError:formatError(error) });
      if (revoked === 'room') { unavailable(); return; }
      if (revoked === 'financial') set({ expenses: [], payments: [], auditLogs: [], financialReady:false, financialRefreshing:false, financialError:formatError(error) });
      if (String(error?.code).includes('permission-denied')) {
        if (scope === 'Tasks') set({ tasks: [] });
        if (scope === 'Food catalog') set({ foodCatalog: [] });
        if (scope === 'Sessions') set({ seasons: [] });
      }
      const message = formatError(error);
      if (!Object.values(errors).includes(message)) useToastStore.getState().show(message, 'error');
      console.warn(`[sync:${scope}]`, error);
      health[scope] = 'error';
      errors[scope] = message;
      set({ syncStatus: 'error', syncError: message, isLoading: false });
    };

    let pushUnsub: (()=>void)|undefined;let pushMemberId='';
    let financialUnsubs: Array<() => void> = [];
    let financialAccessKey = '';
    let financialGeneration = 0;
    let financialTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleFinancialRead = () => {
      if (epoch !== subscriptionEpoch || !get().currentMember || !get().currentRoom) return;
      financialDirty = true;
      set({ financialRefreshing: true });
      clearTimeout(financialTimer);
      financialTimer = setTimeout(() => { if (epoch === subscriptionEpoch) void get().refreshFinancialData().catch(() => undefined); }, 80);
    };
    const subscribeFinancial = () => {
      const { currentRoom, currentMember } = get();
      if (currentRoom?.id !== roomId || !currentMember?.isActive) return;
      const full = canViewAllHistory(currentRoom, currentMember);
      const key = `${currentMember.id}:${full}`;
      if (key === financialAccessKey) return;
      financialAccessKey = key;
      financialUnsubs.forEach(unsub => unsub());
      ['expenses', 'payments', 'auditLogs'].forEach(scope => { health[scope] = 'connecting'; delete errors[scope]; });
      const generation = ++financialGeneration;
      const sameRetainedScope=financialAccessKey===retainedAccessKey;
      set({ financialReady:sameRetainedScope&&get().financialReady, financialRefreshing:true, financialError:null,
        ...(!sameRetainedScope?{expenses:[],payments:[],auditLogs:[]}: {}) });
      scheduleFinancialRead();
      financialUnsubs = ['expenses', 'payments', 'auditLogs'].map(collection => {
        const base = roomRef.collection(collection);
        const query = full ? base : base.where('involvedMemberIds', 'array-contains', currentMember.id);
        return query.onSnapshot({ includeMetadataChanges: true }, (snap: any) => {
          if (epoch !== subscriptionEpoch || generation !== financialGeneration) return;
          markSnapshot(collection, snap);
          const records = snap.docs.map((doc: any) => ({ ...doc.data(), id: doc.id }));
          if (collection !== 'auditLogs' && !snap.metadata?.fromCache && !snap.metadata?.hasPendingWrites) scheduleFinancialRead();
          if (collection === 'auditLogs') set({ auditLogs: records.sort((a: AuditLog, b: AuditLog) => b.timestamp - a.timestamp).slice(0, 50) });
        }, (error: any) => { if (generation === financialGeneration) markSyncError(collection, error); });
      });
    };

    const unsubRoom = roomRef.onSnapshot({ includeMetadataChanges: true }, (doc: any) => {
      if (epoch !== subscriptionEpoch) return;
      markSnapshot('Room', doc);
      if (doc.exists) {
        const data = doc.data();
        const revisionChanged = (get().currentRoom as any)?.financialRevision !== data.financialRevision;
        const defaultChanged=get().currentRoom?.activeSeasonId!==data.activeSeasonId;
        if (data.isDeleted) {
          unavailable();
          return;
        }
        set((state) => {
          const priorDefault = state.currentRoom?.activeSeasonId;
          const defaultChanged = !!priorDefault && priorDefault !== data.activeSeasonId;
          return {
            currentRoom: { ...data, id: doc.id, ...(state.financialReady&&priorDefault?{activeSeasonId:priorDefault}:{}) } as Room,
            // A room-wide admin switch deliberately brings every live client to
            // the new default. Otherwise preserve an explicit local view mode.
            viewingSeasonId: state.financialReady ? state.viewingSeasonId : defaultChanged || !state.viewingSeasonId ? data.activeSeasonId : state.viewingSeasonId,
            roomRules: { spendingLimit: 5000, approvalThreshold: 1000, lockedCategories: [], ...(data.roomRules || {}) },
          };
        });
        subscribeFinancial();
        if ((revisionChanged||defaultChanged) && !doc.metadata?.fromCache) scheduleFinancialRead();
        if (get().currentMember) set({ isLoading: false });
      } else if (!doc.metadata?.fromCache) {
        // Room doc is gone (hard-deleted) — sign out instead of lingering in a
        // half-loaded state while the subcollection listeners drain to empty.
        unavailable();
      }
    }, (error: any) => markSyncError('Room', error));

    const unsubMembers = roomRef.collection('members').onSnapshot({ includeMetadataChanges: true }, (snap: any) => {
      if (epoch !== subscriptionEpoch) return;
      markSnapshot('Members', snap);
      const members = snap.docs.map((d: any) => ({
        ...d.data(),
        id: d.id,
        homeMode: d.data().homeMode === true, // normalize legacy string values to boolean
      }));
      set({ members });

      const user = get().user;
      if (user) {
        const myMember = members.find((m: any) => m.userId === user.uid);
        if (myMember?.isActive) {
          set({ currentMember: {...myMember,pushToken:get().currentMember?.id===myMember.id?get().currentMember?.pushToken:undefined} });
          subscribeFinancial();
          if(pushMemberId!==myMember.id){
            pushUnsub?.();pushMemberId=myMember.id;
            pushUnsub=roomRef.collection('pushTokens').doc(myMember.id).onSnapshot((snapshot:any)=>{
              if(epoch!==subscriptionEpoch||get().currentMember?.id!==myMember.id)return;
              const pushToken=snapshot.data()?.token??null;
              const latest={...get().currentMember!,pushToken};set({currentMember:latest});
              void syncRoomPushToken(latest,async token=>{if(epoch===subscriptionEpoch&&get().currentMember?.id===myMember.id)await persistPushToken(roomId,myMember.id,token);});
            },(error:any)=>{if(epoch===subscriptionEpoch)console.warn('[push-registration]',error?.code||'unavailable');});
          }
        } else {
          // An empty local cache is not proof that membership was revoked.
          if (!snap.metadata?.fromCache) unavailable();
          return;
        }
      }
      // Members may load after tasks; re-check for overdue rotations so the
      // catch-up isn't skipped on first load.
      void autoAdvanceOverdueTasks().catch(() => undefined);
      const currentMember = get().currentMember;
      if (currentMember && !currentMember.homeMode) {
        get().tasks.forEach((task) => void notifyTaskDue(task, false, task.currentTurnMemberId === currentMember.id));
      }
      // Room + members have both landed — lift the loading gate.
      set({ isLoading: !(get().currentRoom && get().currentMember) });
    }, (error: any) => markSyncError('Members', error));

    const unsubTasks = roomRef.collection('tasks').onSnapshot({ includeMetadataChanges: true }, (snap: any) => {
      if (epoch !== subscriptionEpoch) return;
      markSnapshot('Tasks', snap);
      set({ tasks: snap.docs.map((d: any) => ({ ...d.data(), id: d.id } as Task)) });
      void autoAdvanceOverdueTasks().catch(() => undefined);
      const currentMember = get().currentMember;
      if (currentMember && !currentMember.homeMode) {
        get().tasks.forEach((task) => void notifyTaskDue(task, false, task.currentTurnMemberId === currentMember.id));
      }
    }, (error: any) => markSyncError('Tasks', error));

    const unsubFood = roomRef.collection('foodCatalog').onSnapshot({ includeMetadataChanges: true }, (snap: any) => {
      if (epoch !== subscriptionEpoch) return;
      markSnapshot('Food catalog', snap);
      set({ foodCatalog: snap.docs.map((d: any) => ({ ...d.data(), id: d.id })) });
    }, (error: any) => markSyncError('Food catalog', error));

    const unsubSeasons = roomRef.collection('seasons').orderBy('startDate', 'desc').onSnapshot({ includeMetadataChanges: true }, (snap: any) => {
      if (epoch !== subscriptionEpoch) return;
      markSnapshot('Sessions', snap);
      if (!snap.metadata?.fromCache && !snap.metadata?.hasPendingWrites) scheduleFinancialRead();
    }, (error: any) => markSyncError('Sessions', error));


    set({ unsubscribes: [() => { clearTimeout(financialTimer); pushUnsub?.(); if (epoch === subscriptionEpoch) subscriptionEpoch++; }, unsubRoom, unsubMembers, () => { financialUnsubs.forEach(unsub => unsub()); financialGeneration++; }, unsubTasks, unsubFood, unsubSeasons] });
  },

  findAndLoadUserRoom: async (uid) => {
    const epoch = identityEpoch;
    const lookup = ++roomLookupEpoch;
    const current = () => epoch === identityEpoch && lookup === roomLookupEpoch && get().user?.uid === uid;
    if (!current()) return;
    if (!firestoreModule) {
      set({ isLoading: false, syncStatus: 'error', syncError: 'Firebase sync is unavailable on this device.' });
      return;
    }
    try {
      const savedRoomId = await AsyncStorage.getItem(defaultRoomKey(uid)) || await AsyncStorage.getItem(lastRoomKey(uid));
      if (!current()) return;
      if (savedRoomId) {
        // Room/member listeners already receive native cached metadata and then
        // authoritative updates. Avoid an extra blocking membership read first.
        get().loadRoomData(savedRoomId);
        return;
      }
      // Search across all 'members' subcollections for this userId
      const querySnap = await withDeadline<any>(firestoreModule()
        .collectionGroup('members')
        .where('userId', '==', uid)
        .where('isActive', '==', true)
        .get());

      if (!current()) return;
      const ids=activeRoomIds(querySnap.docs.map((doc:any)=>doc.data()),uid);
      if (ids.length===1) {
        get().loadRoomData(ids[0]);
        return;
      }
      set({ isLoading: false });
    } catch (error) {
      if (!current()) return;
      if (invalidSession(error)) { await get().signOut(); return; }
      console.error('Error finding user room:', error);
      set({ isLoading: false, syncStatus: 'error', syncError: String((error as any)?.message || 'Could not find your room.').slice(0, 180) });
    }
  },

  listMyRooms: async () => {
    const uid = get().user?.uid;
    if (!uid || !firestoreModule) throw new Error('Sign in to view your rooms.');
    const db = firestoreModule();
    const result = await withDeadline<any>(db.collectionGroup('members')
      .where('userId','==',uid).where('isActive','==',true).get());
    const ids = activeRoomIds(result.docs.map((doc:any)=>doc.data()),uid);
    const rooms = await withDeadline(Promise.all(ids.map(async id=>{
      const doc = await db.collection('rooms').doc(id).get();
      return doc.exists && !doc.data()?.isDeleted ? {...doc.data(),id} as Room : null;
    })));
    return get().user?.uid===uid ? rooms.filter((r): r is Room=>!!r) : [];
  },

  switchRoom: async (roomId) => {
    const uid=get().user?.uid;
    if (!uid || !firestoreModule || roomCode(roomId)!==roomId) throw new Error('Invalid room.');
    const lookup=++roomLookupEpoch;
    const room=firestoreModule().collection('rooms').doc(roomId);
    const [doc,member]=await withDeadline<any[]>(Promise.all([
      room.get({source:'server'}),
      room.collection('members').doc(roomId+'_'+uid).get({source:'server'}),
    ]));
    if (get().user?.uid!==uid || lookup!==roomLookupEpoch) return;
    if (!doc.exists || doc.data()?.isDeleted || !member.exists || !member.data()?.isActive || member.data()?.userId!==uid) {
      await forgetRoom(uid,roomId);
      throw new Error('This room is no longer available to you.');
    }
    get().loadRoomData(roomId);
  },

  createRoom: async (name, currency = '₹') => {
    const user = get().user;
    if (!user || !firestoreModule) throw new Error('Not authenticated');

    if (!name.trim() || name.length>64 || /[\r\n]/.test(name)) throw new Error('Enter a room name up to 64 characters.');
    const db = firestoreModule();
    // Firestore auto-IDs are unguessable (the old `room_${Date.now()}` scheme
    // was predictable → room enumeration + invite-code forgery). The room ID is
    // the invite code shown to members, so it must not be guessable.
    const roomRef = db.collection('rooms').doc();
    const roomId = roomRef.id;
    const seasonRef = db.collection('rooms').doc(roomId).collection('seasons').doc();
    const seasonId = seasonRef.id;

    const newRoom: Room = {
      id: roomId,
      name,
      currency,
      activeSeasonId: seasonId,
      createdAt: Date.now(),
      ownerIds: [user.uid],
      privacySchemaVersion: 1,
    };

    await roomRef.set(newRoom);

    const newMember: Member = {
      id: `${roomId}_${user.uid}`,
      roomId,
      userId: user.uid,
      displayName: user.displayName || 'Admin',
      role: 'admin',
      gmail: user.email || '',
      homeMode: false,
      avatarUrl: user.photoURL || null,
      isActive: true,
      joinedAt: Date.now(),
    };

    await db.collection('rooms').doc(roomId).collection('members').doc(newMember.id).set(newMember);

    const newSeason: Season = {
      id: seasonId,
      roomId,
      name: `${new Date().toLocaleString('default', { month: 'long' })} ${new Date().getFullYear()} Season`,
      startDate: Date.now(),
      endDate: null,
      isActive: true,
    };

    await seasonRef.set(newSeason);

    if (get().user?.uid === user.uid) get().loadRoomData(roomId);
    return roomId;
  },

  joinRoom: async (roomId) => {
    const user = get().user;
    if (!user || !firestoreModule) return false;

    const db = firestoreModule();

    if (roomCode(roomId)!==roomId) return false;

    const memberId = `${roomId}_${user.uid}`;

    // Check if member already exists
    const memberRef = db.collection('rooms').doc(roomId).collection('members').doc(memberId);
    const newMember: Member = {
        id: memberId,
        roomId,
        userId: user.uid,
        displayName: user.displayName || 'New Member',
        role: 'member',
        gmail: user.email || '',
        homeMode: false,
        avatarUrl: user.photoURL || null,
        isActive: true,
        joinedAt: Date.now(),
      };

    try {
      await db.runTransaction(async (transaction: any) => {
        const freshRoom = await transaction.get(db.collection('rooms').doc(roomId));
        if (!freshRoom.exists || freshRoom.data()?.isDeleted) throw new Error('Room is unavailable');
        const existing = await transaction.get(memberRef);
        if (!existing.exists) transaction.set(memberRef, newMember);
        else if (existing.data().removedAt) throw new Error('This membership was permanently removed.');
        else if (!existing.data().isActive) transaction.update(memberRef, { isActive: true, displayName: newMember.displayName, avatarUrl: newMember.avatarUrl, gmail: newMember.gmail });
      });
    } catch (writeError) {
      console.error('Failed to join room:', writeError);
      return false;
    }

    if (get().user?.uid !== user.uid) return false;
    get().loadRoomData(roomId);
    return true;
  },

  getOwnedRooms: async () => {
    const user = get().user;
    if (!user || !firestoreModule) return [];
    const snapshot = await firestoreModule().collection('rooms')
      .where('ownerIds', 'array-contains', user.uid)
      .get();
    return snapshot.docs.map((doc: any) => ({ ...doc.data(), id: doc.id } as Room)).filter((room: Room) => !room.isDeleted);
  },

  leaveRoom: async () => {
    const room = get().currentRoom;
    const member = get().currentMember;
    if (!room || !member || !firestoreModule) return;

    if (room.ownerIds.includes(member.userId)) {
      throw new Error('The server creator cannot leave and orphan owner-only controls. You can sign out without leaving the room.');
    }

    await firestoreModule().collection('rooms').doc(room.id).collection('members').doc(member.id).update({ isActive: false });
    await get().addAuditLog('Leave Room', `Member ${member.id} left the room`);
    await forgetRoom(member.userId,room.id);
    if (get().user?.uid === member.userId && get().currentRoom?.id===room.id) get().clearRoom();
  },

  deleteRoom: async (roomId) => {
    if (get().currentRoom?.id !== roomId || !isRoomOwner(get().currentRoom, get().currentMember)) throw new Error('Only the server owner can delete this room.');
    if (!firestoreModule) return;
    const activeUser = get().user;
    await financialApi(roomId, 'deleteRoom', {});
    if (activeUser) await forgetRoom(activeUser.uid,roomId);
    if (get().user?.uid === activeUser?.uid && get().currentRoom?.id===roomId) get().clearRoom();
  },

  addFoodItem: async (name, category, defaultPrice) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) throw new Error('Room is not ready yet');
    const id = firestoreModule().collection('rooms').doc(room.id).collection('foodCatalog').doc().id;
    const newItem: FoodCatalogItem = {
      id,
      roomId: room.id,
      name,
      category,
      defaultPrice,
      isActive: true,
    };
    await firestoreModule().collection('rooms').doc(room.id).collection('foodCatalog').doc(id).set(newItem);
    if (get().currentRoom?.id !== room.id) throw new Error('The room changed. Reopen the expense.');
    void get().addAuditLog('Add Food Item', `Added "${name}"`);
    return newItem;
  },

  updateFoodItem: async (id, updates) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    const target = get().foodCatalog.find((f) => f.id === id);
    await firestoreModule().collection('rooms').doc(room.id).collection('foodCatalog').doc(id).update(updates);
    await get().addAuditLog('Update Food Item', `Updated food item "${target?.name || id}"`);
  },

  deleteFoodItem: async (id) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    const target = get().foodCatalog.find((f) => f.id === id);
    await firestoreModule().collection('rooms').doc(room.id).collection('foodCatalog').doc(id).delete();
    await get().addAuditLog('Delete Food Item', `Deleted food item "${target?.name || id}"`);
  },

  upgradeHistoryPrivacy: async () => {
    const { currentRoom: room, currentMember } = get();
    if (!room || !isRoomOwner(room, currentMember) || !firestoreModule) throw new Error('Only the server owner can upgrade history.');
    const db = firestoreModule();
    const ref = db.collection('rooms').doc(room.id);
    const snaps = await Promise.all(['expenses', 'payments', 'auditLogs'].map(name => ref.collection(name).get()));
    const rows = snaps.map(snap => snap.docs.map((doc: any) => ({ ...doc.data(), id: doc.id })));
    const plan = privacyMigration(rows[0].filter((e:any)=>e.sparkVersion!==1) as Expense[], rows[1].filter((p:any)=>p.sparkCashVersion!==1) as Payment[], rows[2] as AuditLog[]);
    for (let start = 0; start < plan.length; start += 400) {
      const batch = db.batch();
      plan.slice(start, start + 400).forEach(row => batch.update(ref.collection(row.collection).doc(row.id), { involvedMemberIds: row.involvedMemberIds }));
      await batch.commit();
    }
    await ref.update({ privacySchemaVersion: 1 });
  },

  importCatalogue: async (text) => {
    const { currentRoom: room, currentMember: member, foodCatalog } = get();
    if (!room || !isRoomAdmin(room,member) || !firestoreModule) throw new Error('Admin access required.');
    const rows = parseCatalogueJson(text);
    const db = firestoreModule();
    const ref = db.collection('rooms').doc(room.id).collection('foodCatalog');
    const batch = db.batch();
    const usedIds = new Set<string>();
    for (const row of rows) {
      const normalized = row.name.trim().replace(/\s+/g, ' ').toLowerCase();
      const byName = foodCatalog.find(item => item.name.trim().replace(/\s+/g, ' ').toLowerCase() === normalized);
      if (row.id && !foodCatalog.some(item => item.id === row.id)) throw new Error('Unknown item ID. Remove IDs when importing from another room.');
      if (row.id && byName && byName.id !== row.id) throw new Error('A different item already uses this name.');
      const id = row.id || byName?.id || ref.doc().id;
      if (usedIds.has(id)) throw new Error('Multiple rows refer to the same item.');
      usedIds.add(id);
      batch.set(ref.doc(id), { ...row, id, roomId: room.id });
    }
    if (rows.length) await batch.commit();
    void get().addAuditLog('Import Food Catalog', `Merged ${rows.length} catalogue entries`);
    return rows.length;
  },

  setMemberPrivacyAccess: async (memberId, allowed) => {
    const { currentRoom: room, currentMember } = get();
    if (!isRoomOwner(room, currentMember) || !room || !firestoreModule) throw new Error('Only the server owner can change privacy access.');
    const target = get().members.find(m => m.id === memberId);
    if (target?.role !== 'admin') throw new Error('Promote the member before granting private-history access.');
    await firestoreModule().collection('rooms').doc(room.id).collection('members').doc(memberId).update({ canViewAllExpenses: allowed });
    void get().addAuditLog('Update Privacy Access', `${target.displayName}: ${allowed ? 'all history' : 'involved history only'}`, [memberId]);
  },

  anonymizeGuestHistory: async (name) => {
    const { currentRoom: room, currentMember, expenses } = get();
    if (!room || !isRoomAdmin(room,currentMember) || !firestoreModule) throw new Error('Admin access required.');
    const normalized = name.trim().replace(/\s+/g, ' ').toLowerCase();
    const targets = expenses.filter(e => e.seasonId === room.activeSeasonId && e.guests?.some(g => g.name.trim().replace(/\s+/g, ' ').toLowerCase() === normalized));
    if (targets.length > 400) throw new Error('Too many entries for one safe update.');
    await financialApi(room.id, 'anonymizeGuests', { name });
    void get().addAuditLog('Delete Guest History', 'Anonymized guest identity; all sponsor shares and payments retained.');
  },

  updateMemberRole: async (memberId, role) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    if (!isRoomOwner(room, get().currentMember)) throw new Error('Only the server owner can promote or demote members.');
    const target = get().members.find((m) => m.id === memberId);
    if (target && room.ownerIds.includes(target.userId)) throw new Error('The server owner cannot be demoted.');
    const demotingLastAdmin =
      role === 'member' &&
      !!target?.isActive &&
      target.role === 'admin' &&
      !get().members.some((m) => m.id !== memberId && m.isActive && m.role === 'admin');
    if (demotingLastAdmin) {
      throw new Error('Assign another active admin before demoting the last one.');
    }
    await firestoreModule().collection('rooms').doc(room.id).collection('members').doc(memberId).update({ role, canViewAllExpenses: false });
    await get().addAuditLog('Update Role', `${target?.displayName || 'Member'} -> ${role}`);
    useToastStore.getState().show(role === 'admin' ? 'Member promoted to admin' : 'Admin role removed', 'success');
  },

  deactivateMember: async (memberId, isActive) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    if (!isRoomOwner(room, get().currentMember)) throw new Error('Only the room creator can activate or deactivate members.');
    if (!isActive && get().members.some(m => m.id === memberId && room.ownerIds.includes(m.userId))) throw new Error('The server owner cannot be deactivated.');
    if (!isActive) {
      const target = get().members.find((m) => m.id === memberId);
      const deactivatingLastAdmin =
        !!target?.isActive &&
        target.role === 'admin' &&
        !get().members.some((m) => m.id !== memberId && m.isActive && m.role === 'admin');
      if (deactivatingLastAdmin) {
        throw new Error('Assign another active admin before deactivating the last one.');
      }
    }
    await firestoreModule().collection('rooms').doc(room.id).collection('members').doc(memberId).update({ isActive });
    const target = get().members.find((m) => m.id === memberId);
    await get().addAuditLog(isActive ? 'Activate Member' : 'Deactivate Member', `${target?.displayName || 'Member'} ${isActive ? 'activated' : 'deactivated'}`);
  },

  setMemberHomePermission: async (memberId, allowed) => {
    const { currentRoom: room, currentMember } = get();
    if (!room || !firestoreModule || !isRoomOwner(room, currentMember)) throw new Error('Only the room creator can change permissions.');
    await firestoreModule().collection('rooms').doc(room.id).collection('members').doc(memberId).update({ canManageHomeMode: allowed });
  },

  updateMemberHomeMode: async (memberId, homeMode) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) throw new Error('Connect to your room before changing Home Mode.');
    const creator=isRoomOwner(room,get().currentMember);
    if (!creator&&homeMode && get().tasks.some((task) => task.currentTurnMemberId === memberId)) {
      throw new Error('Home mode cannot be enabled while this member has the current task turn.');
    }
    if(creator)await setCreatorHomeMode(firestoreModule(),firestoreModule().collection('rooms').doc(room.id),get().user!.uid,memberId,homeMode);
    else await financialApi(room.id, 'setHomeMode', { memberId, homeMode });
    const target = get().members.find((m) => m.id === memberId);
    await get().addAuditLog(homeMode ? 'Home Mode' : 'Away Mode', `${target?.displayName || 'Member'} marked ${homeMode ? 'home' : 'away'}`);
  },

  updateMemberDisplayName: async (memberId, displayName) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    await firestoreModule().collection('rooms').doc(room.id).collection('members').doc(memberId).update({ displayName });
    const target = get().members.find((m) => m.id === memberId);
    await get().addAuditLog('Update Member Name', `${target?.displayName || 'Member'} renamed to "${displayName}"`);
  },

  addExpense: async (title, items, payerIds, splitMethod, customTotal, payerAllocations, options) => {
    const room = get().currentRoom;
    const currentMember = get().currentMember;
    if (!room || !currentMember || !firestoreModule) throw new Error('Your room is unavailable. Reconnect before saving.');

    const titleIssue = expenseTitleIssue(title);
    if (titleIssue) throw new Error(titleIssue);
    const cleanTitle = title.trim();
    if (!options?.requestId || !/^[A-Za-z0-9_-]{16,100}$/.test(options.requestId)) throw new Error('Reopen this draft to prepare a safe save request.');

    const utilityDetails = options?.utilityDetails;
    const requestedDate = options?.expenseDate ?? Date.now();
    const expenseDate = Number.isFinite(requestedDate) ? Math.round(requestedDate) : NaN;
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    if (!Number.isFinite(expenseDate) || expenseDate <= 0 || expenseDate > endOfToday.getTime()) {
      throw new Error('Choose a valid expense date that is not in the future.');
    }
    const activeSeason = get().seasons.find((season) => season.id === room.activeSeasonId);
    if (activeSeason && expenseDate < activeSeason.startDate) {
      throw new Error('Choose a date within the current room session. Closed sessions cannot be changed.');
    }

    const activeMemberIds = new Set(get().members.filter((member) => member.isActive).map((member) => member.id));
    assertExpenseOptions(splitMethod, options?.guests || [], activeMemberIds, options?.note, utilityDetails);
    const uniquePayerIds = Array.from(new Set(payerIds)).filter((id) => activeMemberIds.has(id));
    if (!uniquePayerIds.length) throw new Error('Select at least one active payer.');

    const cleanGuests = Array.from(new Map((options?.guests || [])
      .filter((guest) => (
        typeof guest.id === 'string'
        && guest.id.startsWith('guest_')
        && typeof guest.name === 'string'
        && !!guest.name.trim()
        && activeMemberIds.has(guest.sponsorMemberId)
      ))
      .map((guest) => [guest.id, {
        id: guest.id,
        name: guest.name.trim().slice(0, 80),
        sponsorMemberId: guest.sponsorMemberId,
        ...(guest.historyDeleted ? { historyDeleted: true } : {}),
      }])).values());
    const allowedConsumerIds = new Set([...activeMemberIds, ...cleanGuests.map((guest) => guest.id)]);

    const itemIssues = expenseItemIssues(items, allowedConsumerIds);
    if (itemIssues.length) throw new Error(itemIssues[0]);
    const cleanItems = normalizeExpenseItems(items)
      .map((item) => ({
        ...item,
        consumers: item.consumers.filter((consumer) => allowedConsumerIds.has(consumer.memberId)),
      }))
      .filter((item) => item.consumers.length > 0);
    if (!cleanItems.length) throw new Error('Add at least one item and one consumer.');

    const computedTotal = calculateExpenseTotal(cleanItems);
    assertExpenseAmounts(customTotal ?? computedTotal, computedTotal, payerIds, activeMemberIds, payerAllocations);
    const finalTotal = roundMoney(customTotal ?? computedTotal);
    if (finalTotal <= 0) throw new Error('Expense total must be greater than zero.');
    if (Math.abs(finalTotal - computedTotal) > 0.01) {
      throw new Error('Expense total changed. Review the item prices and try again.');
    }

    const safeAllocations = payerAllocations?.length
      ? payerAllocations
          .filter((allocation) => uniquePayerIds.includes(allocation.memberId))
          .map((allocation) => ({ memberId: allocation.memberId, amount: roundMoney(Math.max(0, allocation.amount || 0)) }))
      : calculatePayerAllocations(finalTotal, uniquePayerIds, splitMethod);
    const allocatedTotal = roundMoney(safeAllocations.reduce((sum, allocation) => sum + allocation.amount, 0));
    if (Math.abs(allocatedTotal - finalTotal) > 0.01) {
      throw new Error('Payer allocations must match the expense total.');
    }

    const id = firestoreModule().collection('rooms').doc(room.id).collection('expenses').doc().id;
    const createdAt = Date.now();
    const newExpense: Expense = {
      id,
      roomId: room.id,
      seasonId: room.activeSeasonId,
      title: cleanTitle,
      note: options?.note?.trim().slice(0, 500) || '',
      date: expenseDate,
      createdAt,
      createdBy: currentMember.userId,
      splitMethod,
      total: finalTotal,
      items: cleanItems,
      payerIds: uniquePayerIds,
      payerAllocations: safeAllocations,
      ...(cleanGuests.length ? { guests: cleanGuests } : {}),
      isUtility: !!utilityDetails,
      ...(utilityDetails ? { utilitySettlementVersion: 1 as const } : {}),
      ...(utilityDetails ? {
        utilityPeriodStart: utilityDetails.periodStart,
        utilityPeriodEnd: utilityDetails.periodEnd,
      } : {}),
    };

    newExpense.involvedMemberIds = expenseAudience(newExpense);

    await financialApi(room.id, 'createExpense', { requestId: options.requestId, expense: expenseInput(newExpense) });
    useToastStore.getState().show(`"${cleanTitle}" saved`, 'success');
  },

  updateExpense: async (id, title, items, payerIds, splitMethod, customTotal, payerAllocations, options) => {
    const room = get().currentRoom;
    const currentMember = get().currentMember;
    if (!room || !currentMember || !firestoreModule) throw new Error('Your room is unavailable. Reconnect before saving.');
    const target = get().expenses.find((e) => e.id === id);
    if (!target) throw new Error('This expense no longer exists.');
    if (options.expectedRevision && options.expectedRevision !== stableSerialize(target)) throw new Error('This expense changed while the editor was open. Reopen it to review the latest version.');
    assertExpenseWindow(target, get().roomRules);
    if (target.seasonId !== room.activeSeasonId) throw new Error('Closed sessions are read-only. Only current-session expenses can be edited.');
    if (!isRoomAdmin(room,currentMember) && target.createdBy !== currentMember.userId) {
      throw new Error('Only the expense creator or a room admin can edit this entry.');
    }

    const titleIssue = expenseTitleIssue(title);
    if (titleIssue) throw new Error(titleIssue);
    const cleanTitle = title.trim();
    const expenseDate = Math.round(options.expenseDate);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const activeSeason = get().seasons.find((season) => season.id === room.activeSeasonId);
    if (!Number.isFinite(expenseDate) || expenseDate <= 0 || expenseDate > endOfToday.getTime() || (activeSeason && expenseDate < activeSeason.startDate)) {
      throw new Error('Choose a valid date inside the current session and not in the future.');
    }

    const activeMemberIds = new Set(get().members.filter((member) => member.isActive).map((member) => member.id));
    assertExpenseOptions(splitMethod, options.guests || [], activeMemberIds, options.note, options.utilityDetails);
    const uniquePayerIds = Array.from(new Set(payerIds)).filter((memberId) => activeMemberIds.has(memberId));
    if (!uniquePayerIds.length) throw new Error('Select at least one active payer.');
    const cleanGuests = Array.from(new Map((options.guests || [])
      .filter((guest) => guest.id.startsWith('guest_') && guest.name.trim() && activeMemberIds.has(guest.sponsorMemberId))
      .map((guest) => [guest.id, { id: guest.id, name: guest.name.trim().slice(0, 80), sponsorMemberId: guest.sponsorMemberId, ...(guest.historyDeleted ? { historyDeleted: true } : {}) }])).values());
    const allowedConsumerIds = new Set([...activeMemberIds, ...cleanGuests.map((guest) => guest.id)]);
    const itemIssues = expenseItemIssues(items, allowedConsumerIds);
    if (itemIssues.length) throw new Error(itemIssues[0]);
    const cleanItems = normalizeExpenseItems(items)
      .map((item) => ({ ...item, consumers: item.consumers.filter((consumer) => allowedConsumerIds.has(consumer.memberId)) }))
      .filter((item) => item.consumers.length > 0);
    if (!cleanItems.length) throw new Error('Keep at least one item and one consumer.');
    const computedTotal = calculateExpenseTotal(cleanItems);
    assertExpenseAmounts(customTotal, computedTotal, payerIds, activeMemberIds, payerAllocations);
    const finalTotal = roundMoney(customTotal);
    if (finalTotal <= 0 || Math.abs(finalTotal - computedTotal) > 0.01) {
      throw new Error('Expense total changed. Review item prices and shares.');
    }
    const safeAllocations = payerAllocations
      .filter((allocation) => uniquePayerIds.includes(allocation.memberId))
      .map((allocation) => ({ memberId: allocation.memberId, amount: roundMoney(Math.max(0, allocation.amount || 0)) }));
    if (safeAllocations.length !== uniquePayerIds.length || Math.abs(roundMoney(safeAllocations.reduce((sum, allocation) => sum + allocation.amount, 0)) - finalTotal) > 0.01) {
      throw new Error('Payer allocations must match the expense total.');
    }

    const utilityDetails = options.utilityDetails;
    const nextExpense: Expense = {
      ...target,
      title: cleanTitle,
      note: options.note?.trim().slice(0, 500) || '',
      date: expenseDate,
      splitMethod,
      total: finalTotal,
      items: cleanItems,
      payerIds: uniquePayerIds,
      payerAllocations: safeAllocations,
      ...(cleanGuests.length ? { guests: cleanGuests } : {}),
      isUtility: Boolean(utilityDetails),
      ...(utilityDetails && !target.isUtility ? { utilitySettlementVersion: 1 as const } : {}),
      ...(utilityDetails ? { utilityPeriodStart: utilityDetails.periodStart, utilityPeriodEnd: utilityDetails.periodEnd } : {}),
    };
    nextExpense.involvedMemberIds = expenseAudience(nextExpense);
    if (!cleanGuests.length) delete nextExpense.guests;
    if (!utilityDetails) {
      delete nextExpense.utilityPeriodStart;
      delete nextExpense.utilityPeriodEnd;
    }

    await financialApi(room.id, 'updateExpense', { id, expectedRevision: stableSerialize(target), expense: expenseInput(nextExpense) });
    useToastStore.getState().show(`"${cleanTitle}" updated`, 'success');
  },

  deleteExpense: async (id) => {
    const { currentRoom: room, currentMember } = get();
    if (!room || !isRoomAdmin(room,currentMember) || !firestoreModule) throw new Error('Admin access required.');
    await financialApi(room.id, 'deleteExpense', { id });
    if (get().currentRoom?.id === room.id && get().currentMember?.id === currentMember?.id) void get().refreshFinancialData().catch(() => undefined);
  },

  createPayment: async (toMemberId, amount, method, note, requestId) => {
    const { currentRoom: room, currentMember: actor } = get();
    if (!room || !actor || !firestoreModule) throw new Error('Reconnect to your room first.');
    if (!requestId) throw new Error('Reopen the payment form before saving.');
    const saved = await financialApi(room.id, 'createPayment', { requestId, toMemberId, amount, method, ...(note ? { note } : {}) });
    if (get().currentRoom?.id === room.id && get().currentMember?.id === actor.id) void get().refreshFinancialData().catch(() => undefined);
    useToastStore.getState().show('Payment request saved', 'success');
  },

  approvePayment: async (paymentId) => {
    const { currentRoom: room, currentMember: actor } = get();
    if (!room || !actor || !firestoreModule) throw new Error('Reconnect to your room first.');
    const saved = await financialApi(room.id, 'transitionPayment', { id: paymentId, status: 'approved' });
    if (get().currentRoom?.id === room.id && get().currentMember?.id === actor.id) void get().refreshFinancialData().catch(() => undefined);
    useToastStore.getState().show('Payment accepted — balances updated', 'success');
  },

  rejectPayment: async (paymentId) => {
    const { currentRoom: room, currentMember: actor } = get();
    if (!room || !actor || !firestoreModule) throw new Error('Reconnect to your room first.');
    const saved = await financialApi(room.id, 'transitionPayment', { id: paymentId, status: 'rejected' });
    if (get().currentRoom?.id === room.id && get().currentMember?.id === actor.id) void get().refreshFinancialData().catch(() => undefined);
  },

  cancelPayment: async (paymentId) => {
    const { currentRoom: room, currentMember: actor } = get();
    if (!room || !actor || !firestoreModule) throw new Error('Reconnect to your room first.');
    const saved = await financialApi(room.id, 'transitionPayment', { id: paymentId, status: 'cancelled' });
    if (get().currentRoom?.id === room.id && get().currentMember?.id === actor.id) void get().refreshFinancialData().catch(() => undefined);
  },

  settleSmallRemainders: async (maximumRemainder) => {
    const { currentRoom: room, currentMember: actor } = get();
    if (!room || !actor || !firestoreModule || !isRoomAdmin(room,actor) || !canViewAllHistory(room, actor)) throw new Error('Full-history admin access is required.');
    if (!Number.isFinite(maximumRemainder) || maximumRemainder <= 0 || maximumRemainder > 10000000) throw new Error('Enter a valid positive remainder limit.');
    const db = firestoreModule();
    const ref = db.collection('rooms').doc(room.id);
    const snapshot = await readFinancialSnapshot(ref, actor.id, true);
    const plans = planSmallBalanceSettlements(settlementExpenses(snapshot.expenses), snapshot.payments, get().members.filter(m => m.isActive).map(m => m.id), Math.min(maximumRemainder, 1));
    const saved: Payment[] = [];
    for (const plan of plans) {
      const result = await financialApi(room.id, 'settlePairRemainder', { fromMemberId: plan.fromMemberId, toMemberId: plan.toMemberId, limit: maximumRemainder });
      if (result) {
        saved.push(result);
        if (get().currentRoom?.id === room.id) await get().refreshFinancialData();
      }
    }
    return { count: saved.length, total: roundMoney(saved.reduce((sum, p) => sum + p.amount, 0)) };
  },

  addTask: async (title, rotationMemberIds, daysPerTurn, activeDays = [0, 1, 2, 3, 4, 5, 6]) => {
    const room = get().currentRoom;
    const eligibleIds = rotationMemberIds.filter((id) => {
      const member = get().members.find((item) => item.id === id);
      return member?.isActive && !member.homeMode;
    });
    if (!room || !eligibleIds.length || !firestoreModule) return;
    const id = firestoreModule().collection('rooms').doc(room.id).collection('tasks').doc().id;
    const newTask: Task = {
      timezoneOffsetMinutes: new Date().getTimezoneOffset(),
      id,
      roomId: room.id,
      title,
      rotationMemberIds: eligibleIds,
      currentTurnMemberId: eligibleIds[0],
      status: 'pending',
      daysPerTurn,
      activeDays: activeDays.length ? activeDays : [0, 1, 2, 3, 4, 5, 6],
      rotationStartDate: Date.now(),
      lastUpdated: Date.now(),
    };
    await firestoreModule().collection('rooms').doc(room.id).collection('tasks').doc(id).set(newTask);
    await get().addAuditLog('Create Task Rotation', `Created "${title}" rotation`);
  },

  completeTaskTurn: async (taskId) => {
    const room = get().currentRoom;
    const task = get().tasks.find(t => t.id === taskId);
    if (!room || !task || !firestoreModule) return;

    await financialApi(room.id, 'advanceTask', { id: taskId, automatic: false, expectedUpdatedAt: task.lastUpdated ?? task.rotationStartDate });
    await get().addAuditLog('Complete Task Turn', `Advanced "${task.title}" rotation`);
    useToastStore.getState().show('Task turn advanced', 'success');
  },

  deleteTask: async (taskId) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    const taskTitle = get().tasks.find((t) => t.id === taskId)?.title || '';
    await firestoreModule().collection('rooms').doc(room.id).collection('tasks').doc(taskId).delete();
    await get().addAuditLog('Delete Task Rotation', `Deleted "${taskTitle}" rotation`);
  },

  startNewSeason: async (seasonName) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    const newSeasonId = firestoreModule().collection('rooms').doc(room.id).collection('seasons').doc().id;

    const db = firestoreModule();
    const roomRef = db.collection('rooms').doc(room.id);
    await db.runTransaction(async (transaction: any) => {
      const latestRoom = await transaction.get(roomRef);
      const activeSeasonId = latestRoom.data()?.activeSeasonId;
      if (activeSeasonId !== room.activeSeasonId) throw new Error('The cycle changed. Refresh before starting another cycle.');
      const now = Date.now();
      if (activeSeasonId) transaction.update(roomRef.collection('seasons').doc(activeSeasonId), { isActive: false, endDate: now });
      transaction.set(roomRef.collection('seasons').doc(newSeasonId), { id: newSeasonId, roomId: room.id, name: seasonName, startDate: now, endDate: null, isActive: true } as Season);
      transaction.update(roomRef, { activeSeasonId: newSeasonId });
    });
    // Original room obligations and canonical pair locks continue across cycles.
    await get().addAuditLog('Start New Season', `Started "${seasonName}"`);
  },

  setViewingSeason: (seasonId) => {
    if (!get().seasons.some((season) => season.id === seasonId)) return;
    set({ viewingSeasonId: seasonId });
  },

  setDefaultSeason: async (seasonId) => {
    const room = get().currentRoom;
    const currentMember = get().currentMember;
    if (!room || !currentMember || !firestoreModule) return;
    if (currentMember.role !== 'admin') throw new Error('Only an admin can change the default session.');
    const target = get().seasons.find((season) => season.id === seasonId);
    if (!target) throw new Error('This session no longer exists.');
    if (room.activeSeasonId === seasonId) {
      set({ viewingSeasonId: seasonId });
      return;
    }

    const db = firestoreModule();
    const roomRef = db.collection('rooms').doc(room.id);
    await db.runTransaction(async (transaction: any) => {
      const latestRoom = await transaction.get(roomRef);
      if (!latestRoom.exists) throw new Error('Room no longer exists.');
      const previousId = latestRoom.data()?.activeSeasonId;
      const targetRef = roomRef.collection('seasons').doc(seasonId);
      const targetSnap = await transaction.get(targetRef);
      if (!targetSnap.exists) throw new Error('This session no longer exists.');
      if (previousId && previousId !== seasonId) {
        transaction.update(roomRef.collection('seasons').doc(previousId), { isActive: false, endDate: Date.now() });
      }
      transaction.update(targetRef, { isActive: true, endDate: null });
      transaction.update(roomRef, { activeSeasonId: seasonId });
    });

    set({ viewingSeasonId: seasonId });
    await get().addAuditLog('Change Default Season', `Made "${target.name}" the room default for every member.`);
    useToastStore.getState().show(`${target.name} is now the default session`, 'success');
  },

  deleteSeason: async (seasonId) => {
    if (!canViewAllHistory(get().currentRoom, get().currentMember)) throw new Error('Full history access is required to delete a session safely.');
    const room = get().currentRoom;
    const currentMember = get().currentMember;
    if (!room || !currentMember || !firestoreModule) return;
    if (currentMember.role !== 'admin') throw new Error('Only an admin can delete a session.');
    const result = await financialApi(room.id, 'deleteSeason', { id: seasonId });
    if (get().viewingSeasonId === seasonId) set({ viewingSeasonId: result.activeSeasonId });
    await get().addAuditLog('Delete Season', 'Deleted an empty session; financial history retained.');
  },

  updateRoomRules: async (rules) => {
    validateOverdueSettings({ ...get().roomRules, ...rules });
    if (rules.expenseEditWindowHours !== undefined && (!Number.isInteger(rules.expenseEditWindowHours) || rules.expenseEditWindowHours < 1 || rules.expenseEditWindowHours > 8760)) throw new Error('Edit/remove window must be between 1 and 8760 whole hours.');
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    // Read the latest roomRules inside a transaction so a concurrent rules edit
    // from another admin doesn't get clobbered by a stale in-memory snapshot.
    const db = firestoreModule();
    const roomRef = db.collection('rooms').doc(room.id);
    await db.runTransaction(async (transaction: any) => {
      const latestRoom = await transaction.get(roomRef);
      const current = latestRoom.data()?.roomRules || {};
      transaction.update(roomRef, { roomRules: { ...current, ...rules, ...(rules.features ? { features: { ...(current.features || {}), ...rules.features } } : {}) } });
    });
    await get().addAuditLog('Update Room Rules', 'Updated room rules');
  },

  updateRoomMeta: async (updates) => {
    const room = get().currentRoom;
    if (!room || !firestoreModule) return;
    const db = firestoreModule();
    const roomRef = db.collection('rooms').doc(room.id);
    // Transactional read so a concurrent settings edit can't be clobbered.
    await db.runTransaction(async (transaction: any) => {
      const latest = await transaction.get(roomRef);
      if (!latest.exists) return;
      const patch: Record<string, string> = {};
      if (updates.name !== undefined && updates.name.trim()) patch.name = updates.name.trim();
      if (updates.currency !== undefined && updates.currency.trim()) patch.currency = updates.currency.trim();
      if (Object.keys(patch).length) transaction.update(roomRef, patch);
    });
    await get().addAuditLog('Update Room Settings', updates.name ? `Renamed room to "${updates.name.trim()}"` : `Changed currency to ${updates.currency}`);
  },

  completeOnboarding: async () => {
    const room = get().currentRoom;
    const currentMember = get().currentMember;
    if (!room || !currentMember || !firestoreModule) return;
    const memberRef = firestoreModule().collection('rooms').doc(room.id).collection('members').doc(currentMember.id);
    await memberRef.update({ onboardedAt: Date.now() });
  },

  addAuditLog: async (action, details, involvedMemberIds) => {
    try {
      const room = get().currentRoom;
      const currentMember = get().currentMember;
      if (!room || !currentMember || !firestoreModule) return;
      const id = firestoreModule().collection('rooms').doc(room.id).collection('auditLogs').doc().id;
      const newLog: AuditLog = {
        id,
        roomId: room.id,
        action,
        memberId: currentMember.id,
        timestamp: Date.now(),
        ...(details ? { details } : {}),
        involvedMemberIds: Array.from(new Set([currentMember.id, ...(involvedMemberIds || [])])),
      };
      await firestoreModule().collection('rooms').doc(room.id).collection('auditLogs').doc(id).set(newLog);
    } catch (e) {
      console.error('[addAuditLog]', e);
    }
  },

  deleteAuditLog: async (id) => {
    const room = get().currentRoom;
    if (!isRoomOwner(room, get().currentMember)) throw new Error('Only the server owner can delete audit logs.');
    if (!room || !firestoreModule) return;
    await firestoreModule().collection('rooms').doc(room.id).collection('auditLogs').doc(id).delete();
  },

  clearAuditLogs: async () => {
    const room = get().currentRoom;
    if (!isRoomOwner(room, get().currentMember)) throw new Error('Only the server owner can delete audit logs.');
    if (!room || !firestoreModule) return;
    const db = firestoreModule();
    const snapshot = await db.collection('rooms').doc(room.id).collection('auditLogs').get();
    for (let index = 0; index < snapshot.docs.length; index += 450) {
      const batch = db.batch();
      snapshot.docs.slice(index, index + 450).forEach((doc: any) => batch.delete(doc.ref));
      await batch.commit();
    }
  },
}));
function financialQuery(roomRef: any, collection: string, room: Room | null, member: Member | null) {
  const base = roomRef.collection(collection);
  return canViewAllHistory(room, member) ? base : base.where('involvedMemberIds', 'array-contains', member?.id || '');
}

async function autoAdvanceOverdueTasks() {
  const { currentRoom, tasks, members } = useBillTurnStore.getState();
  if (!currentRoom || !firestoreModule) return;

  const DAY_MS = 24 * 60 * 60 * 1000;
  const now = Date.now();

  for (const task of tasks) {
    const anchor = task.lastUpdated ?? task.rotationStartDate ?? now;
    const activeDays = task.activeDays?.length ? task.activeDays : [0, 1, 2, 3, 4, 5, 6];
    const elapsedDays = countScheduledDays(anchor, now, activeDays, task.timezoneOffsetMinutes ?? -330);
    const elapsed = Math.floor(elapsedDays / Math.max(1, task.daysPerTurn || 1));
    if (elapsed <= 0) continue;

    const eligibleIds = task.rotationMemberIds.filter((id) => {
      const member = members.find((m) => m.id === id);
      return member?.isActive && !member.homeMode;
    });
    if (!eligibleIds.length) continue;

    let idx = eligibleIds.indexOf(task.currentTurnMemberId);
    if (idx < 0) idx = 0;
    const target = eligibleIds[(idx + elapsed) % eligibleIds.length];
    if (target === task.currentTurnMemberId) continue;

    await financialApi(currentRoom.id, 'advanceTask', { id: task.id, automatic: true, expectedUpdatedAt: anchor });
  }
}
