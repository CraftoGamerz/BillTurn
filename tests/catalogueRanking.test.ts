import test from 'node:test';
import assert from 'node:assert/strict';
import { rankCatalogueByUsage } from '../src/services/catalogueRanking';
import { Expense, ExpenseItem, FoodCatalogItem } from '../src/types';

const food = (id: string, name = id): FoodCatalogItem => ({ id, name, roomId: 'room', category: 'Food', defaultPrice: 10, isActive: true });
const item = (id: string | null, name = id || ''): ExpenseItem => ({ foodId: id, name, basePrice: 10, consumers: [{ memberId: 'm', extraAmount: 0 }] });
const expense = (items: ExpenseItem[], createdAt = 1, isUtility = false): Pick<Expense, 'items' | 'createdAt' | 'date' | 'isUtility'> => ({ items, createdAt, date: 0, isUtility });
const ids = (catalogue: FoodCatalogItem[], history: ReturnType<typeof expense>[]) => rankCatalogueByUsage(catalogue, history).map(f => f.id);

test('catalogue usage ranks frequency before recency; never mutates inputs', () => {
  const catalogue = [food('apple'), food('tea'), food('rice')];
  const history = [expense([item('rice')], 1), expense([item('rice')], 2), expense([item('tea')], 100)];
  const original = JSON.stringify({ catalogue, history });
  assert.deepEqual(ids(catalogue, history), ['rice', 'tea', 'apple']);
  assert.equal(JSON.stringify({ catalogue, history }), original);
  assert.deepEqual(ids(catalogue, history.slice(0, 1)), ['rice', 'apple', 'tea']);
});

test('additional and legacy override items count once per expense, not per consumer or quantity', () => {
  const rice = item('rice');
  rice.consumers = Array.from({ length: 8 }, (_, i) => ({ memberId: String(i), extraAmount: 0, quantity: 20, overrideFood: { foodId: 'egg', name: 'egg', price: 20 }, additionalFoods: [{ foodId: 'tea', name: 'tea', price: 2, quantity: 5 }] }));
  assert.deepEqual(ids([food('tea'), food('rice'), food('egg')], [expense([rice, item('tea')]), expense([item('rice')], 2)]), ['rice', 'egg', 'tea']);
});

test('catalogue fallback handles legacy names but does not guess ambiguous names', () => {
  const catalogue = [food('a', 'Coffee'), food('b', 'Tea'), food('c', 'Tea')];
  assert.deepEqual(ids(catalogue, [expense([item(null, '  COFFEE  ')])]), ['a', 'b', 'c']);
  assert.deepEqual(ids(catalogue, [expense([item(null, 'Tea')])]), ['a', 'b', 'c']);
  assert.deepEqual(ids(catalogue, [expense([item('c', 'old renamed tea')])]), ['c', 'a', 'b']);
});

test('utility expenses are excluded; empty or changed accessible history resets suggestions', () => {
  const catalogue = [food('rice'), food('apple')];
  assert.deepEqual(ids(catalogue, [expense([item('rice')], 100, true)]), ['apple', 'rice']);
  assert.deepEqual(ids(catalogue, []), ['apple', 'rice']);
  assert.deepEqual(ids([], [expense([item('rice')])]), []);
});

test('equal counts use actual creation recency then stable names and IDs', () => {
  const catalogue = [food('b'), food('a'), food('c')];
  assert.deepEqual(ids(catalogue, [expense([item('c')], 1), expense([item('b')], 2), expense([item('a')], 2)]), ['a', 'b', 'c']);
});
import { contextualPicks } from '../src/services/catalogueRanking';
test('same local day last week leads frequent items and changes with selected date',()=>{
 const date=new Date(2026,9,11,12).getTime();
 const history=Array.from({length:20},(_,i)=>({...expense([item('rice')]),id:'r'+i,date:new Date(2026,9,10,12).getTime()})) as Expense[];
 history.push({...expense([item('tea')]),id:'weekly',date:new Date(2026,9,4,23,59).getTime()} as Expense);
 history.push({...expense([item('apple')]),id:'monday',date:new Date(2026,9,5,0,1).getTime()} as Expense);
 const catalogue=[food('rice'),food('tea'),food('apple')];
 assert.equal(contextualPicks(catalogue,history,date,'m')[0].food.id,'tea');
 assert.equal(contextualPicks(catalogue,history,date,'m')[0].reason,'Same day last week');
 assert.equal(contextualPicks(catalogue,history,new Date(2026,9,12,12).getTime(),'m')[0].food.id,'apple');
});
