import { Expense, ExpenseItem, FoodCatalogItem, FoodOverride, PayerAllocation, SplitMethod, Payment } from '../types';

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

function moneyToCents(value: number | undefined | null): number {
  return Math.max(0, Math.round((Number.isFinite(value || 0) ? value || 0 : 0) * 100));
}

function centsToMoney(value: number): number {
  return value / 100;
}

function positiveAmount(value: number | undefined | null): number {
  return Math.max(0, Number.isFinite(value || 0) ? value || 0 : 0);
}

function normalizeFood(food: FoodOverride): FoodOverride {
  return {
    foodId: food.foodId || null,
    name: food.name?.trim() || 'Item',
    price: roundMoney(positiveAmount(food.price)),
    quantity: Math.max(1, Math.floor(food.quantity || 1)),
    extraAmount: roundMoney(positiveAmount(food.extraAmount)),
  };
}

export function normalizeExpenseItems(items: ExpenseItem[]): ExpenseItem[] {
  return items
    .map((item) => ({
      ...(item.lineId ? { lineId: item.lineId } : {}),
      ...(item.payerAllocations ? { payerAllocations: item.payerAllocations.map(a => ({ memberId: a.memberId, amount: roundMoney(a.amount) })) } : {}),
      ...(item.parentLineId ? { parentLineId: item.parentLineId } : {}),
      ...(item.assignedAmounts ? { assignedAmounts: item.assignedAmounts.map(a => ({ ...a, amount: roundMoney(a.amount) })) } : {}),
      foodId: item.foodId || null,
      name: item.name?.trim() || 'Item',
      basePrice: roundMoney(positiveAmount(item.basePrice)),
      ...(item.amountMode ? { amountMode: item.amountMode } : {}),
      consumers: (item.consumers || []).map((consumer) => ({
        memberId: consumer.memberId,
        extraAmount: roundMoney(positiveAmount(consumer.extraAmount)),
        quantity: Math.max(1, Math.floor(consumer.quantity || 1)),
        additionalFoods: (consumer.additionalFoods || []).map(normalizeFood),
        ...(consumer.overrideFood ? { overrideFood: normalizeFood(consumer.overrideFood) } : {}),
      })),
    }))
    .filter((item) => item.consumers.length > 0);
}

function calculatePrimaryCostCentsAtIndex(item: ExpenseItem, consumerIndex: number): number {
  const consumer = item.consumers[consumerIndex];
  if (!consumer) return 0;

  // In split-total mode basePrice is the price of one shared item, not a
  // per-person price. Divide in cents so the consumer rows always add back to
  // the exact base price; persisted consumer order owns the deterministic
  // remainder pennies.
  if (item.amountMode === 'split-total') {
    const consumerCount = item.consumers.length;
    if (!consumerCount) return 0;
    const basePriceCents = moneyToCents(item.basePrice);
    const equalShareCents = Math.floor(basePriceCents / consumerCount);
    const remainderCents = basePriceCents % consumerCount;
    return equalShareCents + (consumerIndex < remainderCents ? 1 : 0);
  }

  const quantity = Math.max(1, consumer.quantity || 1);
  return moneyToCents(consumer.overrideFood?.price ?? item.basePrice) * quantity;
}

function calculateConsumerCostAtIndex(item: ExpenseItem, consumerIndex: number): number {
  const consumer = item.consumers[consumerIndex];
  if (!consumer) return 0;
  if (item.assignedAmounts) return item.assignedAmounts.find(a => a.memberId === consumer.memberId)?.amount || 0;
  const additionalCents = (consumer.additionalFoods || []).reduce(
    (sum, food) => sum
      + moneyToCents(food.price) * Math.max(1, food.quantity || 1)
      + moneyToCents(food.extraAmount),
    0
  );
  return centsToMoney(
    calculatePrimaryCostCentsAtIndex(item, consumerIndex)
      + additionalCents
      + moneyToCents(consumer.extraAmount)
  );
}

export function calculateConsumerCost(item: ExpenseItem, consumerMemberId: string): number {
  const consumerIndex = item.consumers.findIndex((consumer) => consumer.memberId === consumerMemberId);
  return consumerIndex < 0 ? 0 : calculateConsumerCostAtIndex(item, consumerIndex);
}

