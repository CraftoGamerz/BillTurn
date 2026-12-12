import { Expense } from '../types';
import { calculateConsumerCost, roundMoney } from './expenseService';

export interface GuestVisitInsight {
  expenseId: string;
  expenseTitle: string;
  date: number;
  amount: number;
  sponsorMemberIds: string[];
  itemNames: string[];
}

export interface GuestInsight {
  key: string;
  displayName: string;
  totalAmount: number;
  visitCount: number;
  entryCount: number;
  latestDate: number;
  sponsorMemberIds: string[];
  itemNames: string[];
  visits: GuestVisitInsight[];
}

export function normalizeGuestName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US');
}

export function buildGuestInsights(expenses: Expense[]): GuestInsight[] {
  const aggregates = new Map<string, {
    displayName: string;
    entryCount: number;
    sponsors: Set<string>;
    items: Set<string>;
    visits: Map<string, {
      expenseTitle: string;
      date: number;
      amount: number;
      sponsors: Set<string>;
      items: Set<string>;
    }>;
  }>();

  expenses.forEach((expense) => {
    (expense.guests || []).forEach((guest) => {
      if (guest.historyDeleted) return;
      const key = normalizeGuestName(guest.name);
      if (!key) return;
      const displayName = guest.name.trim().replace(/\s+/g, ' ');
      const aggregate = aggregates.get(key) || {
        displayName,
        entryCount: 0,
        sponsors: new Set<string>(),
        items: new Set<string>(),
        visits: new Map(),
      };
      aggregate.entryCount += 1;
      aggregate.sponsors.add(guest.sponsorMemberId);

      let guestAmount = 0;
      const guestItemNames = new Set<string>();
      expense.items.forEach((item) => {
        const consumer = item.consumers.find((entry) => entry.memberId === guest.id);
        if (!consumer) return;
        guestAmount += calculateConsumerCost(item, guest.id);
        guestItemNames.add(consumer.overrideFood?.name?.trim() || item.name.trim() || 'Item');
        (consumer.additionalFoods || []).forEach((food) => guestItemNames.add(food.name.trim() || 'Item'));
      });
      guestItemNames.forEach((name) => aggregate.items.add(name));

      const visit = aggregate.visits.get(expense.id) || {
        expenseTitle: expense.title,
        date: expense.date,
        amount: 0,
        sponsors: new Set<string>(),
        items: new Set<string>(),
      };
      visit.amount = roundMoney(visit.amount + guestAmount);
      visit.date = Math.max(visit.date, expense.date);
      visit.sponsors.add(guest.sponsorMemberId);
      guestItemNames.forEach((name) => visit.items.add(name));
      aggregate.visits.set(expense.id, visit);
      aggregates.set(key, aggregate);
    });
  });

  return Array.from(aggregates, ([key, aggregate]) => {
    const visits = Array.from(aggregate.visits, ([expenseId, visit]) => ({
      expenseId,
      expenseTitle: visit.expenseTitle,
      date: visit.date,
      amount: visit.amount,
      sponsorMemberIds: Array.from(visit.sponsors).sort(),
      itemNames: Array.from(visit.items).sort((left, right) => left.localeCompare(right)),
    })).sort((left, right) => right.date - left.date || right.expenseId.localeCompare(left.expenseId));
    return {
      key,
      displayName: aggregate.displayName,
      totalAmount: roundMoney(visits.reduce((sum, visit) => sum + visit.amount, 0)),
      visitCount: visits.length,
      entryCount: aggregate.entryCount,
      latestDate: visits[0]?.date || 0,
      sponsorMemberIds: Array.from(aggregate.sponsors).sort(),
      itemNames: Array.from(aggregate.items).sort((left, right) => left.localeCompare(right)),
      visits,
    };
  }).sort((left, right) => right.totalAmount - left.totalAmount || left.displayName.localeCompare(right.displayName));
}
