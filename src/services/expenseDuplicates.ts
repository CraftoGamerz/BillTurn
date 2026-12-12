import { Expense, ExpenseGuest, ExpenseItem } from '../types';

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
const day = (date: number) => { const d = new Date(date); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const cents = (n: number) => Math.round(n * 100);

// Per-consumer signatures also recognize a food entered as an additional item
// on an earlier bill. IDs, title, author and array order do not define a purchase.
function signatures(items: ExpenseItem[], guests: ExpenseGuest[]) {
  return items.flatMap(item => item.consumers.flatMap((consumer, index) => {
    const guest = guests.find(g => g.id === consumer.memberId);
    const person = guest ? `guest:${normalize(guest.name)}:${guest.sponsorMemberId}` : consumer.memberId;
    const shared = item.amountMode === 'split-total';
    const food = shared ? undefined : consumer.overrideFood;
    const quantity = shared ? 1 : consumer.quantity || 1;
    const totalCents = cents(item.basePrice);
    const price = shared
      ? (Math.floor(totalCents / item.consumers.length) + (index < totalCents % item.consumers.length ? 1 : 0)) / 100
      : food?.price ?? item.basePrice;
    const entries = [{ name: food?.name || item.name, price, quantity, extraAmount: consumer.extraAmount },
      ...(consumer.additionalFoods || []).map(f => ({ ...f, quantity: f.quantity || 1 }))];
    return entries.map(f => ({ name: f.name, key: JSON.stringify([person, normalize(f.name), cents(f.price), f.quantity, cents(f.extraAmount || 0)]) }));
  }));
}

export function findDuplicateItems(candidate: Pick<Expense, 'id' | 'seasonId' | 'date' | 'items' | 'guests'>, history: Expense[]) {
  const previous = new Set(history.filter(e => e.id !== candidate.id && e.seasonId === candidate.seasonId && day(e.date) === day(candidate.date))
    .flatMap(e => signatures(e.items, e.guests || []).map(s => s.key)));
  return [...new Set(signatures(candidate.items, candidate.guests || []).filter(s => previous.has(s.key)).map(s => s.name))];
}