export function calculateItemTotal(item: ExpenseItem): number {
  return roundMoney(item.consumers.reduce(
    (sum, _consumer, consumerIndex) => sum + calculateConsumerCostAtIndex(item, consumerIndex),
    0
  ));
}

export function settlementEligible(expense: Pick<Expense, 'isUtility' | 'utilitySettlementVersion'>): boolean {
  return !expense.isUtility || expense.utilitySettlementVersion === 1;
}

export function calculateExpenseTotal(items: ExpenseItem[]): number {
  return roundMoney(items.reduce((sum, item) => sum + calculateItemTotal(item), 0));
}

export function calculateCategoryTotals(expenses: Expense[], foodCatalog: FoodCatalogItem[]): Record<string, number> {
  const categoryById = new Map(foodCatalog.map((food) => [food.id, food.category]));
  const totals: Record<string, number> = {};
  const add = (category: string, amount: number) => {
    totals[category] = roundMoney((totals[category] || 0) + amount);
  };

  expenses.forEach((expense) => {
    if (expense.isUtility) {
      add('Electricity', expense.total);
      return;
    }

    expense.items.forEach((item) => {
      item.consumers.forEach((consumer, consumerIndex) => {
        const primaryFood = item.amountMode === 'split-total' ? undefined : consumer.overrideFood;
        const primaryCategory = primaryFood?.foodId
          ? categoryById.get(primaryFood.foodId) || 'Food'
          : categoryById.get(item.foodId || '') || 'Food';
        const primaryAmount = centsToMoney(calculatePrimaryCostCentsAtIndex(item, consumerIndex));
        add(primaryCategory, roundMoney(primaryAmount + (consumer.extraAmount || 0)));

        (consumer.additionalFoods || []).forEach((food) => {
          const category = categoryById.get(food.foodId || '') || 'Food';
          add(category, roundMoney(((food.price || 0) * Math.max(1, food.quantity || 1)) + (food.extraAmount || 0)));
        });
      });
    });
  });

  return totals;
}

export function calculateMemberCategoryTotals(expenses: Expense[], foodCatalog: FoodCatalogItem[], memberId: string): Record<string, number> {
  const categoryById = new Map(foodCatalog.map((food) => [food.id, food.category]));
  const totals: Record<string, number> = {};
  const add = (category: string, amount: number) => {
    totals[category] = roundMoney((totals[category] || 0) + amount);
  };

  expenses.forEach((expense) => {
    const guestSponsors = new Map((expense.guests || []).map((guest) => [guest.id, guest.sponsorMemberId]));
    const accountMemberId = (participantId: string) => guestSponsors.get(participantId) || participantId;
    if (expense.isUtility) {
      const share = expense.items.reduce((sum, item) => sum + item.consumers.reduce(
        (itemSum, consumer, consumerIndex) => accountMemberId(consumer.memberId) === memberId
          ? itemSum + calculateConsumerCostAtIndex(item, consumerIndex)
          : itemSum,
        0
      ), 0);
      if (share > 0) add('Electricity', share);
      return;
    }

    expense.items.forEach((item) => {
      item.consumers.forEach((consumer, consumerIndex) => {
        if (accountMemberId(consumer.memberId) !== memberId) return;
        const primaryFood = item.amountMode === 'split-total' ? undefined : consumer.overrideFood;
        const primaryCategory = primaryFood?.foodId
          ? categoryById.get(primaryFood.foodId) || 'Food'
          : categoryById.get(item.foodId || '') || 'Food';
        if (item.assignedAmounts) { add(primaryCategory, calculateConsumerCostAtIndex(item, consumerIndex)); return; }
        const primaryAmount = centsToMoney(calculatePrimaryCostCentsAtIndex(item, consumerIndex));
        add(primaryCategory, roundMoney(primaryAmount + (consumer.extraAmount || 0)));
        (consumer.additionalFoods || []).forEach((food) => {
          add(categoryById.get(food.foodId || '') || 'Food', roundMoney((food.price || 0) * Math.max(1, food.quantity || 1) + (food.extraAmount || 0)));
        });
      });
    });
  });

  return totals;
}

