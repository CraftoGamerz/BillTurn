export type UserRole = "admin" | "member";
export type HomeMode = boolean; // true = home mode ON (excluded from default food selection)
export type SplitMethod = "equal" | "manual" | "auto-remaining";
export type ExpenseAmountMode = "per-person" | "split-total";
export type PaymentStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface Room {
  privacySchemaVersion?: number;
  id: string;
  name: string;
  currency: string;
  activeSeasonId: string;
  createdAt: number;
  ownerIds: string[];
  isDeleted?: boolean;
  roomRules?: RoomRules;
  lastElectricityEndDate?: number;
  lastElectricitySeasonId?: string;
}

export interface Member {
  id: string; // Document ID: `${roomId}_${userId}`
  roomId: string;
  userId: string;
  displayName: string;
  role: UserRole;
  canViewAllExpenses?: boolean;
  canManageHomeMode?: boolean;
  gmail: string;
  homeMode: HomeMode;
  avatarUrl: string | null;
  dueRemindersEnabled?: boolean;
  pushToken?: string | null;
  isActive: boolean;
  joinedAt: number;
  onboardedAt?: number;
  removedAt?: unknown;
}

export interface FoodCatalogItem {
  id: string;
  roomId: string;
  name: string;
  category: string;
  defaultPrice: number | null;
  isActive: boolean;
}

export interface FoodOverride {
  foodId: string | null;
  name: string;
  price: number;
  quantity?: number;
  extraAmount?: number;
}

export interface ExpenseConsumer {
  memberId: string; // memberId or userId
  extraAmount: number;
  quantity?: number;
  // Extra catalog items selected only for this person. The master item remains
  // their primary selection; these are charged in addition to it.
  additionalFoods?: FoodOverride[];
  overrideFood?: FoodOverride;
}

export interface ExpenseItem {
  payerAllocations?: PayerAllocation[];
  lineId?: string;
  parentLineId?: string;
  assignedAmounts?: PayerAllocation[];
  foodId: string | null;
  name: string;
  basePrice: number;
  // Legacy expenses omit this and keep the original per-person behaviour.
  amountMode?: ExpenseAmountMode;
  consumers: ExpenseConsumer[];
}

export interface ExpenseGuest {
  historyDeleted?: boolean;
  id: string;
  name: string;
  // A guest is expense-scoped, never a room member. Their share is treated as
  // consumption by this real member when balances are calculated.
  sponsorMemberId: string;
}

export interface PayerAllocation {
  memberId: string;
  amount: number;
}

export interface Expense {
  kind?: 'loan';
  settledByPaymentId?: string;
  note?: string;
  involvedMemberIds?: string[];
  id: string;
  roomId: string;
  seasonId: string;
  title: string;
  date: number;
  createdAt: number;
  createdBy: string;
  splitMethod: SplitMethod;
  total: number;
  items: ExpenseItem[];
  payerIds: string[];
  payerAllocations?: PayerAllocation[];
  guests?: ExpenseGuest[];
  isUtility?: boolean;
  utilitySettlementVersion?: 1;
  utilityPeriodStart?: string;
  utilityPeriodEnd?: string;
}

export interface PendingItemDebt {
  sourceSeasonId?: string;
  expenseId: string;
  expenseTitle: string;
  date: number;
  debtorMemberId: string;
  creditorMemberId: string;
  originalShareAmount: number;
  alreadyPaidAmount: number;
  pendingAmount: number;
  description?: string;
}

export interface PaymentAllocation {
  expenseId: string;
  allocatedAmount: number;
  remainingExpenseDebt: number;
}

export interface Payment {
  reviewedAt?: number;
  settlementExpenseIds?: string[];
  settlementVersion?: 2;
  approvedAt?: number;
  involvedMemberIds?: string[];
  id: string;
  roomId: string;
  seasonId?: string;
  fromMemberId: string; // `${roomId}_${userId}`
  toMemberId: string;   // `${roomId}_${userId}`
  amount: number;
  creditAmount?: number;
  method: string;
  status: PaymentStatus;
  allocations: PaymentAllocation[];
  // Opposite-direction expense debts cleared as part of a net settlement.
  // Keeping these itemized makes the pair balance deterministic on every device.
  offsetAllocations?: PaymentAllocation[];
  note?: string;
  isAdminAdjustment?: boolean;
  approvedByMemberId?: string;
  createdAt: number;
}

export interface Task {
  timezoneOffsetMinutes?: number;
  id: string;
  roomId: string;
  title: string;
  rotationMemberIds: string[]; // memberIds
  currentTurnMemberId: string; // memberId
  status: "pending" | "done";
  daysPerTurn: number; // e.g. 1, 2, 7
  activeDays?: number[]; // 0 = Sunday through 6 = Saturday; omitted means every day
  rotationStartDate: number;
  lastUpdated?: number;
}

export interface Season {
  id: string;
  roomId: string;
  name: string;
  startDate: number;
  endDate: number | null;
  isActive: boolean;
}

export interface AuditLog {
  id: string;
  roomId: string;
  action: string;
  memberId: string;
  timestamp: number;
  details?: string;
  involvedMemberIds?: string[];
}

export interface RoomRules {
  seasonTheme?: import('../theme/palettes').SeasonTheme;
  features?: import('../services/featurePolicy').FeatureFlags;
  overdueDays?: number;
  overdueRecoveryPercent?: number;
  expenseEditWindowHours?: number;
  spendingLimit: number;
  approvalThreshold: number;
  lockedCategories: string[];
}
