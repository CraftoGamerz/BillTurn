import { createSearchIndex } from '../services/search';
import { formatError } from '../utils/errorHelpers';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAppTheme } from '../theme/useAppTheme';
import { CatalogueJsonPanel } from '../components/CatalogueJsonPanel';
import { canViewAllHistory, isRoomOwner } from '../services/expensePrivacy';
import { settlementExpenses as roomSettlementExpenses } from '../services/settlementPolicy';
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, KeyboardAvoidingView, Platform, Switch } from 'react-native';
import { SettingsSearch } from '../components/SettingsSearch';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBillTurnStore } from '../store/useBillTurnStore';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Badge } from '../components/Badge';
import { FilterChips } from '../components/FilterChips';
import {
  Utensils, Users, ShieldAlert, Calendar, History, Settings, Plus, Trash2,
  Pencil, Archive, RotateCcw, Check, X, LayoutDashboard, WalletCards,
  UserRoundPlus, BellRing, ReceiptText, Eye, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, SlidersHorizontal,
} from 'lucide-react-native';
import { FadeInView } from '../components/FadeInView';
import { AnimatedPressable } from '../components/AnimatedPressable';
import { calculateMemberNet } from '../services/expenseService';
import { planSmallBalanceSettlements } from '../services/waterfallService';
import { formatMoney } from '../utils/money';
import { buildGuestInsights } from '../services/guestInsights';

const FOOD_CATEGORIES = ['Food', 'Grocery', 'Household', 'Utilities', 'Rent', 'Stationery', 'Gadget', 'Other'];
const LOCKABLE_CATEGORIES = ['Food', 'Utilities', 'Rent', 'Other', 'Electricity'];
const CURRENCIES = ['₹', '$', '€', '£', '¥', '₩', '₺', 'R$'];

type SectionKey = 'overview' | 'controls' | 'food' | 'guests' | 'members' | 'rules' | 'room' | 'seasons' | 'audit';

const ADMIN_SECTIONS: SectionKey[] = ['overview', 'controls', 'food', 'guests', 'members', 'rules', 'room', 'seasons', 'audit'];

const ADMIN_LINKS: Array<{key:SectionKey;label:string;icon:typeof Users}> = [
 {key:'overview',label:'Admin overview',icon:LayoutDashboard},{key:'controls',label:'Controls',icon:SlidersHorizontal},{key:'food',label:'Item catalogue',icon:Utensils},
 {key:'guests',label:'Guests',icon:UserRoundPlus},{key:'members',label:'Members & permissions',icon:Users},
 {key:'rules',label:'Rules & limits',icon:ShieldAlert},{key:'room',label:'Room settings',icon:Settings},
 {key:'seasons',label:'Sessions',icon:Calendar},{key:'audit',label:'History',icon:History},
];

const AUDIT_CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'payments', label: 'Payments' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'members', label: 'Members' },
  { key: 'room', label: 'Room' },
  { key: 'catalog', label: 'Food & Seasons' },
  { key: 'other', label: 'Other' },
];

function auditCategory(action: string): string {
  if (action.includes('Payment')) return 'payments';
  if (action.includes('Expense')) return 'expenses';
  if (action.includes('Task')) return 'tasks';
  if (action.includes('Role') || action.includes('Member') || action.includes('Home') ||
      action.includes('Away') || action.includes('Leave') || action.includes('Activate') ||
      action.includes('Deactivate')) return 'members';
  if (action.includes('Room')) return 'room';
  if (action.includes('Food') || action.includes('Season')) return 'catalog';
  return 'other';
}