/** Amount consumed by each real room member for one expense.
 * Expense-scoped guest consumption is charged to that guest's sponsor. */
export function calculateExpenseMemberShares(expense: Pick<Expense, 'items' | 'guests'>): Record<string, number> {
  const guestSponsors = new Map((expense.guests || []).map((guest) => [guest.id, guest.sponsorMemberId]));
  const shareCents = new Map<string, number>();

  expense.items.forEach((item) => {
    item.consumers.forEach((consumer, consumerIndex) => {
      const accountMemberId = guestSponsors.get(consumer.memberId) || consumer.memberId;
      const costCents = moneyToCents(calculateConsumerCostAtIndex(item, consumerIndex));
      shareCents.set(accountMemberId, (shareCents.get(accountMemberId) || 0) + costCents);
    });
  });

  return Object.fromEntries(
    Array.from(shareCents, ([accountMemberId, cents]) => [accountMemberId, centsToMoney(cents)])
  );
}

export function aggregateItemPayers(items: ExpenseItem[]): PayerAllocation[] {
  const sums = new Map<string, number>();
  for (const item of items) for (const a of item.payerAllocations || []) sums.set(a.memberId, (sums.get(a.memberId) || 0) + Math.round(a.amount * 100));
  return [...sums].sort(([a], [b]) => a.localeCompare(b)).map(([memberId, amount]) => ({ memberId, amount: amount / 100 }));
}

export function calculateExpensePaidAmounts(expense: Expense): Record<string, number> {
  if (expense.items.length && expense.items.every(i => i.payerAllocations !== undefined)) return Object.fromEntries(aggregateItemPayers(expense.items).map(a => [a.memberId, a.amount]));
  const payerIds = Array.from(new Set(expense.payerIds || []));
  const payerIdSet = new Set(payerIds);
  const paidCents = new Map<string, number>();
  const allocations = expense.payerAllocations?.length
    ? expense.payerAllocations
    : calculatePayerAllocations(expense.total, payerIds, 'equal');

  allocations.forEach((allocation) => {
    if (!payerIdSet.has(allocation.memberId)) return;
    paidCents.set(
      allocation.memberId,
      (paidCents.get(allocation.memberId) || 0) + moneyToCents(allocation.amount)
    );
  });

  return Object.fromEntries(
    Array.from(paidCents, ([payerMemberId, cents]) => [payerMemberId, centsToMoney(cents)])
  );
}

export interface ExpenseDebtTransfer {
  debtorMemberId: string;
  creditorMemberId: string;
  amount: number;
}

/**
 * Builds the canonical per-expense debt matrix.
 *
 * Every participant first covers their own consumption with what they paid.
 * Only a positive remainder can make somebody a creditor, so an underpaying
 * co-payer can never be made responsible for another participant's debt.
 * Matching is done in integer cents and member-id order for deterministic,
 * device-independent results with no reciprocal transfers.
 */
