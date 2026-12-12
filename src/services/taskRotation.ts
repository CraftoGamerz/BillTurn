import { Task } from '../types';

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKENDS = [0, 6];

export function countScheduledDays(from: number, to: number, activeDays: number[], timezoneOffsetMinutes?: number): number {
  if (timezoneOffsetMinutes !== undefined) {
    const start = Math.floor((from - timezoneOffsetMinutes * 60000) / 86400000);
    const end = Math.floor((to - timezoneOffsetMinutes * 60000) / 86400000);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
    const scheduled = new Set(activeDays.length ? activeDays : EVERY_DAY);
    const fullWeeks = Math.floor((end - start) / 7);
    let count = fullWeeks * scheduled.size;
    for (let day = start + fullWeeks * 7 + 1; day <= end; day++) {
      if (scheduled.has(new Date(day * 86400000).getUTCDay())) count++;
    }
    return count;
  }
  const scheduled = activeDays.length ? activeDays : EVERY_DAY;
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  let count = 0;
  for (let day = new Date(start); day <= end;) {
    day.setDate(day.getDate() + 1);
    if (day > end) break;
    if (scheduled.includes(day.getDay())) count += 1;
  }
  return count;
}

export function nextTaskRotationDate(task: Task): number {
  if (task.timezoneOffsetMinutes !== undefined) {
    const offset = task.timezoneOffsetMinutes * 60000;
    const startDay = Math.floor(((task.lastUpdated ?? task.rotationStartDate) - offset) / 86400000);
    const days = task.activeDays?.length ? task.activeDays : EVERY_DAY;
    const required = Math.max(1, Math.floor(task.daysPerTurn || 1));
    let counted = 0;
    for (let n = 1; n <= required * 7 + 7; n++) {
      if (days.includes(new Date((startDay + n) * 86400000).getUTCDay())) counted++;
      if (counted >= required) return (startDay + n) * 86400000 + offset;
    }
  }
  const scheduled = task.activeDays?.length ? task.activeDays : EVERY_DAY;
  const requiredDays = Math.max(1, Math.floor(task.daysPerTurn || 1));
  const anchor = new Date(task.lastUpdated ?? task.rotationStartDate);
  anchor.setHours(0, 0, 0, 0);
  let counted = 0;
  const cursor = new Date(anchor);
  // At most seven calendar days are needed per scheduled day. The explicit
  // bound protects rendering if a malformed legacy task has no valid days.
  for (let attempts = 0; attempts < requiredDays * 7 + 7; attempts += 1) {
    cursor.setDate(cursor.getDate() + 1);
    if (scheduled.includes(cursor.getDay())) counted += 1;
    if (counted >= requiredDays) return cursor.getTime();
  }
  return cursor.getTime();
}

export function rotateFromMember(rotationMemberIds: string[], startingMemberId: string | null): string[] {
  const uniqueIds = Array.from(new Set(rotationMemberIds));
  const startIndex = startingMemberId ? uniqueIds.indexOf(startingMemberId) : -1;
  return startIndex > 0
    ? [...uniqueIds.slice(startIndex), ...uniqueIds.slice(0, startIndex)]
    : uniqueIds;
}
