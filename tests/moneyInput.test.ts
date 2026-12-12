import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeMoneyInput, parseMoneyInput, sanitizeMoneyInput } from '../src/services/moneyInput';

test('payer amount input preserves partial decimal text while typing', () => {
  assert.equal(sanitizeMoneyInput('1.'), '1.');
  assert.equal(sanitizeMoneyInput('.5'), '0.5');
  assert.equal(sanitizeMoneyInput('12.345'), '12.34');
  assert.equal(sanitizeMoneyInput('1,2'), '1.2');
  assert.equal(sanitizeMoneyInput(''), '');
});

test('payer amount input parses safely and normalizes only on commit', () => {
  assert.equal(parseMoneyInput('1.'), 1);
  assert.deepEqual(normalizeMoneyInput('1.'), { text: '1', amount: 1 });
  assert.deepEqual(normalizeMoneyInput('500', 360), { text: '360', amount: 360 });
  assert.deepEqual(normalizeMoneyInput(''), { text: '', amount: 0 });
});
