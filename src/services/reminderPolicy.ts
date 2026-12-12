export const REMINDER_INTERVAL = 3 * 24 * 60 * 60 * 1000;
export function reminderDue(now: number, lastAttemptAt: number | undefined, oldestDebtAt: number, amount: number, enabled = true) {
 return enabled && Number.isFinite(amount) && amount >= 0.01 && oldestDebtAt > 0 && now - (lastAttemptAt || oldestDebtAt) >= REMINDER_INTERVAL;
}
export function reminderCopy(slot: number) {
 const lines = ['Your shared bill is patiently waiting. Sadly, it cannot pay itself. Tap to review your dues.', 'Tiny nudge from your wallet: there are shared dues to settle. Tap when you have a moment.', 'Roommate maths called. A little balance still needs your attention. Tap to review.'];
 return lines[Math.abs(slot)%lines.length];
}