export const AdminScreen: React.FC = () => {
  const { styles, color: themeColor } = useAppTheme(baseStyles);

  const navigation = useNavigation<any>();
  const currentMember = useBillTurnStore((state) => state.currentMember);
  const members = useBillTurnStore((state) => state.members);
  const expenses = useBillTurnStore((state) => state.expenses);
  const payments = useBillTurnStore((state) => state.payments);
  const foodCatalog = useBillTurnStore((state) => state.foodCatalog);
  const seasons = useBillTurnStore((state) => state.seasons);
  const auditLogs = useBillTurnStore((state) => state.auditLogs);
  const roomRules = useBillTurnStore((state) => state.roomRules);
  const currentRoom = useBillTurnStore((state) => state.currentRoom);

  const owner = isRoomOwner(currentRoom, currentMember);
  const upgradeHistoryPrivacy = useBillTurnStore(s => s.upgradeHistoryPrivacy);
  const fullHistory = canViewAllHistory(currentRoom, currentMember);
  const setMemberPrivacyAccess = useBillTurnStore(s => s.setMemberPrivacyAccess);
  const setMemberHomePermission = useBillTurnStore(s => s.setMemberHomePermission);
  const updateMemberHomeMode = useBillTurnStore(s => s.updateMemberHomeMode);
  const [permissionBusy,setPermissionBusy]=useState(false);
  const permissionLock=useRef(false);
  const permissionChange = async (work: () => Promise<void>) => { if(permissionLock.current)return;permissionLock.current=true;setPermissionBusy(true);try{await work();}catch(error){Alert.alert('Cannot change permission',formatError(error));}finally{permissionLock.current=false;setPermissionBusy(false);} };
  const anonymizeGuestHistory = useBillTurnStore(s => s.anonymizeGuestHistory);
  const addFoodItem = useBillTurnStore((state) => state.addFoodItem);
  const updateFoodItem = useBillTurnStore((state) => state.updateFoodItem);
  const deleteFoodItem = useBillTurnStore((state) => state.deleteFoodItem);
  const updateMemberRole = useBillTurnStore((state) => state.updateMemberRole);
  const updateMemberDisplayName = useBillTurnStore((state) => state.updateMemberDisplayName);
  const deactivateMember = useBillTurnStore((state) => state.deactivateMember);
  const startNewSeason = useBillTurnStore((state) => state.startNewSeason);
  const deleteSeason = useBillTurnStore((state) => state.deleteSeason);
  const setViewingSeason = useBillTurnStore((state) => state.setViewingSeason);
  const setDefaultSeason = useBillTurnStore((state) => state.setDefaultSeason);
  const viewingSeasonId = useBillTurnStore((state) => state.viewingSeasonId);
  const updateRoomRules = useBillTurnStore((state) => state.updateRoomRules);
  const settleSmallRemainders = useBillTurnStore((state) => state.settleSmallRemainders);
  const updateRoomMeta = useBillTurnStore((state) => state.updateRoomMeta);
  const deleteAuditLog = useBillTurnStore((state) => state.deleteAuditLog);
  const clearAuditLogs = useBillTurnStore((state) => state.clearAuditLogs);

  const route = useRoute<any>();
  const sectionScroll = useRef<ScrollView>(null);
  const [focusedMember,setFocusedMember]=useState<string|null>(null);
  const [catalogueQuery,setCatalogueQuery] = useState('');
  const catalogueSearch = useMemo(()=>createSearchIndex(foodCatalog,item=>[item.name,item.category,String(item.defaultPrice??'')]),[foodCatalog]);
  const visibleCatalogue = useMemo(()=>catalogueSearch(catalogueQuery),[catalogueSearch,catalogueQuery]);
  const [activeSection, setActiveSection] = useState<SectionKey>(ADMIN_SECTIONS.includes(route.params?.section) ? route.params.section : 'overview');
  useEffect(()=>{if(ADMIN_SECTIONS.includes(route.params?.section))setActiveSection(route.params.section);},[route.params?.section]);

  useEffect(()=>{sectionScroll.current?.scrollTo({y:0,animated:false});},[activeSection]);
  const moveAdminSection = useCallback((direction: -1 | 1) => {
    const currentIndex = ADMIN_SECTIONS.indexOf(activeSection);
    const nextIndex = Math.max(0, Math.min(ADMIN_SECTIONS.length - 1, currentIndex + direction));
    if (nextIndex !== currentIndex) setActiveSection(ADMIN_SECTIONS[nextIndex]);
  }, [activeSection]);

  const adminSwipeGesture = useMemo(() => Gesture.Pan()
    .activeOffsetX([-32, 32])
    .failOffsetY([-18, 18])
    .onEnd((event) => {
      if (Math.abs(event.translationX) < 68) return;
      runOnJS(moveAdminSection)(event.translationX < 0 ? 1 : -1);
    }), [moveAdminSection]);

  // New food state
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodCat, setNewFoodCat] = useState('Food');
  const [newCustomCategory, setNewCustomCategory] = useState('');
  const [newFoodPrice, setNewFoodPrice] = useState('');
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  // Edit food state
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [editFoodName, setEditFoodName] = useState('');
  const [editFoodCat, setEditFoodCat] = useState('Dinner');
  const [editCustomCategory, setEditCustomCategory] = useState('');
  const [editFoodPrice, setEditFoodPrice] = useState('');
  const [editShowCat, setEditShowCat] = useState(false);

  // New season state
  const [newSeasonName, setNewSeasonName] = useState('');
  const [expandedSeasonId, setExpandedSeasonId] = useState<string | null>(null);

  // Rules state
  const [limitInput, setLimitInput] = useState(roomRules.spendingLimit.toString());
  const [thresholdInput, setThresholdInput] = useState(roomRules.approvalThreshold.toString());
  const [overdueDaysInput, setOverdueDaysInput] = useState(String(roomRules.overdueDays ?? 21));
  const [recoveryInput, setRecoveryInput] = useState(String(roomRules.overdueRecoveryPercent ?? 20));
  const [editHoursInput, setEditHoursInput] = useState(String(roomRules.expenseEditWindowHours ?? 24));
  const [lockedCats, setLockedCats] = useState<string[]>(roomRules.lockedCategories || []);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [remainderLimitInput, setRemainderLimitInput] = useState('5');
  const [isSettlingRemainders, setIsSettlingRemainders] = useState(false);

  // Room settings state
  const [roomNameInput, setRoomNameInput] = useState(currentRoom?.name || '');
  const [selectedCurrency, setSelectedCurrency] = useState(currentRoom?.currency || '₹');

  // Member rename state
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameInput, setRenameInput] = useState('');

  // Audit filter
  const [auditFilter, setAuditFilter] = useState('all');
  const [expandedGuestKey, setExpandedGuestKey] = useState<string | null>(null);

  // Keep rule/room inputs in sync when the live snapshot changes (another admin).
  useEffect(() => {
    setLimitInput(roomRules.spendingLimit.toString());
    setThresholdInput(roomRules.approvalThreshold.toString());
    setEditHoursInput(String(roomRules.expenseEditWindowHours ?? 24));
    setOverdueDaysInput(String(roomRules.overdueDays ?? 21));
    setRecoveryInput(String(roomRules.overdueRecoveryPercent ?? 20));
    setLockedCats(roomRules.lockedCategories || []);
  }, [roomRules]);
  useEffect(() => {
    setRoomNameInput(currentRoom?.name || '');
    setSelectedCurrency(currentRoom?.currency || '₹');
  }, [currentRoom?.name, currentRoom?.currency]);

  const activeSeasonExpenses = useMemo(() => expenses.filter((expense) => expense.seasonId === currentRoom?.activeSeasonId), [expenses, currentRoom?.activeSeasonId]);
  const guestInsights = useMemo(() => buildGuestInsights(activeSeasonExpenses), [activeSeasonExpenses]);
  const activeSeason = seasons.find((season) => season.id === currentRoom?.activeSeasonId);
  const activeSeasonPayments = useMemo(
    () => payments.filter((payment) => payment.seasonId === currentRoom?.activeSeasonId || (!payment.seasonId && payment.createdAt >= (activeSeason?.startDate || 0))),
    [payments, currentRoom?.activeSeasonId, activeSeason?.startDate]
  );
  const overviewStats = useMemo(() => {
    const settlementExpenses = activeSeasonExpenses.filter((expense) => !expense.isUtility && expense.kind!=='loan');
    const pendingPayments = activeSeasonPayments.filter((payment) => payment.status === 'pending');
    const approvedPaymentCount = activeSeasonPayments.filter((payment) => payment.status === 'approved').length;
    const guestEntryCount = activeSeasonExpenses.reduce((sum, expense) => sum + (expense.guests?.length || 0), 0);
    const highValueCount = roomRules.approvalThreshold > 0
      ? settlementExpenses.filter((expense) => expense.total >= roomRules.approvalThreshold).length
      : 0;
    const backdatedCount = settlementExpenses.filter((expense) => {
      const expenseDay = new Date(expense.date);
      const createdDay = new Date(expense.createdAt);
      return expenseDay.getFullYear() !== createdDay.getFullYear()
        || expenseDay.getMonth() !== createdDay.getMonth()
        || expenseDay.getDate() !== createdDay.getDate();
    }).length;
    return {
      activeMembers: members.filter((member) => member.isActive).length,
      settlementExpenses,
      sessionSpend: settlementExpenses.reduce((sum, expense) => sum + expense.total, 0),
      pendingPayments,
      pendingAmount: pendingPayments.reduce((sum, payment) => sum + payment.amount, 0),
      approvedPaymentCount,
      guestEntryCount,
      guestProfileCount: guestInsights.length,
      registeredPushCount: members.filter((member) => member.isActive && Boolean(member.pushToken)).length,
      highValueCount,
      backdatedCount,
    };
  }, [activeSeasonExpenses, activeSeasonPayments, guestInsights.length, members, roomRules.approvalThreshold]);
  const memberStats = useMemo(() => {
    const map: Record<string, { spent: number; consumed: number; net: number }> = {};
    members.forEach((m) => { map[m.id] = { ...calculateMemberNet(activeSeasonExpenses, m.id, activeSeasonPayments), net: calculateMemberNet(expenses, m.id, payments).net }; });
    return map;
  }, [members, activeSeasonExpenses, activeSeasonPayments, expenses, payments]);

  const remainderLimit = Math.max(0, Math.round((parseFloat(remainderLimitInput) || 0) * 100) / 100);
  const remainderPlans = useMemo(() => planSmallBalanceSettlements(
    roomSettlementExpenses(expenses),
    payments,
    members.filter((member) => member.isActive).map((member) => member.id),
    remainderLimit,
  ), [expenses, payments, members, remainderLimit]);
  const remainderTotal = useMemo(
    () => Math.round(remainderPlans.reduce((sum, plan) => sum + plan.amount, 0) * 100) / 100,
    [remainderPlans],
  );

  const seasonStats = useMemo(() => seasons.map((s) => {
    const list = expenses.filter((e) => e.seasonId === s.id);
    const utilities = list.filter((expense) => expense.isUtility);
    const settlementExpenses = list.filter((expense) => !expense.isUtility && expense.kind!=='loan');
    return {
      ...s,
      count: settlementExpenses.length,
      total: settlementExpenses.reduce((sum, expense) => sum + expense.total, 0),
      utilityCount: utilities.length,
      utilityTotal: utilities.reduce((sum, expense) => sum + expense.total, 0),
      expenses: list,
    };
  }), [seasons, expenses]);

  const visibleAuditLogs = useMemo(() => {
    if (auditFilter === 'all') return auditLogs;
    return auditLogs.filter((log) => auditCategory(log.action) === auditFilter);
  }, [auditLogs, auditFilter]);

  const memberName = (id: string) => members.find((m) => m.id === id)?.displayName || 'Unknown member';
  const categoryOptions = Array.from(new Set([...FOOD_CATEGORIES, ...foodCatalog.map((item) => item.category), 'Custom']));

  // Only show management controls for other members
  const canManageMember = (m: any) => m.id !== currentMember?.id && !currentRoom?.ownerIds.includes(m.userId);

  if (!owner && currentMember?.role !== 'admin') {
    return (
      <View style={styles.container}>
        <SafeAreaView edges={['top']} /><AnimatedPressable accessibilityRole="button" accessibilityLabel="Go back" onPress={()=>navigation.goBack()} style={{width:44,height:44,alignItems:'center',justifyContent:'center',marginHorizontal:16}}><ChevronLeft color={themeColor("#C4BCFF")} size={24}/></AnimatedPressable>
        <View style={styles.unauthorized}>
          <ShieldAlert size={48} color={themeColor("#FF6B6B")} />
          <Text style={styles.unauthTitle}>Admin Access Required</Text>
          <Text style={styles.unauthSub}>Only room administrators can access the master control panel.</Text>
        </View>
      </View>
    );
  }

  const handleAddFood = async () => {
    if (!newFoodName.trim()) return;
    const price = newFoodPrice.trim() ? Math.max(0, parseFloat(newFoodPrice)) : null;
    try {
      const category = newFoodCat === 'Custom' ? (newCustomCategory.trim() || 'Other') : newFoodCat;
      await addFoodItem(newFoodName.trim(), category, price);
      setNewFoodName('');
      setNewFoodPrice('');
      setNewCustomCategory('');
    } catch (e) {
      Alert.alert('Could not add food', (e as Error).message || 'Something went wrong.');
    }
  };

  const handleEditFood = (item: any) => {
    setEditingFoodId(item.id);
    setEditFoodName(item.name);
    setEditFoodCat(item.category);
    setEditCustomCategory('');
    setEditFoodPrice(item.defaultPrice != null ? item.defaultPrice.toString() : '');
    setEditShowCat(false);
  };

  const handleSaveFoodEdit = async () => {
    if (!editingFoodId || !editFoodName.trim()) return;
    const price = editFoodPrice.trim() ? Math.max(0, parseFloat(editFoodPrice)) : null;
    try {
      const category = editFoodCat === 'Custom' ? (editCustomCategory.trim() || 'Other') : editFoodCat;
      await updateFoodItem(editingFoodId, { name: editFoodName.trim(), category, defaultPrice: price });
      setEditingFoodId(null);
    } catch (e) {
      Alert.alert('Could not update food', (e as Error).message || 'Something went wrong.');
    }
  };

  const handleToggleFoodActive = async (item: any) => {
    try {
      await updateFoodItem(item.id, { isActive: !item.isActive });
    } catch (e) {
      Alert.alert('Could not update food', (e as Error).message || 'Something went wrong.');
    }
  };

  const handleStartSeason = async () => {
    if (!newSeasonName.trim()) return;
    try {
      await startNewSeason(newSeasonName.trim());
      setNewSeasonName('');
    } catch (e) {
      Alert.alert('Could not start season', (e as Error).message || 'Something went wrong.');
    }
  };

  const confirmDeleteAuditLog = (id: string) => {
    Alert.alert('Delete audit entry?', 'This removes this log entry permanently.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteAuditLog(id) },
    ]);
  };

  const confirmClearAuditLogs = () => {
    Alert.alert('Clear all audit logs?', 'This permanently removes the complete audit history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear all', style: 'destructive', onPress: () => clearAuditLogs() },
    ]);
  };

  const handleDeleteSeason = (seasonId: string, seasonName: string) => {
    if (seasons.length <= 1) {
      Alert.alert('One session is required', 'Create another session before deleting this one.');
      return;
    }
    Alert.alert(
      'Delete this session?',
      `This permanently removes food expenses and payment records from ${seasonName}. Electricity records stay in history. If this is the default, the newest remaining session becomes default for everyone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete session', style: 'destructive', onPress: async () => {
          try { await deleteSeason(seasonId); }
          catch (error: any) { Alert.alert('Could not delete session', formatError(error)); }
        } },
      ],
    );
  };

  const handleMakeDefaultSeason = (seasonId: string, seasonName: string) => {
    Alert.alert(
      'Make room default?',
      `${seasonName} will become the active session on every member's device. New expenses and payments will be recorded there.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Make default', onPress: async () => {
          try { await setDefaultSeason(seasonId); }
          catch (error: any) { Alert.alert('Could not switch session', formatError(error)); }
        } },
      ],
    );
  };

  const handleSaveRules = async () => {
    const limit = Math.max(0, parseFloat(limitInput) || 5000);
    const threshold = Math.max(0, parseFloat(thresholdInput) || 0);
    try {
      const hours = Number(editHoursInput);
      if (!Number.isInteger(hours) || hours < 1 || hours > 8760) throw new Error('Edit/remove window must be between 1 and 8760 whole hours.');
      await updateRoomRules({ spendingLimit: limit, approvalThreshold: threshold, lockedCategories: lockedCats, expenseEditWindowHours: hours, overdueDays: Number(overdueDaysInput), overdueRecoveryPercent: Number(recoveryInput) });
    } catch (e) {
      Alert.alert('Could not save rules', (e as Error).message || 'Something went wrong.');
    }
  };

  const handleSettleSmallRemainders = () => {
    if (remainderLimit <= 0) {
      Alert.alert('Enter a valid limit', 'The maximum remainder must be greater than zero.');
      return;
    }
    if (!remainderPlans.length) {
      Alert.alert('Nothing to settle', `There are no confirmed pair balances at or below ${formatMoney(remainderLimit, currentRoom?.currency)}.`);
      return;
    }
    Alert.alert(
      'Settle small remainders?',
      `This will record ${remainderPlans.length} admin settlement adjustment${remainderPlans.length === 1 ? '' : 's'} totaling ${formatMoney(remainderTotal, currentRoom?.currency)}. No cash transfer or payment-request notification is created. Pairs with pending requests are skipped.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Settle balances',
          onPress: async () => {
            setIsSettlingRemainders(true);
            try {
              const result = await settleSmallRemainders(remainderLimit);
              Alert.alert('Balances settled', `${result.count} adjustment${result.count === 1 ? '' : 's'} added to payment history.`);
            } catch (error: any) {
              Alert.alert('Could not settle balances', formatError(error));
            } finally {
              setIsSettlingRemainders(false);
            }
          },
        },
      ],
    );
  };

  const handleSaveRoomMeta = async () => {
    if (!roomNameInput.trim()) return;
    try {
      await updateRoomMeta({ name: roomNameInput.trim(), currency: selectedCurrency });
    } catch (e) {
      Alert.alert('Could not save room settings', (e as Error).message || 'Something went wrong.');
    }
  };

  const handleRoleToggle = async (m: any) => {
    try {
      await updateMemberRole(m.id, m.role === 'admin' ? 'member' : 'admin');
    } catch (e) {
      Alert.alert('Cannot change role', (e as Error).message || 'Something went wrong.');
    }
  };

  const handleRename = async () => {
    if (!renameTarget || !renameInput.trim()) return;
    try {
      await updateMemberDisplayName(renameTarget, renameInput.trim());
      setRenameTarget(null);
    } catch (e) {
      Alert.alert('Cannot rename member', (e as Error).message || 'Something went wrong.');
    }
  };

  const toggleLockedCat = (cat: string) => {
    setLockedCats((prev) => (prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]));
  };

  const currencyOptions = CURRENCIES.includes(selectedCurrency) ? CURRENCIES : [selectedCurrency, ...CURRENCIES];

  return (
    <View style={styles.container}>
      <SafeAreaView edges={['top']} /><AnimatedPressable accessibilityRole="button" accessibilityLabel={activeSection==='overview'?'Go back':'Admin overview'} onPress={()=>activeSection==='overview'?navigation.goBack():setActiveSection('overview')} style={{width:44,height:44,alignItems:'center',justifyContent:'center',marginHorizontal:16}}>{activeSection==='overview'?<ChevronLeft color={themeColor("#C4BCFF")} size={24}/>:<LayoutDashboard color={themeColor("#C4BCFF")} size={20}/>}</AnimatedPressable>
      <View style={{paddingHorizontal:16,paddingVertical:12}}><Text style={[styles.cardTitle,{fontSize:24}]}>{ADMIN_LINKS.find(link=>link.key===activeSection)?.label}</Text><Text style={styles.cardSub}>{activeSection==='overview'?'Manage your shared room from one place.':'Changes here apply to the room. Use the section navigation below.'}</Text></View>

      <GestureDetector gesture={adminSwipeGesture}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView ref={sectionScroll} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" nestedScrollEnabled>
        <SettingsSearch />
        {owner && currentRoom?.privacySchemaVersion !== 1 && <Card>
          <Text style={styles.cardTitle}>Upgrade legacy history privacy</Text>
          <Text style={styles.cardSub}>Adds visibility metadata to existing records without changing money. Back up the room first and have everyone pause writes. Ask your app administrator to complete the access upgrade before continuing.</Text>
          <Button title="Prepare private history" onPress={() => Alert.alert('Upgrade history?', 'This updates access metadata only. Existing financial amounts stay unchanged.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Upgrade', onPress: () => { void upgradeHistoryPrivacy().then(() => Alert.alert('History prepared', 'Private history is ready.')).catch(error => Alert.alert('Admin action needed', formatError(error))); } }])} />
        </Card>}
        {activeSection === 'overview' && <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,marginBottom:16}}>{ADMIN_LINKS.filter(link=>link.key!=='overview').map(link=>{const Icon=link.icon;return <AnimatedPressable key={link.key} accessibilityRole="button" accessibilityLabel={link.label} onPress={()=>setActiveSection(link.key)} style={{flexBasis:'46%',flexGrow:1,minHeight:90,borderRadius:16,padding:14,backgroundColor:themeColor('#121B32'),borderWidth:1,borderColor:themeColor('#293A5C'),gap:10}}><Icon size={21} color={themeColor('#C4BCFF')} /><Text style={styles.cardTitle}>{link.label}</Text></AnimatedPressable>;})}</View>}
        {activeSection === 'overview' && (
          <FadeInView key="overview" duration={300} translateY={12}>
            <View>
              <Text style={styles.overviewEyebrow}>Current session</Text>
              <Text style={styles.overviewTitle}>{activeSeason?.name || 'Active session'}</Text>
              <Text style={styles.overviewSub}>{fullHistory ? 'Room-wide expenses, requests and guest activity.' : 'Privacy mode: these totals include only history involving you. Ask the owner for full-history access.'}</Text>

              <View style={styles.overviewGrid}>
                <View style={styles.overviewMetric}><ReceiptText size={18} color={themeColor("#C4BCFF")} /><Text style={styles.overviewMetricLabel}>Session spend</Text><Text style={styles.overviewMetricValue}>{formatMoney(overviewStats.sessionSpend, currentRoom?.currency)}</Text><Text style={styles.overviewMetricMeta}>{overviewStats.settlementExpenses.length} expense records</Text></View>
                <View style={styles.overviewMetric}><WalletCards size={18} color={themeColor("#FDE68A")} /><Text style={styles.overviewMetricLabel}>Pending requests</Text><Text style={styles.overviewMetricValue}>{overviewStats.pendingPayments.length}</Text><Text style={styles.overviewMetricMeta}>{formatMoney(overviewStats.pendingAmount, currentRoom?.currency)} awaiting approval</Text></View>
                <View style={styles.overviewMetric}><Check size={18} color={themeColor("#8FBEFF")} /><Text style={styles.overviewMetricLabel}>Approved payments</Text><Text style={styles.overviewMetricValue}>{overviewStats.approvedPaymentCount}</Text><Text style={styles.overviewMetricMeta}>{activeSeasonPayments.length} total payment records</Text></View>
                <AnimatedPressable style={styles.overviewMetric} onPress={() => setActiveSection('guests')} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Open guest insights"><UserRoundPlus size={18} color={themeColor("#74D6A3")} /><Text style={styles.overviewMetricLabel}>Guest profiles</Text><Text style={styles.overviewMetricValue}>{overviewStats.guestProfileCount}</Text><Text style={styles.overviewMetricMeta}>{overviewStats.guestEntryCount} visit entries · tap for stats</Text></AnimatedPressable>
              </View>

              <Card>
                <Text style={styles.cardTitle}>Room health</Text>
                <View style={styles.healthRow}><Text style={styles.healthLabel}>Active members</Text><Text style={styles.healthValue}>{overviewStats.activeMembers} / {members.length}</Text></View>
                <View style={styles.healthRow}><Text style={styles.healthLabel}>Backdated entries</Text><Text style={styles.healthValue}>{overviewStats.backdatedCount}</Text></View>
                <View style={styles.healthRow}><Text style={styles.healthLabel}>At/above review threshold</Text><Text style={styles.healthValue}>{overviewStats.highValueCount}</Text></View>
                <View style={styles.healthRow}><Text style={styles.healthLabel}>Approved payments</Text><Text style={styles.healthValue}>{overviewStats.approvedPaymentCount} / {activeSeasonPayments.length}</Text></View>
                <View style={styles.healthRow}><Text style={styles.healthLabel}>Push-ready active members</Text><Text style={styles.healthValue}>{overviewStats.registeredPushCount} / {overviewStats.activeMembers}</Text></View>
              </Card>

              <Card style={styles.notificationPolicyCard}>
                <View style={styles.policyHeader}><BellRing size={18} color={themeColor("#E8C57D")} /><Text style={styles.cardTitle}>Notification policy</Text></View>
                <Text style={styles.policyText}>New payment requests notify the recipient. Unpaid reminders give members a gentle nudge no more than once every three days; each person can opt out in Settings.</Text>
                <Text style={styles.policyMuted}>Expense additions, approvals, rejections, and cancellations remain silent and are still recorded in History/Audit Logs.</Text>
              </Card>

              <Text style={styles.sectionHeader}>Pending payment review</Text>
              {overviewStats.pendingPayments.length === 0 ? (
                <Card><Text style={styles.overviewEmpty}>No payment requests are waiting for confirmation.</Text></Card>
              ) : overviewStats.pendingPayments.slice(0, 8).map((payment) => (
                <Card key={payment.id} style={styles.pendingOverviewCard}>
                  <View style={styles.pendingOverviewRow}>
                    <View style={{ flex: 1 }}><Text style={styles.pendingOverviewTitle}>{memberName(payment.fromMemberId)} → {memberName(payment.toMemberId)}</Text><Text style={styles.pendingOverviewMeta}>{payment.method} · {new Date(payment.createdAt).toLocaleString()}{payment.note ? ` · ${payment.note}` : ''}</Text></View>
                    <Text style={styles.pendingOverviewAmount}>{formatMoney(payment.amount, currentRoom?.currency)}</Text>
                  </View>
                </Card>
              ))}
            </View>
          </FadeInView>
        )}

        {activeSection === 'guests' && (
          <FadeInView key="guests" duration={300} translateY={12}>
            <View>
              <Text style={styles.overviewEyebrow}>Current session</Text>
              <Text style={styles.overviewTitle}>Guests</Text>
              <Text style={styles.overviewSub}>Repeated names are grouped case-insensitively. Amounts are their exact item shares and remain charged to the listed room sponsors.</Text>
              {guestInsights.length === 0 ? (
                <Card><Text style={styles.overviewEmpty}>No guests were added to expenses in this session.</Text></Card>
              ) : guestInsights.map((guest) => {
                const expanded = expandedGuestKey === guest.key;
                return (
                  <Card key={guest.key} style={styles.guestCard}>
                    <AnimatedPressable
                      style={styles.guestHeader}
                      onPress={() => setExpandedGuestKey(expanded ? null : guest.key)}
                      scaleTo={0.99}
                      accessibilityRole="button"
                      accessibilityState={{ expanded }}
                      accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${guest.displayName} guest details`}
                    >
                      <View style={styles.guestAvatar}><UserRoundPlus size={18} color={themeColor("#74D6A3")} /></View>
                      <View style={styles.guestHeaderCopy}>
                        <Text style={styles.guestName}>{guest.displayName}</Text>
                        <Text style={styles.guestMeta}>{guest.visitCount} visit{guest.visitCount === 1 ? '' : 's'} · {guest.itemNames.length} item type{guest.itemNames.length === 1 ? '' : 's'}</Text>
                      </View>
                      <View style={styles.guestAmountBox}><Text style={styles.guestAmount}>{formatMoney(guest.totalAmount, currentRoom?.currency)}</Text>{expanded ? <ChevronUp size={16} color={themeColor("#BCEBD3")} /> : <ChevronDown size={16} color={themeColor("#BCEBD3")} />}</View>
                    </AnimatedPressable>
                    {expanded && (
                      <View style={styles.guestDetails}>
                        <Button title="Delete guest identity from history" variant="danger" onPress={() => Alert.alert('Delete guest history?', `Anonymize ${guest.displayName} in accessible expenses from this session. Sponsor costs and real payments stay unchanged.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete identity', style: 'destructive', onPress: () => { void anonymizeGuestHistory(guest.displayName).catch(error => Alert.alert('Could not delete', formatError(error))); } }])} />

                        <View style={styles.guestStatRow}>
                          <View style={styles.guestStat}><Text style={styles.guestStatValue}>{guest.visitCount}</Text><Text style={styles.guestStatLabel}>Visits</Text></View>
                          <View style={styles.guestStat}><Text style={styles.guestStatValue}>{guest.sponsorMemberIds.length}</Text><Text style={styles.guestStatLabel}>Sponsors</Text></View>
                          <View style={styles.guestStat}><Text style={styles.guestStatValue}>{guest.latestDate ? new Date(guest.latestDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—'}</Text><Text style={styles.guestStatLabel}>Last visit</Text></View>
                        </View>
                        <Text style={styles.guestDetailLabel}>Sponsored by</Text>
                        <Text style={styles.guestDetailText}>{guest.sponsorMemberIds.map(memberName).join(', ') || 'Unknown member'}</Text>
                        <Text style={styles.guestDetailLabel}>Items</Text>
                        <View style={styles.guestItemRow}>{guest.itemNames.map((name) => <View key={name} style={styles.guestItemChip}><Text style={styles.guestItemText}>{name}</Text></View>)}</View>
                        <Text style={styles.guestDetailLabel}>Recent activity</Text>
                        {guest.visits.slice(0, 6).map((visit) => (
                          <View key={visit.expenseId} style={styles.guestVisitRow}>
                            <View style={{ flex: 1 }}><Text style={styles.guestVisitTitle}>{visit.expenseTitle}</Text><Text style={styles.guestVisitMeta}>{new Date(visit.date).toLocaleDateString()} · {visit.itemNames.join(', ')} · {visit.sponsorMemberIds.map(memberName).join(', ')}</Text></View>
                            <Text style={styles.guestVisitAmount}>{formatMoney(visit.amount, currentRoom?.currency)}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </Card>
                );
              })}
            </View>
          </FadeInView>
        )}

        {activeSection === 'food' && (
          <FadeInView key="food" duration={300} translateY={12}>
            <CatalogueJsonPanel />
          <View>
            <Card>
              <Text style={styles.cardTitle}>Add Preset Catalog Item</Text>
              <Input
                label="Item Name"
                placeholder="e.g. Milk, extension cord, stationery"
                value={newFoodName}
                onChangeText={setNewFoodName}
              />
              <Text style={styles.categoryLabel}>Category</Text>
              <AnimatedPressable
                style={styles.categoryPicker}
                onPress={() => setShowCategoryPicker(!showCategoryPicker)}
                scaleTo={0.98}
              >
                <Text style={styles.categoryPickerText}>{newFoodCat}</Text>
                {showCategoryPicker ? <ChevronUp size={18} color={themeColor('#C4BCFF')} /> : <ChevronDown size={18} color={themeColor('#C4BCFF')} />}
              </AnimatedPressable>
              {showCategoryPicker && (
                <View style={styles.categoryList}>
                  {categoryOptions.map((cat) => (
                    <AnimatedPressable
                      key={cat}
                      style={[styles.categoryItem, newFoodCat === cat && styles.categoryItemActive]}
                      onPress={() => {
                        setNewFoodCat(cat);
                        setShowCategoryPicker(false);
                      }}
                      scaleTo={0.97}
                    >
                      <Text style={[styles.categoryItemText, newFoodCat === cat && styles.categoryItemTextActive]}>{cat}</Text>
                    </AnimatedPressable>
                  ))}
                </View>
              )}
              {newFoodCat === 'Custom' && <Input label="Custom Category" placeholder="e.g. Pet supplies" value={newCustomCategory} onChangeText={setNewCustomCategory} />}
              <Input
                label="Default Price (Leave empty for variable)"
                placeholder="e.g. 250"
                keyboardType="numeric"
                value={newFoodPrice}
                onChangeText={setNewFoodPrice}
              />
              <Button title="Add to Catalog" onPress={handleAddFood} icon={<Plus size={16} color={themeColor("#FFFFFF")} />} />
            </Card>

            <Text style={styles.sectionHeader}>Item Catalog ({foodCatalog.filter((f) => f.isActive).length} active)</Text>
            <Input label="Search item catalogue" placeholder="Name, category or price…" value={catalogueQuery} onChangeText={setCatalogueQuery} maxLength={160} autoCorrect={false} />
            <Text style={styles.cardSub}>{visibleCatalogue.length} matches · closest matches first</Text>
            {!visibleCatalogue.length&&<Text style={styles.cardSub}>No matching items. Try a shorter name or category.</Text>}
            {visibleCatalogue.map((item) => {
              if (editingFoodId === item.id) {
                return (
                  <Card key={item.id} style={styles.foodEditCard}>
                    <Text style={styles.cardTitle}>Edit item</Text>
                    <Input label="Name" value={editFoodName} onChangeText={setEditFoodName} />
                    <Text style={styles.categoryLabel}>Category</Text>
                    <AnimatedPressable style={styles.categoryPicker} onPress={() => setEditShowCat(!editShowCat)} scaleTo={0.98}>
                      <Text style={styles.categoryPickerText}>{editFoodCat}</Text>
                      {editShowCat ? <ChevronUp size={18} color={themeColor('#C4BCFF')} /> : <ChevronDown size={18} color={themeColor('#C4BCFF')} />}
                    </AnimatedPressable>
                    {editShowCat && (
                      <View style={styles.categoryList}>
                        {categoryOptions.map((cat) => (
                          <AnimatedPressable
                            key={cat}
                            style={[styles.categoryItem, editFoodCat === cat && styles.categoryItemActive]}
                            onPress={() => { setEditFoodCat(cat); setEditShowCat(false); }}
                            scaleTo={0.97}
                          >
                            <Text style={[styles.categoryItemText, editFoodCat === cat && styles.categoryItemTextActive]}>{cat}</Text>
                          </AnimatedPressable>
                        ))}
                      </View>
                    )}
                    {editFoodCat === 'Custom' && <Input label="Custom Category" placeholder="e.g. Pet supplies" value={editCustomCategory} onChangeText={setEditCustomCategory} />}
                    <Input label="Default Price (empty = variable)" keyboardType="numeric" value={editFoodPrice} onChangeText={setEditFoodPrice} />
                    <View style={styles.editActions}>
                      <Button title="Save" onPress={handleSaveFoodEdit} icon={<Check size={16} color={themeColor("#FFFFFF")} />} style={{ flex: 1 }} />
                      <Button title="Cancel" variant="outline" onPress={() => setEditingFoodId(null)} icon={<X size={16} color={themeColor("#B0BDD7")} />} style={{ flex: 1 }} />
                    </View>
                  </Card>
                );
              }
              return (
                <Card key={item.id} style={!item.isActive && styles.archivedCard}>
                  <View style={styles.foodRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.foodName, !item.isActive && styles.archivedText]}>{item.name}</Text>
                      <Text style={styles.foodCategory}>
                        Cat: {item.category} • Default Price:{' '}
                        {item.defaultPrice ? `${currentRoom?.currency || '₹'}${item.defaultPrice}` : 'Variable'}
                        {!item.isActive && ' • Archived'}
                      </Text>
                    </View>
                    <View style={styles.foodActions}>
                      <AnimatedPressable onPress={() => handleEditFood(item)} hitSlop={10} scaleTo={0.8} accessibilityRole="button" accessibilityLabel={`Edit ${item.name}`}>
                        <Pencil size={16} color={themeColor("#A89AFF")} />
                      </AnimatedPressable>
                      <AnimatedPressable onPress={() => handleToggleFoodActive(item)} hitSlop={10} scaleTo={0.8} accessibilityRole="button" accessibilityLabel={item.isActive ? `Archive ${item.name}` : `Restore ${item.name}`}>
                        {item.isActive ? <Archive size={16} color={themeColor("#E8C57D")} /> : <RotateCcw size={16} color={themeColor("#74D6A3")} />}
                      </AnimatedPressable>
                      <AnimatedPressable onPress={() => deleteFoodItem(item.id)} hitSlop={10} scaleTo={0.8} accessibilityRole="button" accessibilityLabel={`Delete ${item.name}`}>
                        <Trash2 size={16} color={themeColor("#FF6B6B")} />
                      </AnimatedPressable>
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
          </FadeInView>
        )}

        {activeSection === 'controls' && <FadeInView duration={220} translateY={6}>
          <Card>
            <Text style={styles.sectionHeader}>Room controls</Text>
            <Button title="Room settings" variant="outline" onPress={()=>setActiveSection('room')} />
            <Button title="Spending rules and limits" variant="outline" onPress={()=>setActiveSection('rules')} style={{marginTop:8}} />
          </Card>
          <Card>
            <Text style={styles.sectionHeader}>Member controls</Text>
            {members.filter(mem=>!mem.removedAt).map(mem=><AnimatedPressable key={mem.id} accessibilityRole="button" onPress={()=>{setFocusedMember(mem.id);setActiveSection('members');}} style={{minHeight:48,flexDirection:'row',alignItems:'center',gap:10}}>
              <Users size={16} color={themeColor("#A89AFF")} /><Text style={[styles.memberNameText,{flex:1}]}>{mem.displayName}</Text><ChevronRight size={18} color={themeColor("#B0BDD7")} />
            </AnimatedPressable>)}
          </Card>
        </FadeInView>}
        {activeSection === 'members' && (
          <FadeInView key="members" duration={300} translateY={12}>
          <View>
            <Text style={styles.sectionHeader}>Room Members & Role Access Control</Text>
            {!!focusedMember && <Button title="Show all members" variant="outline" onPress={()=>setFocusedMember(null)} />}
            {members.filter(mem=>!mem.removedAt&&(!focusedMember||mem.id===focusedMember)).map((mem) => {
              const stats = memberStats[mem.id];
              const isSelf = mem.id === currentMember?.id;
              const isRenaming = renameTarget === mem.id;
              return (
                <Card key={mem.id}>
                  {isRenaming ? (
                    <View>
                      <Text style={styles.cardTitle}>Rename member</Text>
                      <Input label="Display Name" value={renameInput} onChangeText={setRenameInput} />
                      <View style={styles.editActions}>
                        <Button title="Save" onPress={handleRename} icon={<Check size={16} color={themeColor("#FFFFFF")} />} style={{ flex: 1 }} />
                        <Button title="Cancel" variant="outline" onPress={() => setRenameTarget(null)} icon={<X size={16} color={themeColor("#B0BDD7")} />} style={{ flex: 1 }} />
                      </View>
                    </View>
                  ) : (
                    <View>
                      <View style={styles.memberCardRow}>
                        <View style={styles.memberIdentity}>
                          <Text style={styles.memberNameText}>{mem.displayName}{isSelf ? ' (You)' : ''}</Text>
                          <Text style={styles.memberEmailText}>{mem.gmail}</Text>
                          <View style={styles.badgeRow}>
                            <Badge label={currentRoom?.ownerIds.includes(mem.userId)?'CREATOR':mem.role.toUpperCase()} color={mem.role === 'admin' ? themeColor("#A89AFF") : themeColor("#8FBEFF")} />
                            <Badge label={mem.isActive ? 'ACTIVE' : 'INACTIVE'} color={mem.isActive ? themeColor("#74D6A3") : themeColor("#EF4444")} />
                          </View>
                          <Text style={styles.memberJoined}>Joined {mem.joinedAt ? new Date(mem.joinedAt).toLocaleDateString() : '—'}</Text>
                        </View>

                        <View style={styles.memberActions}>
                          {canManageMember(mem) && (
                            <>
                              {owner && <View style={{ width: '100%' }}>
                                <View style={styles.permissionRow}><Text style={styles.memberEmailText}>Admin access</Text><Switch disabled={permissionBusy} accessibilityLabel={`Admin access for ${mem.displayName}`} value={mem.role === 'admin'} onValueChange={value => permissionChange(()=>updateMemberRole(mem.id, value ? 'admin' : 'member'))} /></View>
                                {mem.role === 'admin' && <View style={styles.permissionRow}><Text style={styles.memberEmailText}>View private history</Text><Switch disabled={permissionBusy} accessibilityLabel={`Private history for ${mem.displayName}`} value={!!mem.canViewAllExpenses} onValueChange={value => permissionChange(()=>setMemberPrivacyAccess(mem.id, value))} /></View>}
                                <View style={styles.permissionRow}><Text style={styles.memberEmailText}>Allow own Home mode changes</Text><Switch disabled={permissionBusy} accessibilityLabel={`Allow Home mode changes for ${mem.displayName}`} value={mem.canManageHomeMode !== false} onValueChange={value => permissionChange(()=>setMemberHomePermission(mem.id, value))} /></View>
                                <View style={styles.permissionRow}><Text style={styles.memberEmailText}>Home mode</Text><Switch disabled={permissionBusy} accessibilityLabel={`Home mode for ${mem.displayName}`} value={mem.homeMode} onValueChange={value => permissionChange(()=>updateMemberHomeMode(mem.id, value))} /></View>
                              </View>}
                              <Button
                                title="Rename"
                                variant="outline"
                                onPress={() => { setRenameTarget(mem.id); setRenameInput(mem.displayName); }}
                                style={styles.memberAction}
                                textStyle={{ fontSize: 12 }}
                              />
                              {owner && <Button
                                title={mem.isActive ? 'Deactivate' : 'Activate'}
                                variant={mem.isActive ? 'danger' : 'primary'}
                                onPress={() => deactivateMember(mem.id, !mem.isActive)}
                                style={styles.memberAction}
                                textStyle={{ fontSize: 12 }}
                              />}
                            </>
                          )}
                        </View>
                      </View>

                      {stats && (
                        <View style={styles.statsRow}>
                          <View style={styles.statBox}>
                            <Text style={styles.statValue}>{formatMoney(stats.spent, currentRoom?.currency)}</Text>
                            <Text style={styles.statLabel}>Paid</Text>
                          </View>
                          <View style={styles.statBox}>
                            <Text style={styles.statValue}>{formatMoney(stats.consumed, currentRoom?.currency)}</Text>
                            <Text style={styles.statLabel}>Consumed</Text>
                          </View>
                          <View style={styles.statBox}>
                            <Text style={[styles.statValue, stats.net >= 0 ? styles.statPos : styles.statNeg]}>
                              {formatMoney(stats.net, currentRoom?.currency)}
                            </Text>
                            <Text style={styles.statLabel}>{stats.net >= 0 ? 'To receive' : 'To pay'}</Text>
                          </View>
                        </View>
                      )}
                    </View>
                  )}
                </Card>
              );
            })}
          </View>
          </FadeInView>
        )}

        {activeSection === 'rules' && (
          <FadeInView key="rules" duration={300} translateY={12}>
          <View>
            <Card>
              <Text style={styles.cardTitle}>Room Rules & Restrictions</Text>
              <Input
                label={`Monthly Spending Threshold (${currentRoom?.currency || '₹'})`}
                value={limitInput}
                onChangeText={setLimitInput}
                keyboardType="numeric"
              />
              <Input
                label="High-Value Review Threshold (0 = off)"
                value={thresholdInput}
                onChangeText={setThresholdInput}
                keyboardType="numeric"
              />
              <Text style={styles.cardSub}>Expenses above this amount are flagged for admin review with a badge and an audit entry.</Text>

              <Text style={styles.categoryLabel}>Locked Categories (can't be added in new expenses)</Text>
              <View style={styles.lockRow}>
                {LOCKABLE_CATEGORIES.map((cat) => {
                  const locked = lockedCats.includes(cat);
                  return (
                    <AnimatedPressable
                      key={cat}
                      style={[styles.lockChip, locked && styles.lockChipActive]}
                      onPress={() => toggleLockedCat(cat)}
                      scaleTo={0.94}
                    >
                      <Text style={[styles.lockChipText, locked && styles.lockChipTextActive]}>{cat}</Text>
                      {locked && <X size={11} color={themeColor("#FFFFFF")} />}
                    </AnimatedPressable>
                  );
                })}
              </View>

              <Input label="Expense edit/remove window (hours)" value={editHoursInput} onChangeText={setEditHoursInput} keyboardType="number-pad" maxLength={4} />
              <Text style={styles.cardSub}>1–8760 hours from creation. Applies to everyone, including admins. Default: 24 hours.</Text>
              <Input label="Overdue age (days)" value={overdueDaysInput} onChangeText={setOverdueDaysInput} keyboardType="number-pad" maxLength={4} />
              <Input label="Recovery from overdue (%)" value={recoveryInput} onChangeText={setRecoveryInput} keyboardType="number-pad" maxLength={3} />
              <Text style={styles.cardSub}>Red mode requires BOTH aged unpaid dues and negative net balance. Accepted payments clearing this percentage of the overdue issue restore normal mode. Cancellation uses the edit window; accepted payments are immutable.</Text>
              <Button title="Update Spending Rules" onPress={handleSaveRules} />
            </Card>

            <Card style={styles.remainderCard}>
              <View style={styles.remainderHeader}>
                <View style={styles.remainderIcon}><Check size={17} color={themeColor("#74D6A3")} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Settle small remainders</Text>
                  <Text style={styles.cardSub}>Admin-only accounting adjustment for tiny leftover balances. Every adjustment remains visible in Payment History.</Text>
                </View>
              </View>
              <Input
                label={`Maximum pair remainder (${currentRoom?.currency || '₹'})`}
                value={remainderLimitInput}
                onChangeText={setRemainderLimitInput}
                keyboardType="decimal-pad"
                placeholder="5"
              />
              <View style={styles.remainderPreview}>
                <View style={styles.remainderMetric}>
                  <Text style={styles.remainderMetricValue}>{remainderPlans.length}</Text>
                  <Text style={styles.remainderMetricLabel}>Eligible pairs</Text>
                </View>
                <View style={styles.remainderDivider} />
                <View style={styles.remainderMetric}>
                  <Text style={styles.remainderMetricValue}>{formatMoney(remainderTotal, currentRoom?.currency)}</Text>
                  <Text style={styles.remainderMetricLabel}>Total remainder</Text>
                </View>
              </View>
              <Text style={styles.remainderHint}>Unpaid balances across sessions are included. Pending payment-request pairs are protected and skipped.</Text>
              <Button
                title={isSettlingRemainders ? 'Settling…' : remainderPlans.length ? `Settle ${remainderPlans.length} balance${remainderPlans.length === 1 ? '' : 's'}` : 'No eligible balances'}
                onPress={handleSettleSmallRemainders}
                disabled={!fullHistory || isSettlingRemainders || !remainderPlans.length || remainderLimit <= 0}
                icon={<Check size={16} color={themeColor("#FFFFFF")} />}
              />
            </Card>

            {owner && <Card style={{ marginTop: 20, borderColor: themeColor("#FF6B6B") }}>
              <Text style={[styles.cardTitle, { color: themeColor("#FF6B6B") }]}>Danger Zone</Text>
              <Text style={styles.cardSub}>This permanently removes the room, members, expenses, payments, tasks, seasons, and audit records. Type CONFIRM to continue.</Text>
              <Input placeholder="Type CONFIRM" value={deleteConfirmation} onChangeText={setDeleteConfirmation} autoCapitalize="characters" />
              <Button
                title="Delete Room Permanently"
                variant="danger"
                disabled={deleteConfirmation !== 'CONFIRM'}
                onPress={() => {
                  if (currentRoom) return useBillTurnStore.getState().deleteRoom(currentRoom.id);
                }}
              />
            </Card>}
          </View>
          </FadeInView>
        )}

        {activeSection === 'room' && (
          <FadeInView key="room" duration={300} translateY={12}>
          <View>
            <Card>
              <Text style={styles.cardTitle}>Room Settings</Text>
              <Text style={styles.cardSub}>Changes sync live to every member's device.</Text>
              <Input label="Room Name" value={roomNameInput} onChangeText={setRoomNameInput} placeholder="e.g. Flat 402 Silicon Mess" />
              <Text style={styles.categoryLabel}>Currency</Text>
              <View style={styles.currencyRow}>
                {currencyOptions.map((cur) => {
                  const sel = selectedCurrency === cur;
                  return (
                    <AnimatedPressable
                      key={cur}
                      style={[styles.currencyChip, sel && styles.currencyChipActive]}
                      onPress={() => setSelectedCurrency(cur)}
                      scaleTo={0.94}
                    >
                      <Text style={[styles.currencyChipText, sel && styles.currencyChipTextActive]}>{cur}</Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
              <Button title="Save Room Settings" onPress={handleSaveRoomMeta} icon={<Settings size={16} color={themeColor("#FFFFFF")} />} />

              <View style={styles.roomInfoBox}>
                <Text style={styles.roomInfoLabel}>Room ID (share to invite)</Text>
                <Text style={styles.roomInfoValue}>{currentRoom?.id}</Text>
                <Text style={styles.roomInfoSub}>Created {currentRoom?.createdAt ? new Date(currentRoom.createdAt).toLocaleDateString() : '—'} • {members.length} members</Text>
              </View>
            </Card>
          </View>
          </FadeInView>
        )}

        {activeSection === 'seasons' && (
          <FadeInView key="seasons" duration={300} translateY={12}>
          <View>
            <Card>
              <Text style={styles.cardTitle}>Start New Season</Text>
              <Text style={styles.cardSub}>Starting a new season archives previous expenses while preserving balances.</Text>
              <Input
                label="New Season Title"
                placeholder="e.g. September 2026 Season"
                value={newSeasonName}
                onChangeText={setNewSeasonName}
              />
              <Button title="Start Season" onPress={handleStartSeason} disabled={!newSeasonName.trim()} />
            </Card>

            <Text style={styles.sectionHeader}>Seasons History</Text>
            {seasonStats.map((s) => {
              const expanded = expandedSeasonId === s.id;
              const isDefault = currentRoom?.activeSeasonId === s.id;
              const isViewing = (viewingSeasonId || currentRoom?.activeSeasonId) === s.id;
              return (
                <Card key={s.id}>
                  <AnimatedPressable style={styles.seasonRow} onPress={() => setExpandedSeasonId(expanded ? null : s.id)} scaleTo={0.99}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.foodName}>{s.name}</Text>
                      <Text style={styles.foodCategory}>Started: {new Date(s.startDate).toLocaleDateString()} {s.endDate ? `to ${new Date(s.endDate).toLocaleDateString()}` : 'to now'} • {s.count} expenses</Text>
                    </View>
                    <Badge label={isDefault ? 'DEFAULT' : isViewing ? 'VIEWING' : 'ARCHIVED'} color={isDefault ? themeColor("#74D6A3") : isViewing ? themeColor("#C4BCFF") : themeColor("#B0BDD7")} />
                  </AnimatedPressable>
                  {expanded && (
                    <View style={styles.seasonDetails}>
                      <View style={styles.seasonStatRow}><Text style={styles.seasonStatLabel}>Food & settlement total</Text><Text style={styles.seasonStatValue}>{formatMoney(s.total, currentRoom?.currency)}</Text></View>
                      <View style={styles.seasonStatRow}><Text style={styles.seasonStatLabel}>Electricity history</Text><Text style={styles.seasonStatValue}>{s.utilityCount} bills • {formatMoney(s.utilityTotal, currentRoom?.currency)}</Text></View>
                      {s.expenses.slice(0, 8).map((expense) => <View key={expense.id} style={styles.seasonExpenseRow}><View style={{ flex: 1 }}><Text style={styles.seasonExpenseName}>{expense.isUtility ? 'Electricity' : expense.title}</Text><Text style={styles.seasonExpenseDate}>{new Date(expense.date).toLocaleDateString()}{expense.utilityPeriodStart ? ` • ${expense.utilityPeriodStart} to ${expense.utilityPeriodEnd}` : ''}</Text></View><Text style={styles.seasonExpenseAmount}>{formatMoney(expense.total, currentRoom?.currency)}</Text></View>)}
                      <View style={styles.seasonActionRow}>
                        <Button title={isViewing ? 'Viewing' : 'View'} variant="outline" disabled={isViewing} onPress={() => setViewingSeason(s.id)} icon={<Eye size={14} color={themeColor("#C4BCFF")} />} style={styles.seasonActionButton} textStyle={{ fontSize: 11 }} />
                        <Button title={isDefault ? 'Default' : 'Make default'} disabled={isDefault} onPress={() => handleMakeDefaultSeason(s.id, s.name)} icon={<Check size={14} color={themeColor("#FFFFFF")} />} style={styles.seasonActionButton} textStyle={{ fontSize: 11 }} />
                      </View>
                      <Button title={seasons.length <= 1 ? 'At least one session required' : 'Delete Session'} variant="danger" disabled={seasons.length <= 1} onPress={() => handleDeleteSeason(s.id, s.name)} icon={<Trash2 size={15} color={themeColor("#FFFFFF")} />} style={styles.deleteSeasonButton} textStyle={{ fontSize: 13 }} />
                    </View>
                  )}
                </Card>
              );
            })}
          </View>
          </FadeInView>
        )}

        {activeSection === 'audit' && (
          <FadeInView key="audit" duration={300} translateY={12}>
          <View>
            <View style={styles.auditHeader}><Text style={styles.sectionHeader}>Room Audit Feed</Text>{owner && <AnimatedPressable onPress={confirmClearAuditLogs} hitSlop={10} scaleTo={0.92}><Text style={styles.clearLogs}>Clear all</Text></AnimatedPressable>}</View>
            <FilterChips
              options={AUDIT_CATEGORIES.map((c) => ({ key: c.key, label: c.label }))}
              value={auditFilter}
              onChange={setAuditFilter}
            />
            {visibleAuditLogs.map((log) => (
              <Card key={log.id}>
                <View style={styles.auditRow}><Text style={styles.auditAction}>{log.action}</Text>{owner && <AnimatedPressable onPress={() => confirmDeleteAuditLog(log.id)} hitSlop={10} scaleTo={0.8}><Trash2 size={15} color={themeColor("#EF4444")} /></AnimatedPressable>}</View>
                <Text style={styles.auditDetails}>{log.details}</Text>
                <Text style={styles.auditTime}>by {memberName(log.memberId)} • {new Date(log.timestamp).toLocaleString()}</Text>
              </Card>
            ))}
            {visibleAuditLogs.length === 0 && <Text style={styles.noLogs}>No audit entries in this category.</Text>}
          </View>
          </FadeInView>
        )}
      </ScrollView>
      </KeyboardAvoidingView>
      </GestureDetector>
      <SafeAreaView edges={['bottom']} style={{backgroundColor:themeColor('#0D1529'),padding:8}}><View style={{flexDirection:'row',gap:6}}>
        <AnimatedPressable accessibilityRole="button" accessibilityLabel="Previous admin section" disabled={activeSection==='overview'} onPress={()=>moveAdminSection(-1)} style={{width:48,minHeight:44,alignItems:'center',justifyContent:'center',opacity:activeSection==='overview'?0.4:1}}><ChevronLeft size={24} color={themeColor("#C4BCFF")}/></AnimatedPressable>
        <Button title="All sections" variant="outline" onPress={()=>setActiveSection('overview')} style={{flex:1,paddingHorizontal:6}} />
        <AnimatedPressable accessibilityRole="button" accessibilityLabel="Next admin section" disabled={activeSection==='audit'} onPress={()=>moveAdminSection(1)} style={{width:48,minHeight:44,alignItems:'center',justifyContent:'center',opacity:activeSection==='audit'?0.4:1}}><ChevronRight size={24} color={themeColor("#C4BCFF")}/></AnimatedPressable>
      </View></SafeAreaView>
    </View>
  );
};

const baseStyles = StyleSheet.create({
  permissionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, gap: 8 },
  container: {
    flex: 1,
    backgroundColor: '#080D1C',
  },
  flex: {
    flex: 1,
  },
  unauthorized: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
  },
  unauthTitle: {
    color: '#F5F7FF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
  },
  unauthSub: {
    color: '#B0BDD7',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
  },
  subTabScroll: {
    backgroundColor: '#121B32',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#293A5C',
    maxHeight: 56,
  },
  subTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginRight: 6,
    backgroundColor: '#0D1529',
    height: 34,
  },
  subTabActive: {
    backgroundColor: '#5B4FDB',
  },
  subTabText: {
    color: '#B0BDD7',
    fontSize: 12,
    fontWeight: '600',
  },
  subTabTextActive: {
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
    padding: 16,
    paddingBottom: 96,
  },
  cardTitle: {
    color: '#F5F7FF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
  },
  cardSub: {
    color: '#B0BDD7',
    fontSize: 12,
    marginBottom: 10,
  },
  remainderCard: {
    marginTop: 20,
    borderColor: 'rgba(116, 214, 163, 0.32)',
  },
  remainderHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  remainderIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(116, 214, 163, 0.12)',
  },
  remainderPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1529',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#293A5C',
    paddingVertical: 12,
    marginBottom: 10,
  },
  remainderMetric: { flex: 1, alignItems: 'center' },
  remainderMetricValue: { color: '#74D6A3', fontSize: 16, fontWeight: '600' },
  remainderMetricLabel: { color: '#B0BDD7', fontSize: 10, marginTop: 3 },
  remainderDivider: { width: 1, height: 30, backgroundColor: '#293A5C' },
  remainderHint: { color: '#B0BDD7', fontSize: 11, lineHeight: 16, marginBottom: 14 },
  sectionHeader: {
    color: '#F5F7FF',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 10,
  },
  overviewEyebrow: { color: '#B0BDD7', fontSize: 13, fontWeight: '500' },
  overviewTitle: { color: '#F5F7FF', fontSize: 24, fontWeight: '700', marginTop: 3 },
  overviewSub: { color: '#B0BDD7', fontSize: 12, lineHeight: 18, marginTop: 4, marginBottom: 14 },
  overviewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 10 },
  overviewMetric: { flexGrow: 1, flexBasis: '46%', minWidth: 116, borderTopWidth: 1, borderColor: '#293A5C', paddingVertical: 12 },
  overviewMetricLabel: { color: '#B0BDD7', fontSize: 11, fontWeight: '700', marginTop: 9 },
  overviewMetricValue: { color: '#F5F7FF', fontSize: 19, fontWeight: '700', marginTop: 3 },
  overviewMetricMeta: { color: '#B0BDD7', fontSize: 10, lineHeight: 14, marginTop: 4 },
  healthRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderTopColor: '#293A5C' },
  healthLabel: { flex: 1, color: '#B0BDD7', fontSize: 12 },
  healthValue: { color: '#F5F7FF', fontSize: 12, fontWeight: '700' },
  notificationPolicyCard: { borderColor: 'rgba(232, 197, 125, 0.24)' },
  policyHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  policyText: { color: '#DBE3F7', fontSize: 12, lineHeight: 18 },
  policyMuted: { color: '#B0BDD7', fontSize: 11, lineHeight: 16, marginTop: 7 },
  overviewEmpty: { color: '#B0BDD7', fontSize: 12 },
  pendingOverviewCard: { paddingVertical: 12 },
  pendingOverviewRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pendingOverviewTitle: { color: '#DBE3F7', fontSize: 13, fontWeight: '600' },
  pendingOverviewMeta: { color: '#B0BDD7', fontSize: 10, marginTop: 3 },
  pendingOverviewAmount: { color: '#FDE68A', fontSize: 14, fontWeight: '700' },
  guestCard: { borderColor: 'rgba(116, 214, 163, 0.2)' },
  guestHeader: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10 },
  guestAvatar: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(116, 214, 163, 0.12)', alignItems: 'center', justifyContent: 'center' },
  guestHeaderCopy: { flex: 1, minWidth: 0 },
  guestName: { color: '#F5F7FF', fontSize: 15, fontWeight: '700' },
  guestMeta: { color: '#B0BDD7', fontSize: 10, marginTop: 3 },
  guestAmountBox: { alignItems: 'flex-end', gap: 5 },
  guestAmount: { color: '#BCEBD3', fontSize: 14, fontWeight: '700' },
  guestDetails: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#394B70' },
  guestStatRow: { flexDirection: 'row', gap: 7, marginBottom: 12 },
  guestStat: { flex: 1, minHeight: 52, borderRadius: 10, backgroundColor: '#121B32', alignItems: 'center', justifyContent: 'center' },
  guestStatValue: { color: '#BCEBD3', fontSize: 13, fontWeight: '700' },
  guestStatLabel: { color: '#9BAAC8', fontSize: 9, marginTop: 2 },
  guestDetailLabel: { color: '#9BAAC8', fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.7, marginTop: 8, marginBottom: 4 },
  guestDetailText: { color: '#DBE3F7', fontSize: 12, lineHeight: 17 },
  guestItemRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  guestItemChip: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, backgroundColor: 'rgba(116, 214, 163, 0.1)' },
  guestItemText: { color: '#BCEBD3', fontSize: 10, fontWeight: '700' },
  guestVisitRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#293A5C' },
  guestVisitTitle: { color: '#DBE3F7', fontSize: 12, fontWeight: '600' },
  guestVisitMeta: { color: '#B0BDD7', fontSize: 9, lineHeight: 13, marginTop: 2 },
  guestVisitAmount: { color: '#BCEBD3', fontSize: 12, fontWeight: '700' },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seasonRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  seasonDetails: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#394B70' },
  seasonStatRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 8 },
  seasonStatLabel: { color: '#B0BDD7', fontSize: 12, flex: 1 },
  seasonStatValue: { color: '#DBE3F7', fontSize: 12, fontWeight: '700', textAlign: 'right' },
  seasonExpenseRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#0D1529', borderRadius: 8, padding: 9, marginTop: 6 },
  seasonExpenseName: { color: '#DBE3F7', fontSize: 12, fontWeight: '700' },
  seasonExpenseDate: { color: '#B0BDD7', fontSize: 10, marginTop: 2 },
  seasonExpenseAmount: { color: '#C4BCFF', fontSize: 12, fontWeight: '600' },
  deleteSeasonButton: { height: 38, marginTop: 12, alignSelf: 'stretch' },
  seasonActionRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  seasonActionButton: { flex: 1, height: 38, paddingHorizontal: 8 },
  foodName: {
    color: '#F5F7FF',
    fontSize: 15,
    fontWeight: '700',
  },
  foodCategory: {
    color: '#B0BDD7',
    fontSize: 12,
    marginTop: 2,
  },
  foodActions: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
  },
  foodEditCard: {
    borderColor: '#5B4FDB',
  },
  archivedCard: {
    opacity: 0.55,
  },
  archivedText: {
    textDecorationLine: 'line-through',
  },
  memberCardRow: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
  },
  memberIdentity: { minWidth: 0, gap: 3 },
  memberActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  memberAction: { flexGrow: 1, flexBasis: 120, minWidth: 0, minHeight: 44, paddingHorizontal: 10 },
  memberNameText: {
    color: '#F5F7FF',
    fontSize: 15,
    fontWeight: '700',
  },
  memberEmailText: {
    color: '#B0BDD7',
    fontSize: 12,
  },
  memberJoined: {
    color: '#B0BDD7',
    fontSize: 10,
    marginTop: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#394B70',
  },
  statBox: {
    flexGrow: 1,
    flexBasis: 85,
    minWidth: 0,
    backgroundColor: '#0D1529',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statValue: {
    color: '#DBE3F7',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  statLabel: {
    color: '#B0BDD7',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
  },
  statPos: {
    color: '#74D6A3',
  },
  statNeg: {
    color: '#F87171',
  },
  editActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  auditAction: {
    color: '#C4BCFF',
    fontSize: 14,
    fontWeight: '700',
  },
  auditHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  auditRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  clearLogs: { color: '#FCA5A5', fontSize: 12, fontWeight: '700' },
  auditDetails: {
    color: '#DBE3F7',
    fontSize: 13,
    marginVertical: 2,
  },
  auditTime: {
    color: '#B0BDD7',
    fontSize: 11,
  },
  noLogs: {
    color: '#B0BDD7',
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 16,
  },
  categoryLabel: {
    color: '#DBE3F7',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  categoryPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0D1529',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: '#293A5C',
    marginBottom: 12,
  },
  categoryPickerText: {
    color: '#F5F7FF',
    fontSize: 15,
  },
  categoryPickerArrow: {
    color: '#5B4FDB',
    fontSize: 12,
  },
  categoryList: {
    backgroundColor: '#121B32',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#293A5C',
    marginBottom: 12,
    overflow: 'hidden',
  },
  categoryItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#394B70',
  },
  categoryItemActive: {
    backgroundColor: 'rgba(91, 79, 219, 0.15)',
  },
  categoryItemText: {
    color: '#DBE3F7',
    fontSize: 14,
  },
  categoryItemTextActive: {
    color: '#A89AFF',
    fontWeight: '700',
  },
  lockRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  lockChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#0D1529',
    borderWidth: 1,
    borderColor: '#293A5C',
  },
  lockChipActive: {
    backgroundColor: '#E83E3E',
    borderColor: '#E83E3E',
  },
  lockChipText: {
    color: '#B0BDD7',
    fontSize: 12,
    fontWeight: '600',
  },
  lockChipTextActive: {
    color: '#FFFFFF',
  },
  currencyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  currencyChip: {
    minWidth: 44,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#0D1529',
    borderWidth: 1,
    borderColor: '#293A5C',
  },
  currencyChipActive: {
    backgroundColor: '#5B4FDB',
    borderColor: '#5B4FDB',
  },
  currencyChipText: {
    color: '#B0BDD7',
    fontSize: 14,
    fontWeight: '700',
  },
  currencyChipTextActive: {
    color: '#FFFFFF',
  },
  roomInfoBox: {
    marginTop: 16,
    backgroundColor: '#0D1529',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#293A5C',
    padding: 12,
  },
  roomInfoLabel: {
    color: '#B0BDD7',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  roomInfoValue: {
    color: '#F5F7FF',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  roomInfoSub: {
    color: '#B0BDD7',
    fontSize: 11,
    marginTop: 4,
  },
});
