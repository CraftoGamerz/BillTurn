import test from 'node:test';
import assert from 'node:assert/strict';
import { dailySummary, buildMonotonePath } from '../src/services/chartMath';

test('daily expense graph uses a smooth cubic path instead of zig-zag lines', () => {
  const path = buildMonotonePath([
    { x: 0, y: 100 },
    { x: 20, y: 20 },
    { x: 40, y: 80 },
    { x: 60, y: 30 },
  ]);
  assert.match(path, /^M 0 100 C /);
  assert.equal((path.match(/ C /g) || []).length, 3);
  assert.equal(path.includes('NaN'), false);
  assert.equal(path.includes('Infinity'), false);
});

test('flat and single-point graph data remain finite', () => {
  assert.equal(buildMonotonePath([{ x: 12, y: 30 }]), 'M 12 30');
  assert.equal(buildMonotonePath([]), '');
  assert.equal(buildMonotonePath([{ x: 0, y: 40 }, { x: 20, y: 40 }]).includes('NaN'), false);
});

test('daily bars use cents, include quiet days, and jump to the latest tied peak',()=>{
  const result=dailySummary([0,0.15,0.3,0.1+0.2].map(amount=>({amount})));
  assert.deepEqual(result,{total:0.75,average:0.19,peakIndex:3,ratios:[0,0.5,1,1]});
  assert.equal(dailySummary([]).peakIndex,-1);
  assert.deepEqual(dailySummary([{amount:0}]).ratios,[0]);
});
