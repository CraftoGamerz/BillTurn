/** Formats an amount with the room currency, 2 decimals. */
export function formatMoney(amount: number, currency = '₹'): string {
  return `${currency}${amount.toFixed(2)}`;
}
