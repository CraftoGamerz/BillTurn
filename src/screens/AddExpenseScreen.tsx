import {LineStepper} from '../components/LineStepper';
import { MAX_LINES, removeLatest, applyPickerFoods, uniqueSmartPicks } from '../services/itemPicker';
import { useSearchFocus } from '../components/useSearchFocus';
import { formatError } from '../utils/errorHelpers';
import { PanelBackdrop, usePanelBackdrop, SmartBottomPanel, PanelKeyboardScrollView, PanelScrollView } from '../components/SmartBottomPanel';
import { useAppTheme } from '../theme/useAppTheme';
import { ExpenseReview } from '../components/ExpenseReview';
import { ItemPayers } from '../components/ItemPayers';
import { ItemAdvancedPanel } from '../components/ItemAdvancedPanel';
import { aggregateItemPayers } from '../services/expenseService';
import { assertItemFunding } from '../services/expensePolicy';
import { MoneyField } from '../components/MoneyField';
import { expenseItemIssues } from '../services/expenseValidation';
import { expenseTitleIssue, MAX_TITLE_LENGTH, stableSerialize } from '../services/expensePolicy';
import { firestoreModule } from '../services/firebase';
import { rankCatalogueByUsage, contextualPicks } from '../services/catalogueRanking';
import { createSearchIndex } from '../services/search';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { View, Text, StyleSheet, ScrollView, TextInput, Platform, Alert, Pressable, findNodeHandle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Avatar } from '../components/Avatar';
import { FoodSearchModal, FoodPick } from '../components/FoodSearchModal';
import { calculateExpenseMemberShares, calculateExpenseTotal, calculateItemTotal, calculatePayerAllocations } from '../services/expenseService';
import { FoodCatalogItem, ExpenseAmountMode, ExpenseGuest, ExpenseItem, ExpenseConsumer, SplitMethod } from '../types';
import { Plus, Minus, Trash2, Check, CheckCircle2, ChevronDown, ChevronRight, Pencil, Utensils, Home, X, Zap, Lock, Search, CalendarDays, UserPlus, History } from 'lucide-react-native';
import { FadeInView } from '../components/FadeInView';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { normalizeMoneyInput, parseMoneyInput, sanitizeMoneyInput } from '../services/moneyInput';

import { allocationsForItemTotal } from '../services/itemPayerSelection';

type DraftItem = ExpenseItem & { key: string; equalItemFunding?: boolean };

interface ExpenseParticipant {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  homeMode: boolean;
  isGuest?: boolean;
  sponsorName?: string;
}

interface StoredExpenseDraft {
  requestId?: string;
  version: 1;
  title: string;
  note?: string;
  allocationInputs?: Record<string, string>;
  items: DraftItem[];
  payerIds: string[];
  splitMethod: SplitMethod;
  manualAllocations: Record<string, number>;
  manuallyEditedPayers: string[];
  entryType: 'food' | 'electricity';
  electricityUnits: string;
  electricityMemberIds?: string[];
  ratePerUnit: string;
  periodStart: string;
  periodEnd: string;
  expenseDate: number;
  guests: ExpenseGuest[];
  newGuestName: string;
  newGuestSponsorId: string;
  newFoodName: string;
  newFoodPrice: string;
  newFoodCategory: string;
  categoryChoice: string;
}

const DRAFT_VERSION = 1 as const;
const DRAFT_SAVE_DELAY_MS = 450;

const parseDraftAmount = (value: string) => parseMoneyInput(value.replace(/,/g, ''));

const isSameLocalDay = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear()
  && left.getMonth() === right.getMonth()
  && left.getDate() === right.getDate();

// Preserve the draft timestamp across midnight/retries; history ordering uses
// the local day followed by createdAt, so backdating needs no fabricated time.
const timestampForExpenseDay = (selected: Date) => selected.getTime();

