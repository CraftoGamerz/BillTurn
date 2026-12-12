export function sanitizeMoneyInput(value: string, decimalPlaces = 2): string {
  const cleaned = value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot < 0) return cleaned;
  const whole = cleaned.slice(0, firstDot) || '0';
  const decimal = cleaned.slice(firstDot + 1).replace(/\./g, '').slice(0, decimalPlaces);
  return `${whole}.${decimal}`;
}

export function parseMoneyInput(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export function normalizeMoneyInput(value: string, maximum = Number.POSITIVE_INFINITY): { text: string; amount: number } {
  if (!value.trim()) return { text: '', amount: 0 };
  const amount = Math.min(maximum, Math.round(parseMoneyInput(value) * 100) / 100);
  return { text: amount.toString(), amount };
}