export function calculateExpenseDebtTransfers(expense: Expense): ExpenseDebtTransfer[] {
  if (!settlementEligible(expense)) return [];
  if (expense.items.length && expense.items.every(i => i.payerAllocations !== undefined)) {
    const pairs = new Map<string, ExpenseDebtTransfer>();
    for (const item of expense.items) {
      const { payerAllocations, ...line } = item;
      const transfers = calculateExpenseDebtTransfers({ ...expense, items: [line], total: calculateItemTotal(item), payerIds: payerAllocations!.map(a => a.memberId), payerAllocations });
      for (const t of transfers) {
        const ids = [t.debtorMemberId, t.creditorMemberId].sort();
        const key = JSON.stringify(ids);
        const old = pairs.get(key)?.amount || 0;
        pairs.set(key, { debtorMemberId: ids[0], creditorMemberId: ids[1], amount: roundMoney(old + (t.debtorMemberId === ids[0] ? t.amount : -t.amount)) });
      }
    }
    return [...pairs.values()].filter(t => t.amount !== 0).map(t => t.amount > 0 ? t : ({ debtorMemberId: t.creditorMemberId, creditorMemberId: t.debtorMemberId, amount: -t.amount }));
  }

  const shares = calculateExpenseMemberShares(expense);
  const paid = calculateExpensePaidAmounts(expense);
  const accountMemberIds = Array.from(new Set([...Object.keys(shares), ...Object.keys(paid)]));
  const positions = accountMemberIds.map((memberId) => ({
    memberId,
    cents: moneyToCents(paid[memberId]) - moneyToCents(shares[memberId]),
  }));
  const byMemberId = (left: { memberId: string }, right: { memberId: string }) => (
    left.memberId < right.memberId ? -1 : left.memberId > right.memberId ? 1 : 0
  );
  const debtors = positions
    .filter((position) => position.cents < 0)
    .map((position) => ({ memberId: position.memberId, cents: -position.cents }))
    .sort(byMemberId);
  const creditors = positions
    .filter((position) => position.cents > 0)
    .map((position) => ({ ...position }))
    .sort(byMemberId);
  const transfers: ExpenseDebtTransfer[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const transferCents = Math.min(debtor.cents, creditor.cents);
    if (transferCents > 0) {
      transfers.push({
        debtorMemberId: debtor.memberId,
        creditorMemberId: creditor.memberId,
        amount: centsToMoney(transferCents),
      });
    }
    debtor.cents -= transferCents;
    creditor.cents -= transferCents;
    if (debtor.cents === 0) debtorIndex += 1;
    if (creditor.cents === 0) creditorIndex += 1;
  }

  return transfers;
}

export function calculateMemberNet(expenses: Expense[], memberId: string, payments: Payment[] = []) {
  expenses = [...new Map(expenses.map(e => [e.id, e])).values()];
  payments = [...new Map(payments.map(p => [p.id, p])).values()];
  let spent = 0;
  let consumed = 0;
  expenses.forEach((e) => {
    if (!settlementEligible(e)) return;
    spent += calculateExpensePaidAmounts(e)[memberId] || 0;
    consumed += calculateExpenseMemberShares(e)[memberId] || 0;
  });
  let net = spent - consumed;
  payments.forEach((p) => {
    if (p.status === 'approved') {
      if (p.fromMemberId === memberId) net += p.amount;
      if (p.toMemberId === memberId) net -= p.amount;
    }
  });
  spent = roundMoney(spent);
  consumed = roundMoney(consumed);
  return { spent, consumed, net: roundMoney(net) };
}

export function calculatePayerAllocations(
  total: number,
  payerIds: string[],
  splitMethod: SplitMethod,
  manualAllocations?: Record<string, number>
): PayerAllocation[] {
  if (!payerIds.length) return [];

  if (splitMethod === 'equal') {
    const totalCents = moneyToCents(total);
    const rounded = Math.round(totalCents / payerIds.length);
    if (rounded * (payerIds.length - 1) <= totalCents) return payerIds.map((memberId, index) => ({ memberId, amount: (index === payerIds.length - 1 ? totalCents - rounded * index : rounded) / 100 }));
    const base = Math.floor(totalCents / payerIds.length);
    const remainder = totalCents % payerIds.length;
    return payerIds.map((memberId, idx) => {
      return { memberId, amount: (base + (idx < remainder ? 1 : 0)) / 100 };
    });
  }

  if (splitMethod === 'auto-remaining') {
    const primaryPayerId = payerIds[0];
    if (payerIds.length === 1) return [{ memberId: primaryPayerId, amount: roundMoney(total) }];

    const totalCents = moneyToCents(total);
    const primaryCents = Math.min(totalCents, moneyToCents(manualAllocations?.[primaryPayerId]));
    const remainingCents = totalCents - primaryCents;
    const otherCount = payerIds.length - 1;
    const equalCents = Math.floor(remainingCents / otherCount);
    const remainderCents = remainingCents % otherCount;

    return payerIds.map((id, index) => ({
      memberId: id,
      amount: index === 0
        ? centsToMoney(primaryCents)
        : centsToMoney(equalCents + (index - 1 < remainderCents ? 1 : 0)),
    }));
  }

  return payerIds.map((memberId) => ({
    memberId,
    amount: roundMoney(manualAllocations?.[memberId] ?? 0),
  }));
}
