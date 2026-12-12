import test from 'node:test';
import assert from 'node:assert/strict';
import { countScheduledDays, nextTaskRotationDate, rotateFromMember, WEEKDAYS } from '../src/services/taskRotation';
import { Task } from '../src/types';

test('rotation order can start from any selected member without losing anyone', () => {
  assert.deepEqual(rotateFromMember(['a', 'b', 'c'], 'b'), ['b', 'c', 'a']);
  assert.deepEqual(rotateFromMember(['a', 'b', 'a'], 'a'), ['a', 'b']);
});

test('weekday schedules skip weekends for next turn and overdue counting', () => {
  const friday = new Date(2026, 7, 28, 10).getTime();
  const monday = new Date(2026, 7, 31, 10).getTime();
  const task: Task = {
    id: 'task', roomId: 'room', title: 'Clean', rotationMemberIds: ['a', 'b'],
    currentTurnMemberId: 'a', status: 'pending', daysPerTurn: 1,
    activeDays: WEEKDAYS, rotationStartDate: friday, lastUpdated: friday,
  };
  assert.equal(new Date(nextTaskRotationDate(task)).getDay(), 1);
  assert.equal(countScheduledDays(friday, monday, WEEKDAYS), 1);
});
test('stored timezone schedule counts the same midnight boundary on every host', () => {
  const from = Date.parse('2026-10-08T18:29:00Z');
  const to = Date.parse('2026-10-08T18:31:00Z');
  assert.equal(countScheduledDays(from, to, [5], -330), 1);
  assert.equal(countScheduledDays(from, to, [5], 0), 0);
});