export const AddExpenseScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);
  const panelProgress = usePanelBackdrop();

  const members = useBillTurnStore((state) => state.members);
  const expenseHistory = useBillTurnStore((state) => state.expenses);
  const foodCatalog = useBillTurnStore((state) => state.foodCatalog);
  const currentMember = useBillTurnStore((state) => state.currentMember);
  const currentRoom = useBillTurnStore((state) => state.currentRoom);
  const seasons = useBillTurnStore((state) => state.seasons);
  const addExpense = useBillTurnStore((state) => state.addExpense);
  const updateExpense = useBillTurnStore((state) => state.updateExpense);
  const addFoodItem = useBillTurnStore((state) => state.addFoodItem);
  const roomRules = useBillTurnStore((state) => state.roomRules);

  const insets = useSafeAreaInsets();
  const currency = currentRoom?.currency || '₹';
  const activeMembers = members.filter((m) => m.isActive);
  const lockedCategories = useMemo(()=>roomRules.lockedCategories || [],[roomRules.lockedCategories]);
  const electricityLocked = lockedCategories.includes('Electricity');
  const rankedFoods = useMemo(() => rankCatalogueByUsage(foodCatalog, expenseHistory), [foodCatalog, expenseHistory]);
  const availableFoods = useMemo(()=>rankedFoods.filter(food=>food.isActive && !lockedCategories.includes(food.category)),[rankedFoods,lockedCategories]);
  const [catalogLimit,setCatalogLimit]=useState(12);
  const activeSeasonStart = seasons.find((season) => season.id === currentRoom?.activeSeasonId)?.startDate || 0;
  const editingExpenseId = route?.params?.expenseId as string | undefined;
  const editingExpense = editingExpenseId ? expenseHistory.find((expense) => expense.id === editingExpenseId) : undefined;
  const isEditing = Boolean(editingExpenseId);

  const [title, setTitle] = useState('');
  const [requestId, setRequestId] = useState(() => firestoreModule?.().collection('expenseIds').doc().id || '');
  const draftWriteQueue = useRef<Promise<void>>(Promise.resolve());
  const [note, setNote] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [correctItemPayers, setCorrectItemPayers] = useState(false);
  const [expenseDate, setExpenseDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [guests, setGuests] = useState<ExpenseGuest[]>([]);
  const [newGuestName, setNewGuestName] = useState('');
  const [newGuestSponsorId, setNewGuestSponsorId] = useState(currentMember?.id || '');
  const [guestSponsorPickerId, setGuestSponsorPickerId] = useState<string | null>(null);
  const [payerIds, setPayerIds] = useState<string[]>(currentMember?.id ? [currentMember.id] : []);
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('equal');
  const [manualAllocations, setManualAllocations] = useState<Record<string, number>>({});
  const [allocationInputs, setAllocationInputs] = useState<Record<string, string>>({});
  const [manuallyEditedPayers, setManuallyEditedPayers] = useState<string[]>([]);
  const [showPayers, setShowPayers] = useState(false);
  const picker = useRef<PickerHandle>(null);
  const [showFoodPicker, setShowFoodPicker] = useState(true);
  const [showQuickFood, setShowQuickFood] = useState(false);
  const [showGuestsPanel, setShowGuestsPanel] = useState(false);
  const [foodQuery, setFoodQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('All');
  const [catalogueTouch, setCatalogueTouch] = useState(false);
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodPrice, setNewFoodPrice] = useState('');
  const [newFoodCategory, setNewFoodCategory] = useState('Food');
  const [categoryChoice, setCategoryChoice] = useState('Food');
  const [isAddingFood, setIsAddingFood] = useState(false);
  const addingFoodInFlight = useRef(false);
  const [entryType, setEntryType] = useState<'food' | 'electricity'>('food');
  const itemPayerMode = entryType === 'food' && (!isEditing || correctItemPayers || items.some(i => i.payerAllocations !== undefined));
  const [electricityMemberIds, setElectricityMemberIds] = useState<string[] | null>(null);


  const [electricityUnits, setElectricityUnits] = useState('');
  const [ratePerUnit, setRatePerUnit] = useState('12');
  const [periodStart, setPeriodStart] = useState(
    currentRoom?.lastElectricityEndDate
      ? new Date(currentRoom.lastElectricityEndDate).toISOString().slice(0, 10)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)
  );
  const [periodEnd, setPeriodEnd] = useState(new Date().toISOString().slice(0, 10));
  const [isSaving, setIsSaving] = useState(false);
  const [titleError, setTitleError] = useState('');
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [draftLoadError, setDraftLoadError] = useState('');
  const [draftSaveState, setDraftSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const saveInFlight = React.useRef(false);
  const allowClose = useRef(false);
  const closePromptOpen = useRef(false);
  const draftWritesEnabled = useRef(true);
  const scrollRef = useRef<any>(null);
  const searchFocus = useSearchFocus(scrollRef, 12);
  const [foodSearchFocused,setFoodSearchFocused] = useState(false);
  const scrollOffset = useRef(0);
  const focusScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editLoaded = useRef(false);
  const editRevision = useRef<string>();
  const titleSectionY = useRef(0);
  const itemsSectionY = useRef(0);
  const contributionsSectionY = useRef(0);
  const reviewSectionY = useRef(0);
  const titleInputRef = useRef<TextInput>(null);
  const expenseParticipants: ExpenseParticipant[] = [
    ...activeMembers.map((member) => ({
      id: member.id,
      displayName: member.displayName,
      avatarUrl: member.avatarUrl,
      homeMode: member.homeMode,
    })),
    ...guests.map((guest) => ({
      id: guest.id,
      displayName: guest.name,
      avatarUrl: null,
      homeMode: false,
      isGuest: true,
      sponsorName: activeMembers.find((member) => member.id === guest.sponsorMemberId)?.displayName || 'Member',
    })),
  ];
  const draftKey = !isEditing && currentRoom?.id && currentMember?.id
    ? `billturn:expense-draft:${currentRoom.id}:${currentMember.id}`
    : null;
  const catalogueSearch = useMemo(() => createSearchIndex(rankedFoods, food => [food.name, food.category]), [rankedFoods]);
  const filteredFoods = useMemo(() => catalogueSearch(foodQuery).filter(food => food.isActive && !lockedCategories.includes(food.category) && (catalogCategory === 'All' || food.category === catalogCategory)), [catalogueSearch, foodQuery, lockedCategories, catalogCategory]);
  const predictions = useMemo(()=>contextualPicks(foodCatalog,expenseHistory,expenseDate.getTime(),currentMember?.id||'',currentMember?.userId).filter(p=>!lockedCategories.includes(p.food.category)&&(catalogCategory==='All'||p.food.category===catalogCategory)),[foodCatalog,expenseHistory,expenseDate,currentMember?.id,currentMember?.userId,lockedCategories,catalogCategory]);
  useEffect(()=>setCatalogLimit(12),[foodQuery,catalogCategory]);
  const copies=useMemo(()=>{
    const map=new Map<string,string[]>();
    for(const item of items)if(item.foodId){
      const keys=map.get(item.foodId)||[];
      keys.push(item.key);
      map.set(item.foodId,keys);
    }
    return map;
  },[items]);
  const smartPickFoods = uniqueSmartPicks(predictions, filteredFoods).map(p=>p.food);
  const setPageSwipeEnabled = (enabled: boolean) => {
    navigation.getParent?.()?.setOptions?.({ swipeEnabled: enabled });
  };
  const scrollFocusedInputIntoView = (target?: any) => {
    if (!target) return;
    if (focusScrollTimer.current) clearTimeout(focusScrollTimer.current);
    focusScrollTimer.current = setTimeout(() => {
      const nodeHandle = typeof target === 'number' ? target : findNodeHandle(target);
      if (nodeHandle) scrollRef.current?.scrollToFocusedInput?.(nodeHandle, Platform.OS === 'android' ? 132 : 96, Platform.OS === 'android' ? 40 : 120);
    }, Platform.OS === 'android' ? 80 : 20);
  };
  const parseAmount = parseDraftAmount;
  const parseDateInput = (value: string) => {
    const time = new Date(`${value}T00:00:00`).getTime();
    return Number.isFinite(time) ? time : null;
  };

  const currentDraft = useMemo<StoredExpenseDraft>(() => ({
    version: DRAFT_VERSION,
    requestId,
    title,
    note,
    allocationInputs,
    items,
    payerIds,
    splitMethod,
    manualAllocations,
    manuallyEditedPayers,
    entryType,
    electricityUnits,
    ...(electricityMemberIds ? { electricityMemberIds } : {}),
    ratePerUnit,
    periodStart,
    periodEnd,
    expenseDate: expenseDate.getTime(),
    guests,
    newGuestName,
    newGuestSponsorId,
    newFoodName,
    newFoodPrice,
    newFoodCategory,
    categoryChoice,
  }), [
    requestId, title, note, allocationInputs, items, payerIds, splitMethod, manualAllocations, manuallyEditedPayers,
    entryType, electricityUnits, electricityMemberIds, ratePerUnit, periodStart, periodEnd, expenseDate,
    guests, newGuestName, newGuestSponsorId, newFoodName, newFoodPrice,
    newFoodCategory, categoryChoice,
  ]);
  const serializedDraft = useMemo(() => JSON.stringify(currentDraft), [currentDraft]);
  const hasMeaningfulDraft = !!(
    title.trim()
    || note.trim()
    || Object.values(allocationInputs).some(value => parseAmount(value) > 0)
    || items.length
    || guests.length
    || newGuestName.trim()
    || newFoodName.trim()
    || newFoodPrice.trim()
    || entryType !== 'food'
    || !isSameLocalDay(expenseDate, new Date())
  );

  useEffect(() => {
    if (!editingExpense || editLoaded.current) return;
    editLoaded.current = true;
    editRevision.current = stableSerialize(editingExpense);
    const storedAllocations = editingExpense.payerAllocations?.length
      ? editingExpense.payerAllocations
      : calculatePayerAllocations(editingExpense.total, editingExpense.payerIds, 'equal');
    setTitle(editingExpense.title);
    setNote(editingExpense.note || '');
    setShowAdvanced(Boolean(editingExpense.note));
    setItems(editingExpense.items.map((item, index) => ({ ...item, key: `edit_${editingExpense.id}_${index}` })));
    setExpenseDate(new Date(editingExpense.date));
    setGuests(editingExpense.guests || []);
    setShowGuestsPanel(Boolean(editingExpense.guests?.length));
    setPayerIds(editingExpense.payerIds);
    setSplitMethod(editingExpense.splitMethod);
    setManualAllocations(Object.fromEntries(storedAllocations.map((allocation) => [allocation.memberId, allocation.amount])));
    setAllocationInputs(Object.fromEntries(storedAllocations.map((allocation) => [allocation.memberId, allocation.amount.toString()])));
    setManuallyEditedPayers(editingExpense.splitMethod === 'manual' ? editingExpense.payerIds : editingExpense.payerIds.slice(0, 1));
    setEntryType(editingExpense.isUtility ? 'electricity' : 'food');
    if (editingExpense.isUtility) {
      setElectricityMemberIds(editingExpense.items[0]?.consumers.map(c => c.memberId) || []);
      setElectricityUnits(editingExpense.total.toString());
      setRatePerUnit('1');
      setPeriodStart(editingExpense.utilityPeriodStart || periodStart);
      setPeriodEnd(editingExpense.utilityPeriodEnd || periodEnd);
    }
    setDraftLoaded(true);
  }, [editingExpense]);

  useEffect(() => {
    if (!draftKey) return;
    let active = true;
    let loadFailed = false;
    allowClose.current = false;
    draftWritesEnabled.current = true;
    setDraftLoaded(false);

    void AsyncStorage.getItem(draftKey)
      .then((stored) => {
        if (!active || !stored) return;
        const draft = JSON.parse(stored) as Partial<StoredExpenseDraft>;
        if (draft.version !== DRAFT_VERSION) return;
        if (typeof draft.requestId === 'string' && /^[A-Za-z0-9_-]{16,100}$/.test(draft.requestId)) setRequestId(draft.requestId);

        const activeIds = new Set(activeMembers.map((member) => member.id));
        const restoredGuests = Array.isArray(draft.guests)
          ? draft.guests.filter((guest): guest is ExpenseGuest => (
              !!guest
              && typeof guest.id === 'string'
              && guest.id.startsWith('guest_')
              && typeof guest.name === 'string'
              && !!guest.name.trim()
              && typeof guest.sponsorMemberId === 'string'
              && activeIds.has(guest.sponsorMemberId)
            ))
          : [];
        const allowedConsumerIds = new Set([...activeIds, ...restoredGuests.map((guest) => guest.id)]);
        const restoredItems = Array.isArray(draft.items)
          ? draft.items.map((item, index) => ({
              ...item,
              key: typeof item.key === 'string' && item.key ? item.key : `restored_${Date.now()}_${index}`,
              amountMode: item.amountMode === 'split-total' ? 'split-total' as const : 'per-person' as const,
              consumers: Array.isArray(item.consumers)
                ? item.consumers.filter((consumer) => allowedConsumerIds.has(consumer.memberId))
                : [],
            })).filter((item) => item.consumers.length > 0)
          : [];
        const restoredPayers = Array.isArray(draft.payerIds)
          ? draft.payerIds.filter((id): id is string => typeof id === 'string' && activeIds.has(id))
          : [];
        const restoredDate = new Date(typeof draft.expenseDate === 'number' ? draft.expenseDate : Date.now());
        const endOfToday = new Date();
        endOfToday.setHours(23, 59, 59, 999);

        setTitle(typeof draft.title === 'string' ? draft.title : '');
        setItems(restoredItems);
        setGuests(restoredGuests);
        setPayerIds(restoredPayers.length ? Array.from(new Set(restoredPayers)) : (currentMember?.id ? [currentMember.id] : []));
        setSplitMethod(draft.splitMethod === 'manual' || draft.splitMethod === 'auto-remaining' ? draft.splitMethod : 'equal');
        const restoredManualAllocations = draft.manualAllocations && typeof draft.manualAllocations === 'object' ? draft.manualAllocations : {};
        setManualAllocations(restoredManualAllocations);
        setAllocationInputs(Object.fromEntries(Object.entries(restoredManualAllocations).map(([id, amount]) => [id, Number(amount).toString()])));
        setManuallyEditedPayers(Array.isArray(draft.manuallyEditedPayers) ? draft.manuallyEditedPayers.filter((id) => restoredPayers.includes(id)) : []);
        setEntryType(draft.entryType === 'electricity' && !electricityLocked ? 'electricity' : 'food');
        setElectricityMemberIds(Array.isArray(draft.electricityMemberIds) ? draft.electricityMemberIds : null);
        setElectricityUnits(typeof draft.electricityUnits === 'string' ? draft.electricityUnits : '');
        setRatePerUnit(typeof draft.ratePerUnit === 'string' ? draft.ratePerUnit : '12');
        setPeriodStart(typeof draft.periodStart === 'string' ? draft.periodStart : periodStart);
        setPeriodEnd(typeof draft.periodEnd === 'string' ? draft.periodEnd : periodEnd);
        setExpenseDate(Number.isFinite(restoredDate.getTime()) && restoredDate <= endOfToday && restoredDate.getTime() >= activeSeasonStart ? restoredDate : new Date());
        setNote(typeof draft.note === 'string' ? draft.note.slice(0, 500) : '');
        if (draft.allocationInputs && typeof draft.allocationInputs === 'object') setAllocationInputs(Object.fromEntries(Object.entries(draft.allocationInputs).filter(([id, value]) => activeIds.has(id) && typeof value === 'string').map(([id, value]) => [id, sanitizeMoneyInput(value as string)])));
        setNewGuestName(typeof draft.newGuestName === 'string' ? draft.newGuestName : '');
        setNewGuestSponsorId(
          typeof draft.newGuestSponsorId === 'string' && activeIds.has(draft.newGuestSponsorId)
            ? draft.newGuestSponsorId
            : currentMember?.id || activeMembers[0]?.id || ''
        );
        setNewFoodName(typeof draft.newFoodName === 'string' ? draft.newFoodName : '');
        setNewFoodPrice(typeof draft.newFoodPrice === 'string' ? draft.newFoodPrice : '');
        setNewFoodCategory(typeof draft.newFoodCategory === 'string' ? draft.newFoodCategory : 'Food');
        setCategoryChoice(typeof draft.categoryChoice === 'string' ? draft.categoryChoice : 'Food');
      })
      .catch(() => { loadFailed = true; if (active) setDraftLoadError('Could not read the saved draft. Close this panel and retry before saving.'); })
      .finally(() => {
        if (active) setDraftLoaded(!loadFailed);
      });

    return () => { active = false; };
    // A draft belongs to a room/member pair. It should be loaded once for that
    // pair, not reapplied over live edits whenever member snapshots refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  const persistDraftNow = useCallback(async () => {
    if (!draftKey || !draftWritesEnabled.current) return;
    if (!hasMeaningfulDraft) {
      draftWriteQueue.current = draftWriteQueue.current.catch(() => undefined).then(() => AsyncStorage.removeItem(draftKey));
      await draftWriteQueue.current;
      return;
    }
    draftWriteQueue.current = draftWriteQueue.current.catch(() => undefined).then(() => AsyncStorage.setItem(draftKey, serializedDraft));
    await draftWriteQueue.current;
  }, [draftKey, hasMeaningfulDraft, serializedDraft]);

  useEffect(() => {
    if (!draftLoaded || !draftKey || !draftWritesEnabled.current) return;
    setDraftSaveState('saving');
    const timer = setTimeout(() => {
      void persistDraftNow()
        .then(() => { if (draftWritesEnabled.current) setDraftSaveState('saved'); })
        .catch(() => { if (draftWritesEnabled.current) setDraftSaveState('idle'); });
    }, DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draftLoaded, draftKey, persistDraftNow]);

  useEffect(() => navigation.addListener('beforeRemove', (event: any) => {
    if (saveInFlight.current && !allowClose.current) { event.preventDefault(); return; }
    if (allowClose.current || !hasMeaningfulDraft) return;
    event.preventDefault();
    if (closePromptOpen.current) return;
    closePromptOpen.current = true;
    const continueClosing = () => {
      allowClose.current = true;
      closePromptOpen.current = false;
      navigation.dispatch(event.data.action);
    };
    if (isEditing) {
      Alert.alert(
        'Discard expense changes?',
        'The saved history entry has not been changed yet.',
        [
          { text: 'Continue editing', style: 'cancel', onPress: () => { closePromptOpen.current = false; } },
          { text: 'Discard changes', style: 'destructive', onPress: continueClosing },
        ],
        { cancelable: true, onDismiss: () => { closePromptOpen.current = false; } }
      );
      return;
    }
    Alert.alert(
      'Keep this expense draft?',
      'Your entries are saved on this device. You can keep them for later or discard them now.',
      [
        { text: 'Continue editing', style: 'cancel', onPress: () => { closePromptOpen.current = false; } },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            draftWritesEnabled.current = false;
            void draftWriteQueue.current.catch(() => undefined).then(() => draftKey ? AsyncStorage.removeItem(draftKey) : undefined).then(continueClosing).catch(()=>{draftWritesEnabled.current=true;closePromptOpen.current=false;Alert.alert('Could not discard draft','Your entries are still here. Please try again.');});
          },
        },
        {
          text: 'Keep draft',
          onPress: () => {
            void persistDraftNow()
              .then(() => {
                draftWritesEnabled.current = false;
                continueClosing();
              })
              .catch(() => {
                closePromptOpen.current = false;
                Alert.alert('Draft not saved', 'Keep editing and try again.');
              });
          },
        },
      ],
      { cancelable: true, onDismiss: () => { closePromptOpen.current = false; } }
    );
  }), [navigation, hasMeaningfulDraft, draftKey, persistDraftNow, isEditing]);

  useEffect(() => {
    if (currentMember && payerIds.length === 0) {
      setPayerIds([currentMember.id]);
    }
  }, [currentMember, payerIds.length]);

  useEffect(() => {
    if (!newGuestSponsorId || !activeMembers.some((member) => member.id === newGuestSponsorId)) {
      setNewGuestSponsorId(currentMember?.id || activeMembers[0]?.id || '');
    }
  }, [activeMembers, currentMember, newGuestSponsorId]);

  useEffect(() => () => {
    // Closing the modal while an Android input is focused does not always emit
    // blur. Restore parent swiping so the Expenses history never gets stuck.
    navigation.getParent?.()?.setOptions?.({ swipeEnabled: true });
    if (focusScrollTimer.current) clearTimeout(focusScrollTimer.current);
  }, [navigation]);

  const unitCount = Number(electricityUnits.replace(',', '.'));
  const unitRate = Number(ratePerUnit.replace(',', '.'));
  const electricityTotal = unitCount >= 0 && unitRate >= 0 ? unitCount * unitRate : NaN;
  const electricityMembers = activeMembers.filter(member => electricityMemberIds === null || electricityMemberIds.includes(member.id));
  const periodStartTime = parseDateInput(periodStart);
  const periodEndTime = parseDateInput(periodEnd);
  const periodInvalid = entryType === 'electricity' && (!periodStartTime || !periodEndTime || periodEndTime < periodStartTime);
  const rawItems: ExpenseItem[] = entryType === 'electricity' && electricityMembers.length
    ? [{ foodId: null, name: `Electricity ${periodStart} to ${periodEnd}`, basePrice: electricityTotal, amountMode: 'split-total', consumers: electricityMembers.map((member) => ({ memberId: member.id, extraAmount: 0 })), ...(editingExpense?.isUtility && electricityTotal === editingExpense.total && editingExpense.items[0]?.assignedAmounts && editingExpense.items[0].consumers.length === electricityMembers.length && electricityMembers.every(m => editingExpense.items[0].consumers.some(c => c.memberId === m.id)) ? { assignedAmounts: editingExpense.items[0].assignedAmounts } : {}) }]
    : entryType === 'food' ? items : [];
  const effectiveItems = itemPayerMode ? rawItems.map((item, index) => {
    const itemTotal = calculateItemTotal(item);
    const allocations = item.payerAllocations ?? (!isEditing && currentMember ? [{memberId:currentMember.id,amount:itemTotal}] : []);
    return {...item, payerAllocations: allocationsForItemTotal(itemTotal, allocations, items[index]?.equalItemFunding === true)};
  }) : rawItems;
  const total = calculateExpenseTotal(effectiveItems);
  const payerAllocations = itemPayerMode ? aggregateItemPayers(effectiveItems) : calculatePayerAllocations(total, payerIds, splitMethod, manualAllocations);
  const savedPayerIds = itemPayerMode ? payerAllocations.map(a=>a.memberId) : payerIds;
  let fundingIssue = '';
  try { assertItemFunding(effectiveItems,new Set(activeMembers.map(m=>m.id)),payerAllocations); } catch(error) { fundingIssue = (error as Error).message; }
  const memberShares = useMemo(() => calculateExpenseMemberShares({ items: effectiveItems, guests }), [effectiveItems, guests]);
  const contributionPreview = useMemo(() => payerAllocations.map((allocation) => {
    const ownShare = memberShares[allocation.memberId] || 0;
    const difference = Math.round((allocation.amount - ownShare) * 100) / 100;
    return { ...allocation, ownShare, difference };
  }), [payerAllocations, memberShares]);
  const allocatedTotal = payerAllocations.reduce((sum, allocation) => sum + allocation.amount, 0);
  const allocationsValid = !fundingIssue && Math.abs(allocatedTotal - total) < 0.01
    && (itemPayerMode || splitMethod !== 'auto-remaining' || (manualAllocations[payerIds[0]] || 0) <= total);
  const titleMissing = entryType === 'food' && !title.trim();
  const itemIssues = expenseItemIssues(effectiveItems, new Set(expenseParticipants.map(p => p.id)));
  const copyNumberFor=(item:DraftItem)=>{
    const keys=item.foodId?copies.get(item.foodId):undefined;
    return keys&&keys.length>1?keys.indexOf(item.key)+1:undefined;
  };
  const displayItems = useMemo(() => {
    const category = (item: DraftItem) => foodCatalog.find(food => food.id === item.foodId)?.category || 'Other';
    return [...items].sort((a, b) => category(a).localeCompare(category(b)));
  }, [items, foodCatalog]);
  const saveDisabled = isAddingFood || itemIssues.length > 0 || total > 10000000 || effectiveItems.length === 0 || savedPayerIds.length === 0 || total <= 0 || !allocationsValid || isSaving || periodInvalid || (entryType === 'electricity' && electricityLocked);
  const progressSteps = [
    { key: 'details', label: 'Details', ready: entryType === 'electricity' || !!title.trim() },
    { key: 'items', label: 'Items', ready: entryType === 'electricity' ? electricityMembers.length > 0 && total > 0 : items.length > 0 && itemIssues.length === 0 },
    { key: 'split', label: 'Item payments', ready: savedPayerIds.length > 0 && allocationsValid },
    { key: 'review', label: 'Review', ready: !saveDisabled && !isSaving },
  ];
  const nextStep = progressSteps.find((step) => !step.ready);
  const jumpToStep = (key: string) => {
    const y = key === 'details' ? titleSectionY.current : key === 'items' ? itemsSectionY.current : key === 'split' ? (itemPayerMode ? itemsSectionY.current : contributionsSectionY.current) : reviewSectionY.current;
    scrollRef.current?.scrollToPosition?.(0, Math.max(0, y - 12), true);
  };

  useEffect(() => {
    if (splitMethod !== 'manual') return;
    const edited = manuallyEditedPayers.filter((id) => payerIds.includes(id));
    const remainingPayers = payerIds.filter((id) => !edited.includes(id));
    const editedTotal = edited.reduce((sum, id) => sum + (manualAllocations[id] || 0), 0);
    const remainder = Math.max(0, total - editedTotal);
    const next: Record<string, number> = {};
    edited.forEach((id) => { next[id] = manualAllocations[id] || 0; });
    remainingPayers.forEach((id, index) => {
      const perPayer = Math.round((remainder / remainingPayers.length) * 100) / 100;
      next[id] = index === remainingPayers.length - 1
        ? Math.max(0, Math.round((remainder - perPayer * (remainingPayers.length - 1)) * 100) / 100)
        : perPayer;
    });
    setManuallyEditedPayers(edited);
    setManualAllocations(next);
    setAllocationInputs(previous => Object.fromEntries(Object.entries(next).map(([id, amount]) => [id, edited.includes(id) ? (previous[id] ?? amount.toString()) : amount.toString()])));
    // Recalculate only when the payer set, method, or expense total changes.
    // Raw input text is intentionally excluded so typing `1.` stays intact.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payerIds.join('|'), splitMethod, total]);

  const setManualPayerAmount = (memberId: string, value: string) => {
    const cleaned = sanitizeMoneyInput(value);
    const entered = parseAmount(cleaned);
    const edited = Array.from(new Set([...manuallyEditedPayers, memberId]));
    const remainingPayers = payerIds.filter((id) => !edited.includes(id));
    const editedTotal = edited.reduce((sum, id) => sum + (id === memberId ? entered : (manualAllocations[id] || 0)), 0);
    const remainder = Math.max(0, total - editedTotal);
    const remainderAllocations: Record<string, number> = {};
    const perPayer = remainingPayers.length ? Math.round((remainder / remainingPayers.length) * 100) / 100 : 0;
    remainingPayers.forEach((id, index) => {
      remainderAllocations[id] = index === remainingPayers.length - 1
        ? Math.max(0, Math.round((remainder - perPayer * (remainingPayers.length - 1)) * 100) / 100)
        : perPayer;
    });
    setAllocationInputs((previous) => ({
      ...previous,
      [memberId]: cleaned,
      ...Object.fromEntries(Object.entries(remainderAllocations).map(([id, amount]) => [id, amount.toString()])),
    }));
    setManuallyEditedPayers(edited);
    setManualAllocations((previous) => {
      const next = { ...previous, [memberId]: entered };
      remainingPayers.forEach((id) => { next[id] = remainderAllocations[id]; });
      return next;
    });
  };

  const setFixedPayerAmount = (memberId: string, value: string) => {
    const cleaned = sanitizeMoneyInput(value);
    setAllocationInputs((previous) => ({ ...previous, [memberId]: cleaned }));
    setManualAllocations({ [memberId]: parseAmount(cleaned) });
  };

  const commitPayerAmount = (memberId: string, maximum = Number.POSITIVE_INFINITY) => {
    const committed = normalizeMoneyInput(allocationInputs[memberId] ?? '', maximum);
    setAllocationInputs((previous) => ({ ...previous, [memberId]: committed.text }));
    if (splitMethod === 'auto-remaining') {
      setManualAllocations({ [memberId]: committed.amount });
    } else {
      setManualPayerAmount(memberId, committed.text);
    }
    setPageSwipeEnabled(true);
  };

  const handleExpenseDateChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS !== 'ios') setShowDatePicker(false);
    if (selected) setExpenseDate(selected);
  };

  const addGuest = () => {
    const name = newGuestName.trim();
    if (!name || !newGuestSponsorId || !activeMembers.some((member) => member.id === newGuestSponsorId)) return;
    const guest: ExpenseGuest = {
      id: `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: name.slice(0, 80),
      sponsorMemberId: newGuestSponsorId,
    };
    setGuests((previous) => [...previous, guest]);
    // Guests are selected on existing items just like room participants are on
    // a newly added item. Each item can still deselect them independently.
    setItems((previous) => previous.map((item) => ({
      ...item,
      consumers: item.consumers.some((consumer) => consumer.memberId === guest.id)
        ? item.consumers
        : [...item.consumers, { memberId: guest.id, extraAmount: 0, quantity: 1 }],
    })));
    setNewGuestName('');
  };

  const removeGuest = (guestId: string) => {
    setGuests((previous) => previous.filter((guest) => guest.id !== guestId));
    setItems((previous) => previous.map((item) => ({
      ...item,
      consumers: item.consumers.filter((consumer) => consumer.memberId !== guestId),
    })));
    setGuestSponsorPickerId((current) => current === guestId ? null : current);
  };

  const updateGuestSponsor = (guestId: string, sponsorMemberId: string) => {
    if (!activeMembers.some((member) => member.id === sponsorMemberId)) return;
    setGuests((previous) => previous.map((guest) => (
      guest.id === guestId ? { ...guest, sponsorMemberId } : guest
    )));
    setGuestSponsorPickerId(null);
  };

  const handleAddFood = (pick: FoodPick) => {
    const defaultConsumers: ExpenseConsumer[] = activeMembers
      .filter((m) => m.homeMode !== true)
      .map((m) => ({ memberId: m.id, extraAmount: 0, quantity: 1 }));
    defaultConsumers.push(...guests.map((guest) => ({ memberId: guest.id, extraAmount: 0, quantity: 1 })));
    const newItem: DraftItem = {
      key: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      foodId: pick.foodId,
      name: pick.name,
      basePrice: pick.price,
      amountMode: 'per-person',
      consumers: defaultConsumers,
    };
    newItem.lineId = newItem.key;
    setItems(prev => prev.length>=MAX_LINES ? prev : [...prev, newItem]);
  };

  const handleRemoveDish = (key: string) => {
    const removed = items.find(item => item.key === key);
    setItems(prev => prev.filter(item => item.key !== key).map(item => {
      if (!removed?.lineId || item.parentLineId !== removed.lineId) return item;
      const { parentLineId, ...independent } = item;
      return independent;
    }));
  };

  const addMasterFood = (food: FoodCatalogItem) => {
    handleAddFood({ foodId: food.id, name: food.name, price: food.defaultPrice ?? 0 });
  };

  const addFoodToCatalogAndExpense = async () => {
    const name = newFoodName.trim();
    if (!name || addingFoodInFlight.current) return;
    if (name.length > 120 || /[\r\n]/.test(name)) { Alert.alert('Check item name', 'Use a single-line name up to 120 characters.'); return; }
    const price = newFoodPrice.trim() ? Number(newFoodPrice.trim().replace(',', '.')) : null;
    if (price !== null && (!Number.isFinite(price) || price < 0 || price > 10000000)) { Alert.alert('Check item price', 'Use an amount between 0 and 10,000,000.'); return; }
    addingFoodInFlight.current = true;
    try {
      setIsAddingFood(true);
      const category = categoryChoice === 'Custom' ? (newFoodCategory.trim() || 'Other') : categoryChoice;
      const existing = availableFoods.find((food) => food.name.trim().toLowerCase() === name.toLowerCase() && food.category === category);
      if (existing) {
        handleAddFood({ foodId: existing.id, name: existing.name, price: existing.defaultPrice ?? price ?? 0 });
        setNewFoodName('');
        setNewFoodPrice('');
        setNewFoodCategory('Food');
        setCategoryChoice('Food');
        setShowQuickFood(false);
        setShowFoodPicker(true);
        return;
      }
      const food = await addFoodItem(name, category, price);
      handleAddFood({ foodId: food.id, name: food.name, price: food.defaultPrice ?? 0 });
      setNewFoodName('');
      setNewFoodPrice('');
      setNewFoodCategory('Food');
      setCategoryChoice('Food');
      setShowQuickFood(false);
      setShowFoodPicker(true);
    } catch (error: any) {
      Alert.alert('Could not add item', formatError(error));
    } finally {
      addingFoodInFlight.current = false;
      setIsAddingFood(false);
    }
  };

  const updateBasePrice = (key: string, price: number) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, basePrice: price } : it)));
  };

  const updateAmountMode = (key: string, amountMode: ExpenseAmountMode) => {
    const item = items.find(i => i.key === key);
    const apply = () => setItems(previous => previous.map(item => item.key === key ? { ...item, amountMode } : item));
    if (amountMode === 'split-total' && item?.amountMode !== 'split-total' && item?.consumers.some(c => c.overrideFood || (c.quantity || 1) !== 1)) {
      Alert.alert('Use one shared item total?', 'Primary per-person prices and quantities will be ignored in this mode. Extras and additional foods still apply. Switching back restores the individual settings.', [{ text: 'Keep individual', style: 'cancel' }, { text: 'Use shared total', onPress: apply }]);
    } else apply();
  };

  const toggleConsumer = (key: string, memberId: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        const exists = it.consumers.some((c) => c.memberId === memberId);
        if (exists) {
          return { ...it, consumers: it.consumers.filter((c) => c.memberId !== memberId) };
        }
        return { ...it, consumers: [...it.consumers, { memberId, extraAmount: 0, quantity: 1 }] };
      })
    );
  };

  const updateExtra = (key: string, memberId: string, extraAmount: number) => {
    setItems((prev) =>
      prev.map((it) =>
        it.key === key
          ? { ...it, consumers: it.consumers.map((c) => (c.memberId === memberId ? { ...c, extraAmount } : c)) }
          : it
      )
    );
  };

  const updateActualPrice = (key: string, memberId: string, price: number | null) => {
    setItems((previous) => previous.map((item) => item.key === key ? {
      ...item,
      consumers: item.consumers.map((consumer) => {
        if (consumer.memberId !== memberId) return consumer;
        if (price === null) {
          const { overrideFood: _removedOverride, ...unchangedConsumer } = consumer;
          return unchangedConsumer;
        }
        return { ...consumer, overrideFood: { foodId: item.foodId, name: item.name, price } };
      }),
    } : item));
  };

  const updateQuantity = (key: string, memberId: string, quantity: number) => {
    setItems((prev) => prev.map((it) => it.key === key ? {
      ...it,
      consumers: it.consumers.map((c) => c.memberId === memberId ? { ...c, quantity: Math.max(1, Math.floor(quantity) || 1) } : c),
    } : it));
  };

  const removeAdditionalFood = (key: string, memberId: string, foodIndex: number) => {
    setItems((prev) => prev.map((it) => it.key === key ? {
      ...it,
      consumers: it.consumers.map((consumer) => consumer.memberId === memberId ? {
        ...consumer,
        additionalFoods: (consumer.additionalFoods || []).filter((_, index) => index !== foodIndex),
      } : consumer),
    } : it));
  };

  const updateAdditionalFoodQuantity = (key: string, memberId: string, foodIndex: number, quantity: number) => {
    setItems((prev) => prev.map((it) => it.key === key ? {
      ...it,
      consumers: it.consumers.map((consumer) => consumer.memberId === memberId ? {
        ...consumer,
        additionalFoods: (consumer.additionalFoods || []).map((food, index) => index === foodIndex ? { ...food, quantity: Math.max(1, Math.floor(quantity) || 1) } : food),
      } : consumer),
    } : it));
  };

  const updateAdditionalFoodPrice = (key: string, memberId: string, foodIndex: number, price: number) => {
    setItems((previous) => previous.map((item) => item.key === key ? {
      ...item,
      consumers: item.consumers.map((consumer) => consumer.memberId === memberId ? {
        ...consumer,
        additionalFoods: (consumer.additionalFoods || []).map((food, index) => (
          index === foodIndex ? { ...food, price } : food
        )),
      } : consumer),
    } : item));
  };

  const togglePayer = (memberId: string) => {
    setPayerIds((prev) => {
      if (prev.includes(memberId)) {
        if (prev.length <= 1) return prev; // at least one payer
        return prev.filter((id) => id !== memberId);
      }
      return [...prev, memberId];
    });
  };

  const handleSave = async () => {
    if (addingFoodInFlight.current) return;
    if (draftLoadError) { Alert.alert('Draft unavailable', draftLoadError); return; }
    if (saveInFlight.current || (!isEditing && !draftLoaded)) return;
    const resolvedTitle = entryType === 'electricity' ? (title.trim() || 'Electricity Bill') : title.trim();
    const titleIssue = expenseTitleIssue(title || resolvedTitle);
    if (titleIssue) {
      setTitleError(titleIssue);
      const targetY = Math.max(0, titleSectionY.current - 12);
      scrollRef.current?.scrollToPosition?.(0, targetY, true);
      scrollRef.current?.getScrollResponder?.()?.scrollTo?.({ y: targetY, animated: true });
      if (focusScrollTimer.current) clearTimeout(focusScrollTimer.current);
      focusScrollTimer.current = setTimeout(() => titleInputRef.current?.focus(), Platform.OS === 'android' ? 280 : 220);
      return;
    }
    if (periodInvalid) {
      Alert.alert('Check the bill period', 'Use YYYY-MM-DD dates and make sure the end date is not before the start date.');
      return;
    }
    if (itemIssues.length || total > 10000000) { Alert.alert('Review this expense', itemIssues[0] || 'Expense total exceeds the allowed limit.'); return; }
    if (effectiveItems.length === 0 || savedPayerIds.length === 0 || !allocationsValid || isSaving) return;
    // Re-entry guard: the async setState window lets a fast second tap through isSaving.
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    const cleanItems: ExpenseItem[] = effectiveItems.map((it: any) => ({
      ...(it.lineId ? { lineId: it.lineId } : {}),
      ...(it.payerAllocations ? { payerAllocations: it.payerAllocations } : entryType === 'electricity' && (!editingExpense || editingExpense.items[0]?.payerAllocations) ? { payerAllocations } : {}),
      ...(it.parentLineId ? { parentLineId: it.parentLineId } : {}),
      ...(it.assignedAmounts ? { assignedAmounts: it.assignedAmounts } : {}),
      foodId: it.foodId,
      name: it.name,
      basePrice: it.basePrice,
      ...(it.amountMode ? { amountMode: it.amountMode as ExpenseAmountMode } : {}),
      consumers: it.consumers,
    }));
    try {
      setIsSaving(true);
      await persistDraftNow();
      const saveOptions = {
        requestId,
        expectedRevision: editRevision.current,
        expenseDate: timestampForExpenseDay(expenseDate),
        note: note.trim(),
        guests: entryType === 'food' ? guests : [],
        utilityDetails: entryType === 'electricity' ? { periodStart, periodEnd } : undefined,
      };
      if (editingExpenseId) {
        await updateExpense(editingExpenseId, resolvedTitle, cleanItems, savedPayerIds, itemPayerMode ? 'manual' : splitMethod, total, payerAllocations, saveOptions);
      } else {
        await addExpense(resolvedTitle, cleanItems, savedPayerIds, itemPayerMode ? 'manual' : splitMethod, total, payerAllocations, saveOptions);
      }
      draftWritesEnabled.current = false;
      allowClose.current = true;
      await draftWriteQueue.current.catch(() => undefined);
      if (draftKey) await AsyncStorage.removeItem(draftKey).catch(() => undefined);
      navigation.goBack();
    } catch (error: any) {
      Alert.alert('Could not save expense', formatError(error));
    } finally { setIsSaving(false); saveInFlight.current = false; }
  };



  return (
    <View style={styles.modalOverlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Close add expense panel" />
      <PanelBackdrop progress={panelProgress} />
        <SmartBottomPanel progress={panelProgress} onClose={() => navigation.goBack()} disabled={isSaving} style={[styles.container, { marginTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View ref={searchFocus.viewport} collapsable={false} style={{flex:1}}><PanelKeyboardScrollView scrollEnabled={!catalogueTouch} panelRoot enableOnAndroid extraHeight={Platform.OS === 'android' ? 92 : 70} extraScrollHeight={Platform.OS === 'android' ? 24 : 48} keyboardOpeningTime={Platform.OS === 'android' ? 0 : 180} enableResetScrollToCoords={false} enableAutomaticScroll={!foodSearchFocused} ref={(ref: any) => { scrollRef.current = ref; }} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} onScroll={(event: any) => { scrollOffset.current = event.nativeEvent.contentOffset.y; searchFocus.onScroll(event); }} scrollEventThrottle={16} decelerationRate="normal" nestedScrollEnabled showsVerticalScrollIndicator={false}>
        <View style={styles.titleRow}><View style={{flex:1}}><Text accessibilityRole="header" style={styles.pageTitle}>{isEditing ? 'Edit expense' : 'Add expense'}</Text>{isEditing && <Text style={styles.editingSub}>Changes keep the original history entry and audit trail.</Text>}</View><AnimatedPressable onPress={() => navigation.goBack()} style={styles.closeButton} hitSlop={10} scaleTo={0.85} accessibilityRole="button" accessibilityLabel={`Close ${isEditing ? 'edit' : 'add'} expense`}><X size={18} color={themeColor("#DBE3F7")} /></AnimatedPressable></View>
        {!!draftLoadError && <Text style={{ color: themeColor("#FCA5A5"), marginBottom: 12 }}>{draftLoadError}</Text>}

        <View style={styles.entryTypeRow}>
          <AnimatedPressable style={[styles.entryType, entryType === 'food' && styles.entryTypeActive]} onPress={() => setEntryType('food')} scaleTo={0.95}><Utensils size={16} color={entryType === 'food' ? themeColor("#FFFFFF") : themeColor("#C4BCFF")} /><Text style={[styles.entryTypeText, entryType === 'food' && styles.entryTypeTextActive]}>Shared expense</Text></AnimatedPressable>
          <AnimatedPressable
            style={[styles.entryType, entryType === 'electricity' && styles.entryTypeActive, electricityLocked && styles.entryTypeLocked]}
            onPress={() => {
              if (electricityLocked) {
                Alert.alert('Locked by admin', 'The room admin has locked electricity bills in this room.');
                return;
              }
              setEntryType('electricity');
            }}
            scaleTo={0.95}
          >
            {electricityLocked ? <Lock size={16} color={themeColor("#E8C57D")} /> : <Zap size={16} color={entryType === 'electricity' ? themeColor("#FFFFFF") : themeColor("#E8C57D")} />}
            <Text style={[styles.entryTypeText, entryType === 'electricity' && styles.entryTypeTextActive]}>{electricityLocked ? 'Locked' : 'Electricity'}</Text>
          </AnimatedPressable>
        </View>

        <AnimatedPressable onPress={()=>jumpToStep(nextStep?.key||'review')} accessibilityRole="button" accessibilityLabel="Jump to next expense section" style={{minHeight:44,flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8,padding:10,marginBottom:12,borderRadius:12,backgroundColor:themeColor('#121B32')}}>
          <Text style={{color:themeColor('#B0BDD7'),fontSize:12}}>Next: {nextStep?.label||'Review & save'}</Text><Text style={{color:themeColor('#C4BCFF'),fontSize:14,fontWeight: '600'}}>{currency}{total.toFixed(2)}</Text>
        </AnimatedPressable>

        {entryType === 'food' && <View onLayout={(event) => { titleSectionY.current = event.nativeEvent.layout.y; }}><Card>
          <Text style={styles.cardTitle}>1 · Details</Text>
          <Input
            ref={titleInputRef}
            placeholder="e.g. Weekend Dinner & Snacks"
            value={title}
            maxLength={MAX_TITLE_LENGTH}
            multiline={false}
            error={titleError || undefined}
            onChangeText={(value) => { if (/[\r\n\u2028\u2029]/.test(value)) { setTitleError('Titles must be a single line.'); return; } setTitle(value); if (titleError) setTitleError(''); }}
            onFocus={(event) => scrollFocusedInputIntoView(event.target)}
          />
        </Card></View>}

        <Card>
          <View style={styles.cardHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Expense date</Text>
              <Text style={styles.cardSub}>Backdated entries stay with that day in history.</Text>
            </View>
            {draftSaveState !== 'idle' && <Text style={styles.draftStatus}>{draftSaveState === 'saving' ? 'Saving draft…' : 'Draft saved'}</Text>}
          </View>
          <AnimatedPressable style={styles.dateSelector} onPress={() => setShowDatePicker((visible) => !visible)} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Choose expense date">
            <CalendarDays size={18} color={themeColor("#C4BCFF")} />
            <View style={{ flex: 1 }}>
              <Text style={styles.dateValue}>{expenseDate.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</Text>
              <Text style={styles.dateHint}>{isSameLocalDay(expenseDate, new Date()) ? 'Today' : 'Previous date'}</Text>
            </View>
            <ChevronDown size={18} color={themeColor("#B0BDD7")} />
          </AnimatedPressable>
          {showDatePicker && (
            <View style={styles.datePickerWrap}>
              <DateTimePicker
                value={expenseDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                maximumDate={new Date()}
                minimumDate={activeSeasonStart ? new Date(activeSeasonStart) : undefined}
                onChange={handleExpenseDateChange}
                themeVariant="dark"
              />
              {Platform.OS === 'ios' && <Button title="Done" variant="outline" onPress={() => setShowDatePicker(false)} style={{ height: 36 }} />}
            </View>
          )}
        </Card>

        {entryType === 'food' && (showGuestsPanel || guests.length > 0) && <Card>
          <AnimatedPressable style={styles.cardHeaderRow} onPress={() => setShowGuestsPanel((open) => !open)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${showGuestsPanel ? 'Hide' : 'Show'} guest options`} accessibilityState={{ expanded: showGuestsPanel }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Guests (optional)</Text>
              <Text style={styles.cardSub}>{guests.length ? `${guests.length} guest${guests.length === 1 ? '' : 's'} added · charged to sponsor` : 'Collapsed by default · tap only when an outsider joined'}</Text>
            </View>
            <ChevronDown size={19} color={themeColor("#C4BCFF")} style={{ transform: [{ rotate: showGuestsPanel ? '180deg' : '0deg' }] }} />
          </AnimatedPressable>
          {showGuestsPanel && <>
          <Text style={styles.guestExplainer}>Guests exist only on this expense. Their share is charged to the selected sponsor and they never become room members.</Text>
          <View style={styles.guestAddRow}>
            <TextInput
              style={styles.guestNameInput}
              value={newGuestName}
              onChangeText={setNewGuestName}
              placeholder="Guest name"
              placeholderTextColor={themeColor("#B0BDD7")}
              maxLength={80}
              onSubmitEditing={addGuest}
              returnKeyType="done"
              onFocus={(event) => scrollFocusedInputIntoView(event.target)}
            />
            <AnimatedPressable style={[styles.addGuestButton, !newGuestName.trim() && styles.disabledButton]} disabled={!newGuestName.trim() || !newGuestSponsorId} onPress={addGuest} scaleTo={0.94}>
              <Plus size={15} color={themeColor("#FFFFFF")} />
              <Text style={styles.addGuestText}>Add</Text>
            </AnimatedPressable>
          </View>
          <Text style={styles.sponsorLabel}>Charge guest share to</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sponsorChips} keyboardShouldPersistTaps="handled">
            {activeMembers.map((member) => (
              <AnimatedPressable key={member.id} style={[styles.sponsorChip, newGuestSponsorId === member.id && styles.sponsorChipActive]} onPress={() => setNewGuestSponsorId(member.id)} scaleTo={0.94}>
                <Text style={[styles.sponsorChipText, newGuestSponsorId === member.id && styles.sponsorChipTextActive]}>{member.id === currentMember?.id ? 'You' : member.displayName}</Text>
              </AnimatedPressable>
            ))}
          </ScrollView>

          {guests.map((guest) => {
            const sponsor = activeMembers.find((member) => member.id === guest.sponsorMemberId);
            const pickerOpen = guestSponsorPickerId === guest.id;
            return (
              <View key={guest.id} style={styles.guestBlock}>
                <View style={styles.guestRow}>
                  <View style={styles.guestIcon}><UserPlus size={15} color={themeColor("#C4BCFF")} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.guestName}>Guest: {guest.name}</Text>
                    <AnimatedPressable onPress={() => setGuestSponsorPickerId(pickerOpen ? null : guest.id)} scaleTo={0.97}>
                      <Text style={styles.guestSponsorText}>Sponsored by {sponsor?.id === currentMember?.id ? 'you' : sponsor?.displayName || 'member'} · change</Text>
                    </AnimatedPressable>
                  </View>
                  <AnimatedPressable onPress={() => removeGuest(guest.id)} hitSlop={8} scaleTo={0.84} accessibilityLabel={`Remove guest ${guest.name}`}>
                    <Trash2 size={16} color={themeColor("#FCA5A5")} />
                  </AnimatedPressable>
                </View>
                {pickerOpen && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sponsorChips}>
                  {activeMembers.map((member) => (
                    <AnimatedPressable key={member.id} style={[styles.sponsorChip, guest.sponsorMemberId === member.id && styles.sponsorChipActive]} onPress={() => updateGuestSponsor(guest.id, member.id)} scaleTo={0.94}>
                      <Text style={[styles.sponsorChipText, guest.sponsorMemberId === member.id && styles.sponsorChipTextActive]}>{member.id === currentMember?.id ? 'You' : member.displayName}</Text>
                    </AnimatedPressable>
                  ))}
                </ScrollView>}
              </View>
            );
          })}
          </>}
        </Card>}

        {entryType === 'food' && <View style={styles.dishSectionHeader} onLayout={(event) => { itemsSectionY.current = event.nativeEvent.layout.y; }}>
          <View style={styles.dishHeading}><Text style={styles.sectionTitle}>2 · Items & people</Text><Text style={styles.sectionMini}>{items.length} selected · choose saved or create new</Text></View>
          <View style={styles.dishActions}>
            <AnimatedPressable
              style={[styles.compactToolButton, showGuestsPanel && styles.compactToolButtonActive]}
              onPress={() => setShowGuestsPanel((visible) => !visible)}
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel="Add or manage expense guests"
            >
              <UserPlus size={14} color={showGuestsPanel ? themeColor("#FFFFFF") : themeColor("#C4BCFF")} />
              <Text style={[styles.compactToolText, showGuestsPanel && styles.compactToolTextActive]}>{guests.length ? guests.length : 'Guest'}</Text>
            </AnimatedPressable>
            <AnimatedPressable
              style={[styles.compactToolButton, showFoodPicker && styles.compactToolButtonActive]}
              onPress={() => setShowFoodPicker((visible) => !visible)}
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel="Choose a saved item"
            >
              <Plus size={14} color={showFoodPicker ? themeColor("#FFFFFF") : themeColor("#C4BCFF")} />
              <Text style={[styles.compactToolText, showFoodPicker && styles.compactToolTextActive]}>Item</Text>
            </AnimatedPressable>
            <AnimatedPressable
              style={[styles.quickFoodButton, showQuickFood && styles.quickFoodButtonActive]}
              onPress={() => setShowQuickFood((visible) => !visible)}
              scaleTo={0.95}
              accessibilityRole="button"
              accessibilityLabel="Create a new item"
            >
              <Plus size={14} color={themeColor("#FFFFFF")} />
              <Text style={styles.quickFoodButtonText}>New item</Text>
            </AnimatedPressable>
          </View>
        </View>}

        {entryType === 'food' && showQuickFood && <Card style={styles.quickFoodCard}>
          <Text style={styles.cardTitle}>Add a shared item</Text>
          <Text style={styles.cardSub}>Save food, groceries, products, or any shared item for everyone.</Text>
          <View style={styles.quickFoodInputs}>
            <TextInput
              style={[styles.quickFoodInput, { flex: 2 }]}
              value={newFoodName}
              onChangeText={setNewFoodName}
              placeholder="Item name"
              placeholderTextColor={themeColor("#B0BDD7")}
              autoCorrect={false}
              returnKeyType="next"
              onFocus={(event) => { setPageSwipeEnabled(false); scrollFocusedInputIntoView(event.target); }}
              onBlur={() => setPageSwipeEnabled(true)}
            />
            <TextInput
              style={[styles.quickFoodInput, { flex: 1 }]}
              value={newFoodPrice}
              onChangeText={setNewFoodPrice}
              placeholder="Price"
              placeholderTextColor={themeColor("#B0BDD7")}
              keyboardType="decimal-pad"
              onFocus={(event) => { setPageSwipeEnabled(false); scrollFocusedInputIntoView(event.target); }}
              onBlur={() => setPageSwipeEnabled(true)}
            />
          </View>
          <Text style={styles.categoryLabel}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryChoices} keyboardShouldPersistTaps="always">
            {Array.from(new Set(['Food', 'Grocery', 'Household', 'Stationery', 'Gadget', ...foodCatalog.map((item) => item.category), 'Custom'])).map((category) => (
              <AnimatedPressable key={category} style={[styles.categoryChoice, categoryChoice === category && styles.categoryChoiceActive]} onPress={() => setCategoryChoice(category)} scaleTo={0.94}>
                <Text style={[styles.categoryChoiceText, categoryChoice === category && styles.categoryChoiceTextActive]}>{category}</Text>
              </AnimatedPressable>
            ))}
          </ScrollView>
          {categoryChoice === 'Custom' &&
          <TextInput
            style={[styles.quickFoodInput, { marginBottom: 10 }]}
            value={newFoodCategory}
            onChangeText={setNewFoodCategory}
            placeholder="Category, e.g. Grocery, Household"
            placeholderTextColor={themeColor("#B0BDD7")}
            autoCorrect={false}
            onFocus={(event) => { setPageSwipeEnabled(false); scrollFocusedInputIntoView(event.target); }}
            onBlur={() => setPageSwipeEnabled(true)}
          />}
          <Button
            title={isAddingFood ? 'Adding item...' : 'Add and select item'}
            onPress={addFoodToCatalogAndExpense}
            disabled={!newFoodName.trim() || isAddingFood}
            icon={<Plus size={16} color={themeColor("#FFFFFF")} />}
          />
        </Card>}

        {entryType === 'food' && showFoodPicker && <Card style={styles.inlineFoodPicker}>
          <Text style={styles.cardTitle}>Choose items</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
            {['All', ...Array.from(new Set(availableFoods.map(food => food.category)))].map(category => <AnimatedPressable key={category} onPress={() => setCatalogCategory(category)} accessibilityRole="button" accessibilityState={{ selected: catalogCategory === category }} style={[styles.categoryChoice, { minHeight: 44 }, catalogCategory === category && styles.categoryChoiceActive]}><Text style={[styles.categoryChoiceText, catalogCategory === category && styles.categoryChoiceTextActive]}>{category}</Text></AnimatedPressable>)}
          </ScrollView>
          <Text style={styles.cardSub}>Choose items, then adjust people and payments inside each item.</Text>
          {smartPickFoods.length > 0 && <View style={styles.smartPickBlock}>
            <View style={styles.smartPickHeader}>
              <History size={15} color={themeColor("#C4BCFF")} />
              <View style={{ flex: 1 }}>
                <Text style={styles.smartPickTitle}>Suggested items</Text>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.smartPickScroll} keyboardShouldPersistTaps="handled">
              {smartPickFoods.map((food) => {
                const count=copies.get(food.id)?.length||0;
                const selected=count>0;
                return <AnimatedPressable
                  key={`smart-${food.id}`}
                  style={[styles.smartPick, selected && styles.smartPickSelected]}
                  disabled={items.length>=MAX_LINES} onPress={() => addMasterFood(food)}
                  scaleTo={0.95}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Add ${food.name} smart pick`}
                >
                  <View style={styles.smartPickTopLine}>
                    <Text numberOfLines={1} style={[styles.smartPickName, selected && styles.smartPickNameSelected]}>{food.name}</Text>
                    {selected&&<Text style={styles.smartPickNameSelected}>×{count}</Text>}<Plus size={14} color={themeColor("#8FBEFF")} />
                  </View>
                  <Text numberOfLines={1} style={styles.smartPickMeta}>{food.category} · {currency}{food.defaultPrice ?? 0}</Text>
                </AnimatedPressable>;
              })}
            </ScrollView>
          </View>}
          <View ref={searchFocus.anchor} collapsable={false} style={styles.foodSearchRow}>
            <Search size={16} color={themeColor("#B0BDD7")} />
            <TextInput
              style={styles.foodSearchInput}
              value={foodQuery}
              onChangeText={setFoodQuery}
              placeholder="Search items or categories"
              placeholderTextColor={themeColor("#B0BDD7")}
              autoCorrect={false}
              onFocus={() => { setPageSwipeEnabled(false); setFoodSearchFocused(true); searchFocus.onFocus(); }}
              onBlur={() => { setPageSwipeEnabled(true); setFoodSearchFocused(false); searchFocus.onBlur(); }}
            />
            {!!foodQuery && <AnimatedPressable onPress={() => setFoodQuery('')} hitSlop={10} scaleTo={0.85}><X size={16} color={themeColor("#B0BDD7")} /></AnimatedPressable>}
          </View>
          {foodCatalog.some((food) => lockedCategories.includes(food.category)) && (
            <Text style={styles.lockedNote}>Some categories are locked by the admin — those foods are hidden.</Text>
          )}
          <PanelScrollView onTouchStart={() => setCatalogueTouch(true)} onTouchEnd={() => setCatalogueTouch(false)} onTouchCancel={() => setCatalogueTouch(false)} style={styles.catalogResultList} nestedScrollEnabled preventPanelCollapse keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
              {filteredFoods.slice(0,catalogLimit).map((food) => {
                const count=copies.get(food.id)?.length||0;
                const selected=count>0;
                return <View key={food.id} style={[styles.inlineFoodRow,selected&&styles.inlineFoodRowSelected]}>
                  <AnimatedPressable style={{flex:1,minHeight:44,justifyContent:'center'}} disabled={items.length>=MAX_LINES} onPress={()=>addMasterFood(food)} accessibilityRole="button" accessibilityLabel={'Add '+food.name}>
                    <Text numberOfLines={2} style={styles.inlineFoodName}>{food.name}</Text>
                    <Text numberOfLines={1} style={styles.inlineFoodMeta}>{food.category} · {food.defaultPrice?currency+food.defaultPrice:'Variable'}</Text>
                  </AnimatedPressable>
                  <LineStepper name={food.name} count={count} full={items.length>=MAX_LINES} onAdd={()=>addMasterFood(food)} onRemove={()=>setItems(prev=>removeLatest(prev,food.id))}/>
                </View>;
              })}
              {filteredFoods.length>catalogLimit && <Button title="Show more items" variant="outline" onPress={()=>setCatalogLimit(n=>n+16)}/>}
          </PanelScrollView>
          {foodCatalog.length > 0 && availableFoods.length === 0 && <Text style={styles.lockedText}>Admin locked this category — no foods available.</Text>}
          {availableFoods.length > 0 && filteredFoods.length === 0 && <Text style={styles.emptyText}>No foods match your search.</Text>}
          {!foodCatalog.length && <Text style={styles.emptyText}>No shared items saved yet. Use New to add the first one.</Text>}
        </Card>}

        {entryType === 'electricity' ? <Card>{electricityLocked && <Text style={styles.lockedNote}>Electricity bills are locked by the room admin.</Text>}<Text style={styles.cardTitle}>Electricity bill</Text><Text style={styles.cardSub}>{editingExpense?.isUtility && !editingExpense.utilitySettlementVersion ? 'Legacy analytics-only bill; editing does not create new debt.' : 'Choose whose bill this is. Contributions and unpaid shares settle through Payments.'}</Text><View style={styles.electricityRow}><View style={{ flex: 1 }}><Input label="Units used" keyboardType="decimal-pad" value={electricityUnits} onChangeText={setElectricityUnits} placeholder="e.g. 180" /></View><View style={{ flex: 1 }}><Input label="Rate per unit" keyboardType="decimal-pad" value={ratePerUnit} onChangeText={setRatePerUnit} placeholder="12" /></View></View><Input label="Period from (YYYY-MM-DD)" value={periodStart} onChangeText={setPeriodStart} /><Input label="Period to (YYYY-MM-DD)" value={periodEnd} onChangeText={setPeriodEnd} /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <AnimatedPressable onPress={() => setElectricityMemberIds(activeMembers.map(m => m.id))} style={styles.categoryChoice}><Text style={styles.categoryChoiceText}>All members</Text></AnimatedPressable>
            {activeMembers.map(m => <AnimatedPressable key={m.id} onPress={() => setElectricityMemberIds(electricityMembers.some(v => v.id === m.id) ? electricityMembers.filter(v => v.id !== m.id).map(v => v.id) : [...electricityMembers.map(v => v.id), m.id])} style={[styles.categoryChoice, electricityMembers.some(v => v.id === m.id) && styles.categoryChoiceActive]}><Text style={styles.categoryChoiceText}>{m.displayName}</Text></AnimatedPressable>)}
          </View><Text style={styles.utilityTotal}>Total {currency}{electricityTotal.toFixed(2)} split between {electricityMembers.length} active members</Text></Card> : items.length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>No items added yet. Tap "Add item" to pick from the catalog.</Text>
          </Card>
        ) : (
          <>
          {!itemPayerMode && <Button title="Set payers for each item" variant="outline" onPress={()=>{setItems(prev=>prev.map(i=>({...i,payerAllocations:[]})));setCorrectItemPayers(true);}}/>}
          {displayItems.map((item, index) => (
            <FadeInView key={item.key} delay={Math.min(index,3)*30} duration={180}>
              {(index === 0 || foodCatalog.find(f => f.id === item.foodId)?.category !== foodCatalog.find(f => f.id === displayItems[index - 1].foodId)?.category) && <Text style={{ color: themeColor("#C4BCFF"), fontSize: 13, fontWeight: '600', marginTop: 8, marginBottom: 10 }}>{foodCatalog.find(f => f.id === item.foodId)?.category || 'Other items'}</Text>}
              <ItemAdvancedPanel copyNumber={copyNumberFor(item)} payerContent={itemPayerMode && <ItemPayers replaceDefault={!isEditing && item.payerAllocations === undefined} name={item.name} total={calculateItemTotal(item)} currency={currency} members={members} allocations={effectiveItems[items.indexOf(item)]?.payerAllocations || []} onFocus={scrollFocusedInputIntoView} onChange={(payerAllocations,equalItemFunding)=>setItems(prev=>prev.map(v=>v.key===item.key?{...v,payerAllocations,equalItemFunding}:v))}/>} item={effectiveItems[items.indexOf(item)] || item} currency={currency} names={Object.fromEntries(expenseParticipants.map(m=>[m.id,m.displayName]))} onFocus={scrollFocusedInputIntoView} onChange={updated=>setItems(prev=>prev.map(v=>v.key===item.key?{...updated,payerAllocations:v.payerAllocations,equalItemFunding:v.equalItemFunding,key:item.key}:v))}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
                  <AnimatedPressable style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => setItems(prev => prev.map(v => v.key === item.key ? { ...v, assignedAmounts: undefined, consumers: [...activeMembers.map(m => v.consumers.find(c => c.memberId === m.id) || { memberId: m.id, extraAmount: 0 }), ...v.consumers.filter(c => guests.some(g => g.id === c.memberId))] } : v))}><Text style={{ color: themeColor("#C4BCFF") }}>All members</Text></AnimatedPressable>
                  {!!item.assignedAmounts && <AnimatedPressable style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => setItems(prev => prev.map(v => v.key === item.key ? { ...v, assignedAmounts: undefined } : v))}><Text style={{ color: themeColor("#E8C57D") }}>Reset adjusted shares</Text></AnimatedPressable>}
              </View>

              <DishCard
                copyNumber={copyNumberFor(item)}
                item={item}
                members={expenseParticipants}
                currency={currency}
                onRemove={() => handleRemoveDish(item.key)}
                onBasePrice={(p) => updateBasePrice(item.key, p)}
                onAmountMode={(mode) => updateAmountMode(item.key, mode)}
                onInputFocus={scrollFocusedInputIntoView}
                onToggleConsumer={(memberId) => toggleConsumer(item.key, memberId)}
                onActualPrice={(memberId, price) => updateActualPrice(item.key, memberId, price)}
                onExtraAmount={(memberId, amount) => updateExtra(item.key, memberId, amount)}
                onQuantity={(memberId, quantity) => updateQuantity(item.key, memberId, quantity)}
                onOverride={(memberId) => picker.current?.open(item.key,memberId)}
                onRemoveAdditionalFood={(memberId, foodIndex) => removeAdditionalFood(item.key, memberId, foodIndex)}
                onAdditionalFoodQuantity={(memberId, foodIndex, quantity) => updateAdditionalFoodQuantity(item.key, memberId, foodIndex, quantity)}
                onAdditionalFoodPrice={(memberId, foodIndex, price) => updateAdditionalFoodPrice(item.key, memberId, foodIndex, price)}
              />
              </ItemAdvancedPanel>
            </FadeInView>
          ))}</>
        )}

        {entryType === 'electricity' && <>
        <Card onLayout={(event) => { contributionsSectionY.current = event.nativeEvent.layout.y; }}>
          <Text style={styles.cardTitle}>3 · Contributions</Text>
          {itemPayerMode ? <Text style={styles.cardSub}>Totals from the item payments above. Each item’s consumers owe only that item’s payers; reciprocal debts are offset.</Text> : <>
          <Text style={styles.cardSub}>{entryType === 'electricity' ? 'Recorded for history and analytics; payer selection still appears in the expense log.' : 'Select one or more payers. Defaults to you.'}</Text>
          <AnimatedPressable style={styles.payerSelector} onPress={() => setShowPayers(!showPayers)} scaleTo={0.98}>
            <View style={styles.payerChips}>
              {payerIds.length === 0 ? (
                <Text style={styles.payerPlaceholder}>Select payers…</Text>
              ) : (
                payerIds.map((id) => {
                  const m = members.find((x) => x.id === id);
                  return (
                    <View key={id} style={styles.payerChip}>
                      <Text style={styles.payerChipText}>{m?.displayName || 'Member'}</Text>
                    </View>
                  );
                })
              )}
            </View>
            <ChevronDown size={18} color={themeColor("#B0BDD7")} />
          </AnimatedPressable>

          {showPayers && (
            <View style={styles.payerList}>
              {activeMembers.map((m) => {
                const isSel = payerIds.includes(m.id);
                return (
                  <AnimatedPressable key={m.id} style={styles.payerRow} onPress={() => togglePayer(m.id)} scaleTo={0.97}>
                    <View style={[styles.checkbox, isSel && styles.checkboxActive]}>
                      {isSel && <Check size={12} color={themeColor("#FFFFFF")} />}
                    </View>
                    <Text style={styles.payerName}>{m.displayName}</Text>
                  </AnimatedPressable>
                );
              })}
            </View>
          )}
          <Text style={[styles.cardSub, { marginTop: 12 }]}>How was the total actually paid?</Text>
          <View style={styles.splitRow}>
            {([ { key: 'equal', label: 'Equal' }, { key: 'auto-remaining', label: 'Fixed + rest' }, { key: 'manual', label: 'Exact amounts' } ] as const).map((option) => (
              <AnimatedPressable
                key={option.key}
                style={[styles.splitChip, splitMethod === option.key && styles.splitChipActive, option.key === 'auto-remaining' && payerIds.length < 2 && styles.disabledButton]}
                disabled={option.key === 'auto-remaining' && payerIds.length < 2}
                onPress={() => {
                  setSplitMethod(option.key);
                  if (option.key === 'manual') {
                    setManuallyEditedPayers([]);
                    const equalAllocations = calculatePayerAllocations(total, payerIds, 'equal');
                    setManualAllocations(Object.fromEntries(equalAllocations.map((allocation) => [allocation.memberId, allocation.amount])));
                    setAllocationInputs(Object.fromEntries(equalAllocations.map((allocation) => [allocation.memberId, allocation.amount.toString()])));
                  } else if (option.key === 'auto-remaining' && payerIds[0]) {
                    setManuallyEditedPayers([payerIds[0]]);
                    const fixedAmount = manualAllocations[payerIds[0]] ?? calculatePayerAllocations(total, payerIds, 'equal')[0]?.amount ?? 0;
                    setManualAllocations({ [payerIds[0]]: fixedAmount });
                    setAllocationInputs({ [payerIds[0]]: fixedAmount.toString() });
                  }
                }}
                scaleTo={0.93}
              ><Text style={[styles.splitText, splitMethod === option.key && styles.splitTextActive]}>{option.label}</Text></AnimatedPressable>
            ))}
          </View>
          <Text style={styles.splitHelp}>{splitMethod === 'equal' ? 'Divides the total equally between all selected payers.' : splitMethod === 'auto-remaining' ? 'Enter what the first payer paid; the exact remainder is shared across the other selected payers.' : 'Enter the exact contribution from every payer. The amounts must equal the expense total.'}</Text>
          {splitMethod === 'auto-remaining' && payerIds[0] && (() => {
            const member = members.find((item) => item.id === payerIds[0]);
            return <View style={styles.manualRow}><Text style={styles.manualName} numberOfLines={1}>{member?.displayName || 'First payer'} fixed amount</Text><View style={styles.manualInputWrap}><Text style={styles.currencyPrefix}>{currency}</Text><TextInput style={styles.manualInput} value={allocationInputs[payerIds[0]] ?? ''} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={themeColor("#B0BDD7")} onChangeText={(value) => setFixedPayerAmount(payerIds[0], value)} onFocus={(event) => { setPageSwipeEnabled(false); scrollFocusedInputIntoView(event.target); }} onBlur={() => commitPayerAmount(payerIds[0])} /></View></View>;
          })()}
          {splitMethod === 'auto-remaining' && payerAllocations.slice(1).map((allocation) => <View style={styles.autoRemainderRow} key={allocation.memberId}><Text style={styles.autoRemainderName}>{members.find((member) => member.id === allocation.memberId)?.displayName || 'Member'} gets remainder</Text><Text style={styles.autoRemainderAmount}>{currency}{allocation.amount.toFixed(2)}</Text></View>)}
          {splitMethod === 'manual' && payerIds.map((id) => {
            const member = members.find((item) => item.id === id);
            return <View style={styles.manualRow} key={id}><Text style={styles.manualName} numberOfLines={1}>{member?.displayName || 'Member'}</Text><View style={styles.manualInputWrap}><Text style={styles.currencyPrefix}>{currency}</Text><TextInput style={styles.manualInput} value={allocationInputs[id] ?? ''} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={themeColor("#B0BDD7")} onChangeText={(value) => setManualPayerAmount(id, value)} onFocus={(event) => { setPageSwipeEnabled(false); scrollFocusedInputIntoView(event.target); }} onBlur={() => commitPayerAmount(id)} /></View></View>;
          })}
          {splitMethod !== 'equal' && <Text style={[styles.allocationHint, !allocationsValid && styles.allocationError]}>Allocated {currency}{allocatedTotal.toFixed(2)} of {currency}{total.toFixed(2)}</Text>}
          </>}
          {contributionPreview.length > 0 && <View style={styles.contributionPreview}>
            <View style={styles.contributionPreviewHeader}>
              <Text style={styles.contributionPreviewTitle}>How this settles</Text>
              <Text style={styles.contributionPreviewTotal}>{currency}{total.toFixed(2)} total</Text>
            </View>
            <Text style={styles.contributionPreviewHelp}>{itemPayerMode ? 'Overall paid and consumed totals. Debts stay between the people involved in each item.' : 'Legacy expense-wide contributions. Use item payers above to record the actual payment ownership.'}</Text>
            {contributionPreview.map((entry) => {
              const member = members.find((item) => item.id === entry.memberId);
              const label = entry.difference > 0.009 ? `Surplus for others · ${currency}${entry.difference.toFixed(2)}` : entry.difference < -0.009 ? `Still owed · ${currency}${Math.abs(entry.difference).toFixed(2)}` : 'Own share covered';
              return <View style={styles.contributionPreviewRow} key={entry.memberId}>
                <View style={styles.contributionPreviewIdentity}>
                  <Text style={styles.contributionPreviewName} numberOfLines={1}>{member?.displayName || 'Member'}</Text>
                  <Text style={styles.contributionPreviewMeta}>Own share {currency}{entry.ownShare.toFixed(2)} · Paid {currency}{entry.amount.toFixed(2)}</Text>
                </View>
                <Text style={[styles.contributionPreviewDelta, entry.difference > 0.009 ? styles.contributionPreviewPositive : entry.difference < -0.009 ? styles.contributionPreviewNegative : styles.contributionPreviewNeutral]}>{label}</Text>
              </View>;
            })}
          </View>}
        </Card>

        </>}

        <Card>
          <AnimatedPressable onPress={() => setShowAdvanced(open => !open)} style={styles.cardHeaderRow} accessibilityRole="button" accessibilityState={{ expanded: showAdvanced }}>
            <View style={{ flex: 1 }}><Text style={styles.cardTitle}>Notes & details</Text><Text style={styles.cardSub}>{note ? 'Note added · visible in history' : 'Optional · add context for your roommates'}</Text></View>
            <ChevronDown size={18} color={themeColor("#C4BCFF")} />
          </AnimatedPressable>
          {showAdvanced && <Input label={`Expense note · ${note.length}/500`} value={note} onChangeText={setNote} placeholder="e.g. Dinner after the match, delivery included" multiline maxLength={500} onFocus={event => scrollFocusedInputIntoView(event.target)} />}
        </Card>

        <Card style={styles.totalCard} onLayout={(event) => { reviewSectionY.current = event.nativeEvent.layout.y; }}>
          <ExpenseReview items={effectiveItems} guests={guests} allocations={payerAllocations} members={members} currency={currency} isUtility={!!editingExpense?.isUtility && !editingExpense.utilitySettlementVersion} />
          {itemIssues.slice(0, 3).map(issue => <Text key={issue} style={{ color: themeColor("#FCA5A5"), fontSize: 13, lineHeight: 19, marginBottom: 8 }}>{issue}</Text>)}
          {!allocationsValid && <Text style={{ color: themeColor("#E8C57D"), fontSize: 13, lineHeight: 19, marginBottom: 10 }}>{fundingIssue || 'Payments must match the item total. Your entered amounts have been kept.'}</Text>}
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Expense</Text>
            <Text style={styles.totalValue}>{currency}{total.toFixed(2)}</Text>
          </View>
          <Button
            title={titleMissing ? 'Add a title to save' : `${isEditing ? 'Update' : 'Save'} Expense of ${currency}${total.toFixed(2)}`}
            disabled={saveDisabled}
            onPress={() => void handleSave()}
            icon={entryType === 'electricity' ? <Zap size={16} color={themeColor("#E8C57D")} /> : <Utensils size={16} color={themeColor("#FFFFFF")} />}
            accessibilityLabel={isEditing ? 'Update expense' : 'Save expense'}
            style={titleMissing && !saveDisabled ? styles.saveNeedsTitle : undefined}
          />
        </Card>
      </PanelKeyboardScrollView></View>

      <PersonPicker ref={picker} items={items} setItems={setItems} foodCatalog={availableFoods} currency={currency}/>
      </SmartBottomPanel>
    </View>
  );
};

type PickerHandle = {open:(lineKey:string,memberId:string)=>void};
type PickerProps = {
  items:DraftItem[];
  setItems:React.Dispatch<React.SetStateAction<DraftItem[]>>;
  foodCatalog:FoodCatalogItem[];
  currency:string;
};

// Opening a per-person picker must not rerender the entire expense and its review.
const PersonPicker = React.memo(React.forwardRef<PickerHandle,PickerProps>(function PersonPicker(
  {items,setItems,foodCatalog,currency},ref
){
  const [target,setTarget]=useState<{lineKey:string;memberId:string}|null>(null);
  React.useImperativeHandle(ref,()=>({open:(lineKey,memberId)=>setTarget({lineKey,memberId})}),[]);
  if(!target)return null;
  const {lineKey,memberId}=target;
  const initial=items.find(i=>i.key===lineKey)?.consumers.find(c=>c.memberId===memberId)?.additionalFoods||[];
  const confirm=(picks:FoodPick[],all:boolean)=>{
    setItems(prev=>prev.map(item=>{
      if(item.key!==lineKey)return item;
      const ids=all?item.consumers.map(c=>c.memberId):[memberId];
      return {...item,consumers:applyPickerFoods(item.consumers,ids,initial,picks)};
    }));
    setTarget(null);
  };
  return <FoodSearchModal visible mode="person" currency={currency} foodCatalog={foodCatalog}
    initialPicks={initial} onConfirm={confirm} onPick={pick=>confirm([pick],false)} onClose={()=>setTarget(null)}/>;
}));

interface DishCardProps {
  copyNumber?: number;
  item: DraftItem;
  members: ExpenseParticipant[];
  currency: string;
  onRemove: () => void;
  onBasePrice: (price: number) => void;
  onAmountMode: (mode: ExpenseAmountMode) => void;
  onInputFocus: (target?: any) => void;
  onToggleConsumer: (memberId: string) => void;
  onActualPrice: (memberId: string, price: number | null) => void;
  onExtraAmount: (memberId: string, amount: number) => void;
  onQuantity: (memberId: string, quantity: number) => void;
  onOverride: (memberId: string) => void;
  onRemoveAdditionalFood: (memberId: string, foodIndex: number) => void;
  onAdditionalFoodQuantity: (memberId: string, foodIndex: number, quantity: number) => void;
  onAdditionalFoodPrice: (memberId: string, foodIndex: number, price: number) => void;
}

const DishCard: React.FC<DishCardProps> = ({
  copyNumber,
  item,
  members,
  currency,
  onRemove,
  onBasePrice,
  onAmountMode,
  onInputFocus,
  onToggleConsumer,
  onActualPrice,
  onExtraAmount,
  onQuantity,
  onOverride,
  onRemoveAdditionalFood,
  onAdditionalFoodQuantity,
  onAdditionalFoodPrice,
}) => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const selectedIds = item.consumers.map((c) => c.memberId);
  const [showAdjustments, setShowAdjustments] = useState(false);
  const navigation = useNavigation<any>();
  const setPageSwipeEnabled = (enabled: boolean) => {
    navigation.getParent?.()?.getParent?.()?.setOptions?.({ swipeEnabled: enabled });
  };

  return (
    <Card style={styles.dishCard}>
      <View style={styles.dishHeader}>
        <Text style={styles.dishName} numberOfLines={1}>
          {item.name}{copyNumber ? ` · ${copyNumber}` : ''}
        </Text>
        <View style={styles.priceInputWrap}>
          <Text style={styles.currencyPrefix}>{currency}</Text>
          <MoneyField
            style={styles.priceInput}
            accessibilityLabel={`Price for ${item.name}`}
            amount={item.basePrice}
            onAmountChange={onBasePrice}
            onFocus={(event) => { setPageSwipeEnabled(false); onInputFocus(event.target); }}
            onBlur={() => setPageSwipeEnabled(true)}
          />
        </View>
        <AnimatedPressable onPress={onRemove} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} scaleTo={0.8}>
          <Trash2 size={16} color={themeColor("#EF4444")} />
        </AnimatedPressable>
      </View>

      <Text style={styles.amountModeLabel}>How should this item amount be used?</Text>
      <View style={styles.amountModeRow}>
        {([
          { key: 'per-person', label: 'Per person', hint: 'amount × people' },
          { key: 'split-total', label: 'Split item total', hint: 'amount ÷ people' },
        ] as const).map((option) => {
          const selected = (item.amountMode || 'per-person') === option.key;
          return (
            <AnimatedPressable key={option.key} style={[styles.amountModeOption, selected && styles.amountModeOptionActive]} onPress={() => onAmountMode(option.key)} scaleTo={0.95}>
              <View style={[styles.modeCheck, selected && styles.modeCheckActive]}>{selected && <Check size={10} color={themeColor("#FFFFFF")} />}</View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.amountModeTitle, selected && styles.amountModeTitleActive]}>{option.label}</Text>
                <Text style={styles.amountModeHint}>{option.hint}</Text>
              </View>
            </AnimatedPressable>
          );
        })}
      </View>
      {item.amountMode === 'split-total' && <Text style={styles.splitTotalNote}>{currency}{item.basePrice.toFixed(2)} is charged once and divided exactly across {item.consumers.length || 0} selected people.</Text>}

      <Text style={styles.plateLabel}>Who ate this?</Text>
      <View style={styles.plateGrid}>
        {members.map((m) => {
          const selected = selectedIds.includes(m.id);
          const isHome = m.homeMode === true;
          return (
            <AnimatedPressable
              key={m.id}
              style={[styles.plate, selected && styles.plateActive]}
              onPress={() => onToggleConsumer(m.id)}
              scaleTo={0.9}
            >
              <View>
                <Avatar size={38} uri={m.avatarUrl} name={m.displayName} />
                {selected && (
                  <View style={styles.plateCheck}>
                    <Check size={10} color={themeColor("#FFFFFF")} />
                  </View>
                )}
              </View>
              <Text style={[styles.plateName, selected && styles.plateNameActive]} numberOfLines={1}>
                {m.displayName}
              </Text>
              {m.isGuest && (
                <View style={styles.guestBadge}>
                  <UserPlus size={9} color={themeColor("#C4BCFF")} />
                  <Text style={styles.guestBadgeText}>guest</Text>
                </View>
              )}
              {isHome && (
                <View style={styles.homeBadge}>
                  <Home size={9} color={themeColor("#E8C57D")} />
                  <Text style={styles.homeBadgeText}>home</Text>
                </View>
              )}
            </AnimatedPressable>
          );
        })}
      </View>

      {item.consumers.length > 0 && <AnimatedPressable style={styles.adjustmentsToggle} onPress={() => setShowAdjustments((open) => !open)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${showAdjustments ? 'Hide' : 'Show'} individual amount controls`} accessibilityState={{ expanded: showAdjustments }}>
        <View style={{ flex: 1 }}><Text style={styles.adjustmentsTitle}>Individual amounts & extra items</Text><Text style={styles.adjustmentsSub}>{showAdjustments ? 'Hide detailed controls' : `${item.consumers.length} people selected · open only if someone had a different amount`}</Text></View>
        <ChevronDown size={17} color={themeColor("#C4BCFF")} style={{ transform: [{ rotate: showAdjustments ? '180deg' : '0deg' }] }} />
      </AnimatedPressable>}

      {item.consumers.length > 0 && showAdjustments && (
        <View style={styles.selectedDetails}>
          <Text style={styles.selectedLabel}>{item.amountMode === 'split-total' ? 'Shared portions, extras & added items' : 'Per-person amount, quantity & added items'}</Text>
          {item.consumers.map((c) => {
            const m = members.find((x) => x.id === c.memberId);
            return (
              <View key={c.memberId} style={styles.personBlock}>
                <View style={styles.personRow}>
                  <Avatar size={26} uri={m?.avatarUrl} name={m?.displayName} />
                  <Text style={styles.personName} numberOfLines={1}>{m?.displayName || 'Member'}</Text>
                  <View style={styles.personAmounts}>
                    {item.amountMode !== 'split-total' && <View style={styles.extraWrap}>
                      <Text style={styles.extraPrefix}>Actual {currency}</Text>
                      <MoneyField style={styles.extraInput} accessibilityLabel={`Primary price for ${m?.displayName || 'member'}`} placeholder={item.basePrice ? String(item.basePrice) : '0'} placeholderTextColor={themeColor("#B0BDD7")} amount={c.overrideFood?.price} onAmountChange={value => onActualPrice(c.memberId, value)} onClear={() => onActualPrice(c.memberId, null)} onFocus={(event) => { setPageSwipeEnabled(false); onInputFocus(event.target); }} onBlur={() => setPageSwipeEnabled(true)} />
                    </View>}
                    <View style={styles.extraWrap}>
                      <Text style={styles.extraPrefix}>Extra {currency}</Text>
                      <MoneyField style={styles.extraInput} accessibilityLabel={`Extra amount for ${m?.displayName || 'member'}`} placeholder="0" placeholderTextColor={themeColor("#B0BDD7")} amount={c.extraAmount} onAmountChange={value => onExtraAmount(c.memberId, value)} onFocus={(event) => { setPageSwipeEnabled(false); onInputFocus(event.target); }} onBlur={() => setPageSwipeEnabled(true)} />
                    </View>
                  </View>
                </View>
                <View style={styles.personFoodRow}>
                  <Text style={styles.personFoodLabel} numberOfLines={1}>{item.amountMode === 'split-total' ? `${item.name} · shared portion` : `${item.name} ${currency}${c.overrideFood?.price ?? item.basePrice}`}</Text>
                  <AnimatedPressable style={styles.addPersonFood} onPress={() => onOverride(c.memberId)} scaleTo={0.92}><Plus size={14} color={themeColor("#C4BCFF")} /><Text style={styles.addPersonFoodText}>Add item</Text></AnimatedPressable>
                </View>
                {(c.additionalFoods || []).map((food, foodIndex) => <View key={`${food.foodId || food.name}_${foodIndex}`} style={styles.additionalFoodRow}><Text style={styles.additionalFoodText} numberOfLines={1}>{food.name}</Text><View style={styles.additionalPriceWrap}><Text style={styles.currencyPrefix}>{currency}</Text><MoneyField style={styles.additionalPriceInput} accessibilityLabel={`Price for additional ${food.name}`} amount={food.price} placeholder="0" placeholderTextColor={themeColor("#B0BDD7")} onAmountChange={value => onAdditionalFoodPrice(c.memberId, foodIndex, value)} onFocus={(event) => { setPageSwipeEnabled(false); onInputFocus(event.target); }} onBlur={() => setPageSwipeEnabled(true)} /></View><View style={styles.childQuantityWrap}><AnimatedPressable style={styles.childQuantityButton} onPress={() => onAdditionalFoodQuantity(c.memberId, foodIndex, Math.max(1, (food.quantity || 1) - 1))} disabled={(food.quantity || 1) <= 1} scaleTo={0.84}><Minus size={14} color={(food.quantity || 1) <= 1 ? themeColor("#B0BDD7") : themeColor("#DBE3F7")} /></AnimatedPressable><Text style={styles.childQuantityValue}>x{food.quantity || 1}</Text><AnimatedPressable style={styles.childQuantityButton} onPress={() => onAdditionalFoodQuantity(c.memberId, foodIndex, (food.quantity || 1) + 1)} scaleTo={0.84}><Plus size={14} color={themeColor("#DBE3F7")} /></AnimatedPressable></View><AnimatedPressable onPress={() => onRemoveAdditionalFood(c.memberId, foodIndex)} hitSlop={8} scaleTo={0.82}><X size={15} color={themeColor("#FCA5A5")} /></AnimatedPressable></View>)}
                {item.amountMode !== 'split-total' && <View style={styles.quantityRow}>
                  <Text style={styles.quantityLabel}>Quantity</Text>
                  <AnimatedPressable style={styles.quantityButton} onPress={() => onQuantity(c.memberId, Math.max(1, (c.quantity || 1) - 1))} disabled={(c.quantity || 1) <= 1} scaleTo={0.85}><Minus size={16} color={(c.quantity || 1) <= 1 ? themeColor("#B0BDD7") : themeColor("#DBE3F7")} /></AnimatedPressable>
                  <Text style={styles.quantityValue}>x{c.quantity || 1}</Text>
                  <AnimatedPressable style={styles.quantityButton} onPress={() => onQuantity(c.memberId, (c.quantity || 1) + 1)} scaleTo={0.85}><Plus size={16} color={themeColor("#DBE3F7")} /></AnimatedPressable>
                </View>}
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
};

const baseStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  container: {
    flex: 1,
    maxHeight: '96%',
    backgroundColor: '#080D1C',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: '#293A5C',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  progressCard: { marginBottom: 12, padding: 12, borderRadius: 10, backgroundColor: '#121B32', borderWidth: 1, borderColor: 'rgba(196,188,255,0.18)' },
  progressHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  progressEyebrow: { color: '#C4BCFF', fontSize: 9, fontWeight: '700', letterSpacing: 0.9 },
  progressTitle: { color: '#F5F7FF', fontSize: 14, lineHeight: 19, fontWeight: '600', marginTop: 2 },
  progressTotal: { alignItems: 'flex-end' },
  progressTotalLabel: { color: '#9BAAC8', fontSize: 9, fontWeight: '700' },
  progressTotalValue: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', marginTop: 1 },
  progressRail: { flexDirection:'row',flexWrap:'wrap', gap: 6, paddingVertical: 8 },
  progressStep: { flexBasis:'47%',flexGrow:1,minWidth:0,minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 7, borderRadius: 11, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C' },
  progressStepReady: { backgroundColor: 'rgba(116,214,163,0.1)', borderColor: 'rgba(116,214,163,0.35)' },
  progressDot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1B2743' },
  progressDotReady: { backgroundColor: '#2E8C62' },
  progressNumber: { color: '#B0BDD7', fontSize: 10, fontWeight: '700' },
  progressLabel: { flex:1,minWidth:0,color: '#B0BDD7', fontSize: 11, fontWeight: '600' },
  progressLabelReady: { color: '#DBE3F7' },
  progressHint: { color: '#9BAAC8', fontSize: 10, lineHeight: 14 },
  pageTitle: {
    color: '#F5F7FF',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 0,
  },
  editingSub: { color: '#B0BDD7', fontSize: 10, marginTop: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  closeButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: '#121B32', borderWidth: 1, borderColor: '#293A5C' },
  entryTypeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  entryType: { flex: 1, minHeight: 44, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: '#293A5C', backgroundColor: '#121B32' },
  entryTypeActive: { backgroundColor: '#1B2743', borderColor: '#A89AFF' },
  entryTypeText: { color: '#C4BCFF', fontSize: 12, fontWeight: '700' },
  entryTypeTextActive: { color: '#FFFFFF' },
  entryTypeLocked: { opacity: 0.45, borderColor: '#E8C57D' },
  lockedNote: { color: '#E8C57D', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  lockedText: { color: '#E8C57D', fontSize: 13, fontStyle: 'italic', marginTop: 8 },
  electricityRow: { flexDirection: 'row', gap: 10 },
  utilityTotal: { color: '#E8C57D', fontWeight: '700', fontSize: 13, marginTop: 4 },
  inlineFoodPicker: { marginTop: -2 },
  smartPickBlock: { marginTop: 16, marginBottom: 4 },
  smartPickHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  smartPickTitle: { color: '#F5F7FF', fontSize: 12, fontWeight: '700', letterSpacing: 0.15 },
  smartPickScroll: { gap: 8, paddingBottom: 2 },
  smartPick: { width: 142, minHeight: 62, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 12, backgroundColor: '#121B32', borderWidth: 1, borderColor: '#293A5C', justifyContent: 'center' },
  smartPickSelected: { backgroundColor: 'rgba(91,79,219,0.2)', borderColor: '#8FBEFF' },
  smartPickTopLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  smartPickName: { flex: 1, color: '#DBE3F7', fontSize: 12, fontWeight: '600' },
  smartPickNameSelected: { color: '#FFFFFF' },
  smartPickMeta: { color: '#9BAAC8', fontSize: 10, marginTop: 5 },
  catalogResultList: { maxHeight: 252, borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#293A5C' },
  quickFoodCard: { marginTop: -2 },
  quickFoodInputs: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  quickFoodInput: { height: 44, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C', borderRadius: 8, color: '#F5F7FF', paddingHorizontal: 12, fontSize: 14 },
  categoryLabel: { color: '#DBE3F7', fontSize: 12, fontWeight: '700', marginBottom: 7 },
  categoryChoices: { gap: 7, paddingBottom: 10 },
  categoryChoice: { height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: '#293A5C', backgroundColor: '#0D1529', alignItems: 'center', justifyContent: 'center' },
  categoryChoiceActive: { backgroundColor: '#5B4FDB', borderColor: '#5B4FDB' },
  categoryChoiceText: { color: '#B0BDD7', fontSize: 11, fontWeight: '700' },
  categoryChoiceTextActive: { color: '#FFFFFF' },
  quickFoodButton: { minHeight: 34, paddingHorizontal: 9, borderRadius: 9, backgroundColor: '#4F46C8', borderWidth: 1, borderColor: '#5B4FDB', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  quickFoodButtonActive: { backgroundColor: '#1B503C', borderColor: '#C4BCFF' },
  quickFoodButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  compactToolButton: { minHeight: 34, paddingHorizontal: 8, borderRadius: 9, backgroundColor: '#1B2743', borderWidth: 1, borderColor: '#394B70', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  compactToolButtonActive: { backgroundColor: '#4F46C8', borderColor: '#5B4FDB' },
  compactToolText: { color: '#C4BCFF', fontSize: 10, fontWeight: '600' },
  compactToolTextActive: { color: '#FFFFFF' },
  foodSearchRow: { height: 42, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#293A5C', borderRadius: 8, backgroundColor: '#0D1529', paddingHorizontal: 10, marginBottom: 8 },
  foodSearchInput: { flex: 1, color: '#F5F7FF', fontSize: 13, height: '100%', paddingVertical: 0 },
  inlineFoodRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#293A5C' },
  inlineFoodRowSelected: { backgroundColor: 'rgba(116, 214, 163, 0.08)', paddingHorizontal: 8, marginHorizontal: -8 },
  inlineFoodName: { color: '#F5F7FF', fontSize: 14, fontWeight: '700' },
  inlineFoodMeta: { color: '#B0BDD7', fontSize: 11, marginTop: 2 },
  inlineFoodPrice: { color: '#C4BCFF', fontSize: 13, fontWeight: '700' },
  inlineFoodAction: { color: '#74D6A3', fontSize: 11, fontWeight: '600', width: 44, textAlign: 'right' },
  resultLimitNote: { color: '#B0BDD7', fontSize: 10, lineHeight: 14, marginTop: 8 },
  cardTitle: {
    color: '#F5F7FF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  cardSub: {
    color: '#B0BDD7',
    fontSize: 12,
    marginBottom: 10,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  draftStatus: { color: '#74D6A3', fontSize: 10, fontWeight: '600', marginTop: 2 },
  dateSelector: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C' },
  dateValue: { color: '#F5F7FF', fontSize: 14, fontWeight: '600' },
  dateHint: { color: '#B0BDD7', fontSize: 10, marginTop: 2 },
  datePickerWrap: { marginTop: 8, borderRadius: 12, overflow: 'hidden', backgroundColor: '#0D1529' },
  guestAddRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  guestExplainer: { color: '#B0BDD7', fontSize: 11, lineHeight: 16, marginBottom: 10 },
  guestNameInput: { flex: 1, height: 42, paddingHorizontal: 11, borderRadius: 10, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C', color: '#F5F7FF', fontSize: 13 },
  addGuestButton: { height: 42, paddingHorizontal: 13, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: '#5B4FDB' },
  disabledButton: { opacity: 0.42 },
  addGuestText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  sponsorLabel: { color: '#B0BDD7', fontSize: 10, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  sponsorChips: { gap: 6, paddingBottom: 3 },
  sponsorChip: { height: 30, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 15, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C' },
  sponsorChipActive: { backgroundColor: 'rgba(91, 79, 219, 0.18)', borderColor: '#5B4FDB' },
  sponsorChipText: { color: '#B0BDD7', fontSize: 10, fontWeight: '700' },
  sponsorChipTextActive: { color: '#F5F7FF' },
  guestBlock: { marginTop: 9, padding: 9, borderRadius: 11, backgroundColor: '#121B32', borderWidth: 1, borderColor: '#293A5C' },
  guestRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  guestIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(91, 79, 219, 0.14)' },
  guestName: { color: '#F5F7FF', fontSize: 12, fontWeight: '600' },
  guestSponsorText: { color: '#B0BDD7', fontSize: 10, marginTop: 2 },
  payerSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#293A5C',
    gap: 8,
  },
  payerChips: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  payerPlaceholder: {
    color: '#9BAAC8',
    fontSize: 14,
  },
  payerChip: {
    backgroundColor: 'rgba(91, 79, 219, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(91, 79, 219, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  payerChipText: {
    color: '#C4BCFF',
    fontSize: 12,
    fontWeight: '600',
  },
  payerList: {
    backgroundColor: '#0D1529',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#293A5C',
    marginTop: 6,
    overflow: 'hidden',
  },
  payerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#293A5C',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#9BAAC8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: '#5B4FDB',
    borderColor: '#5B4FDB',
  },
  payerName: {
    color: '#DBE3F7',
    fontSize: 14,
  },
  splitRow: { flexDirection: 'row', gap: 8 },
  splitChip: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#293A5C', borderRadius: 8 },
  splitChipActive: { backgroundColor: '#5B4FDB', borderColor: '#5B4FDB' },
  splitText: { color: '#B0BDD7', fontSize: 12, fontWeight: '700' },
  splitTextActive: { color: '#FFFFFF' },
  splitHelp: { color: '#B0BDD7', fontSize: 10, lineHeight: 15, marginTop: 7 },
  manualRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 },
  manualName: { flex: 1, color: '#DBE3F7', fontSize: 13, fontWeight: '600' },
  manualInputWrap: { height: 36, width: 100, flexDirection: 'row', alignItems: 'center', backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C', borderRadius: 8, paddingHorizontal: 8 },
  manualInput: { flex: 1, color: '#F5F7FF', textAlign: 'right', padding: 0, fontSize: 13, fontWeight: '700' },
  allocationHint: { color: '#B0BDD7', fontSize: 11, marginTop: 7 },
  allocationError: { color: '#E8C57D' },
  contributionPreview: { marginTop: 12, padding: 10, borderRadius: 12, backgroundColor: '#0D1529', borderWidth: 1, borderColor: 'rgba(143,190,255,0.22)' },
  contributionPreviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  contributionPreviewTitle: { color: '#F5F7FF', fontSize: 12, fontWeight: '700' },
  contributionPreviewTotal: { color: '#8FBEFF', fontSize: 10, fontWeight: '600' },
  contributionPreviewHelp: { color: '#9BAAC8', fontSize: 10, lineHeight: 14, marginTop: 4, marginBottom: 7 },
  contributionPreviewRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#1B2743' },
  contributionPreviewIdentity: { flex: 1, minWidth: 0 },
  contributionPreviewName: { color: '#DBE3F7', fontSize: 11, fontWeight: '600' },
  contributionPreviewMeta: { color: '#9BAAC8', fontSize: 9, marginTop: 2 },
  contributionPreviewDelta: { maxWidth: 132, textAlign: 'right', fontSize: 10, fontWeight: '600' },
  contributionPreviewPositive: { color: '#74D6A3' },
  contributionPreviewNegative: { color: '#FCA5A5' },
  contributionPreviewNeutral: { color: '#C4BCFF' },
  autoRemainderRow: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#0D1529' },
  autoRemainderName: { flex: 1, color: '#B0BDD7', fontSize: 10 },
  autoRemainderAmount: { color: '#74D6A3', fontSize: 11, fontWeight: '600' },
  dishSectionHeader: {
    flexDirection: 'column',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 6,
    marginBottom: 10,
  },
  dishHeading: { minWidth: 0 },
  dishActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  sectionMini: { color: '#B0BDD7', fontSize: 9, marginTop: 2 },
  sectionTitle: {
    color: '#F5F7FF',
    fontSize: 16,
    fontWeight: '700',
  },
  emptyText: {
    color: '#B0BDD7',
    fontSize: 13,
    fontStyle: 'italic',
  },
  dishCard: {
    marginBottom: 12,
  },
  dishHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  amountModeLabel: { color: '#B0BDD7', fontSize: 10, fontWeight: '700', marginBottom: 6 },
  amountModeRow: { flexDirection: 'row', gap: 7, marginBottom: 7 },
  amountModeOption: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 8, borderRadius: 10, backgroundColor: '#0D1529', borderWidth: 1, borderColor: '#293A5C' },
  amountModeOptionActive: { backgroundColor: 'rgba(91, 79, 219, 0.12)', borderColor: '#5B4FDB' },
  modeCheck: { width: 16, height: 16, borderRadius: 5, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#9BAAC8' },
  modeCheckActive: { backgroundColor: '#5B4FDB', borderColor: '#5B4FDB' },
  amountModeTitle: { color: '#DBE3F7', fontSize: 10, fontWeight: '600' },
  amountModeTitleActive: { color: '#F5F7FF' },
  amountModeHint: { color: '#B0BDD7', fontSize: 9, marginTop: 1 },
  splitTotalNote: { color: '#8FBEFF', fontSize: 10, lineHeight: 14, marginBottom: 8 },
  dishName: {
    color: '#F5F7FF',
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  priceInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    borderWidth: 1,
    borderColor: '#293A5C',
    borderRadius: 8,
    paddingHorizontal: 8,
    height: 34,
  },
  currencyPrefix: {
    color: '#A89AFF',
    fontSize: 13,
    fontWeight: '700',
  },
  priceInput: {
    color: '#F5F7FF',
    fontSize: 13,
    fontWeight: '700',
    width: 56,
    textAlign: 'center',
    padding: 0,
  },
  plateLabel: {
    color: '#B0BDD7',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  plateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  plate: {
    width: '31%',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    borderWidth: 1,
    borderColor: '#293A5C',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 4,
  },
  plateActive: {
    borderColor: '#5B4FDB',
    backgroundColor: 'rgba(91, 79, 219, 0.12)',
  },
  plateCheck: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#74D6A3',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  plateName: {
    color: '#DBE3F7',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  plateNameActive: {
    color: '#C4BCFF',
  },
  homeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(232, 197, 125, 0.12)',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  homeBadgeText: {
    color: '#E8C57D',
    fontSize: 8,
    fontWeight: '700',
  },
  guestBadge: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4, backgroundColor: 'rgba(91, 79, 219, 0.15)' },
  guestBadgeText: { color: '#C4BCFF', fontSize: 8, fontWeight: '700' },
  adjustmentsToggle: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 10, paddingHorizontal: 10, borderRadius: 11, borderWidth: 1, borderColor: '#394B70', backgroundColor: '#0D1529' },
  adjustmentsTitle: { color: '#DBE3F7', fontSize: 11, fontWeight: '600' },
  adjustmentsSub: { color: '#B0BDD7', fontSize: 9, lineHeight: 13, marginTop: 2 },
  selectedDetails: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#293A5C',
  },
  selectedLabel: {
    color: '#B0BDD7',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 8,
  },
  personBlock: { marginVertical: 5, borderRadius: 12, backgroundColor: '#121B32', padding: 8 },
  personRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginVertical: 0,
  },
  personName: {
    color: '#DBE3F7',
    fontSize: 13,
    flex: 1,
  },
  overrideChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(168, 154, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(168, 154, 255, 0.4)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flex: 1,
  },
  overrideChipText: {
    color: '#C4BCFF',
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
  },
  foodEditBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#0D1529',
    borderWidth: 1,
    borderColor: '#293A5C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  extraWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    borderWidth: 1,
    borderColor: '#293A5C',
    borderRadius: 8,
    paddingHorizontal: 4,
    height: 30,
  },
  personAmounts: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 8 },
  extraPrefix: {
    color: '#E8C57D',
    fontSize: 11,
    fontWeight: '700',
  },
  extraInput: {
    color: '#F5F7FF',
    fontSize: 13,
    width: 56,
    textAlign: 'center',
    padding: 0,
  },
  personFoodRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  personFoodLabel: { flex: 1, color: '#C4BCFF', fontSize: 12, fontWeight: '700' },
  addPersonFood: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, height: 28, borderRadius: 14, backgroundColor: 'rgba(91, 79, 219, 0.14)', borderWidth: 1, borderColor: 'rgba(91, 79, 219, 0.35)' },
  addPersonFoodText: { color: '#C4BCFF', fontSize: 11, fontWeight: '600' },
  additionalFoodRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, backgroundColor: '#0D1529' },
  additionalFoodText: { flex: 1, color: '#DBE3F7', fontSize: 12, fontWeight: '600' },
  additionalPriceWrap: { height: 30, width: 68, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, borderRadius: 8, backgroundColor: '#1B2743', borderWidth: 1, borderColor: '#394B70' },
  additionalPriceInput: { flex: 1, color: '#F5F7FF', fontSize: 11, textAlign: 'right', padding: 0 },
  childQuantityWrap: { height: 30, minWidth: 82, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 8, paddingHorizontal: 3, backgroundColor: '#1B2743', borderWidth: 1, borderColor: '#394B70' },
  childQuantityButton: { width: 24, height: 26, alignItems: 'center', justifyContent: 'center' },
  childQuantityValue: { color: '#F5F7FF', fontSize: 12, fontWeight: '600', minWidth: 26, textAlign: 'center' },
  quantityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#293A5C' },
  quantityLabel: { flex: 1, color: '#B0BDD7', fontSize: 11, fontWeight: '700' },
  quantityButton: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1B2743', borderWidth: 1, borderColor: '#394B70' },
  quantityValue: { minWidth: 34, textAlign: 'center', color: '#F5F7FF', fontSize: 14, fontWeight: '600' },
  totalCard: {
    marginTop: 4,
  },
  saveNeedsTitle: { opacity: 0.62 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  totalLabel: {
    color: '#DBE3F7',
    fontSize: 15,
    fontWeight: '600',
  },
  totalValue: {
    color: '#A89AFF',
    fontSize: 22,
    fontWeight: '600',
  },
});
