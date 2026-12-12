import type { PayerAllocation } from '../types';
import { calculatePayerAllocations } from './expenseService';

/** Only an untouched new item's implicit self payer gets radio-like replacement. */
export function selectItemPayer(selected: string[], memberId: string, replaceDefault: boolean): string[] {
  if (replaceDefault) return [memberId];
  return selected.includes(memberId)
    ? selected.filter(id => id !== memberId)
    : [...selected, memberId];
}

/** Keep explicit contributions intact. A sole payer or an equal split follows the item total. */
export function allocationsForItemTotal(total: number, allocations: PayerAllocation[], equal: boolean) {
  return equal || allocations.length === 1
    ? calculatePayerAllocations(total, allocations.map(row => row.memberId), 'equal')
    : allocations;
}

