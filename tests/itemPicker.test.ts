import test from 'node:test';
import assert from 'node:assert/strict';
import { removeLatest, applyPickerFoods, pickerPrice, uniqueSmartPicks } from '../src/services/itemPicker';
import { allocationsForItemTotal } from '../src/services/itemPayerSelection';

test('price changes keep payer identities and recalculate only automatic funding',()=>{
 const sole = [{memberId:'b',amount:10}];
 assert.deepEqual(allocationsForItemTotal(12.01,sole,false),[{memberId:'b',amount:12.01}]);
 const manual = [{memberId:'b',amount:7},{memberId:'a',amount:3}];
 assert.equal(allocationsForItemTotal(12.01,manual,false),manual);
 const equal=allocationsForItemTotal(12.01,manual,true);
 assert.deepEqual(equal.map(row=>row.memberId),['b','a']);
 assert.equal(equal.reduce((sum,row)=>sum+Math.round(row.amount*100),0),1201);
});
const bread = {foodId:'bread',name:'Bread',price:5,quantity:2};
const tea = {foodId:'tea',name:'Tea',price:12,quantity:1};
const people = [{memberId:'a',extraAmount:0,additionalFoods:[bread]}, {memberId:'b',extraAmount:0,additionalFoods:[tea]}, {memberId:'c',extraAmount:0,additionalFoods:[]}];
test('Done only changes this person; deselection removes an existing extra',()=>{
 const result=applyPickerFoods(people,['a'],[bread],[]);
 assert.deepEqual(result[0].additionalFoods,[]);assert.equal(result[1],people[1]);assert.equal(result[2],people[2]);
 assert.equal(people[0].additionalFoods.length,1);
});
test('Add for all affects only item consumers and preserves quantities, unrelated extras and deduplicates',()=>{
 const result=applyPickerFoods(people,['a','b'],[bread],[{...bread,price:7.25}]);
 assert.deepEqual(result[0].additionalFoods,[{...bread,price:7.25}]);
 assert.deepEqual(result[1].additionalFoods,[tea,{...bread,price:7.25,quantity:1}]);
 assert.equal(result[2],people[2]);
 assert.deepEqual(applyPickerFoods(result,['a','b'],[bread],[{...bread,price:7.25}]),result);
});
test('bulk deselection does not remove other extras',()=>{
 const result=applyPickerFoods(people,['a','b'],[bread],[]);
 assert.deepEqual(result[0].additionalFoods,[]);assert.deepEqual(result[1].additionalFoods,[tea]);
});
test('variable price requires explicit valid money and supports decimals',()=>{
 for(const invalid of ['', ' ', '-', '-1', 'NaN', '1.234','10000001','2e2'])assert.equal(pickerPrice(invalid),null);
 assert.equal(pickerPrice('0'),0);assert.equal(pickerPrice('12,50'),12.5);assert.equal(pickerPrice('0.01'),0.01);
});
test('Smart Picks omit first five catalogue results and refill with remaining contextual rankings',()=>{
 const foods=Array.from({length:12},(_,i)=>({id:String(i)}));
 assert.deepEqual(uniqueSmartPicks(foods.map(food=>({food})),foods).map(p=>p.food.id),['5','6','7','8','9']);
 assert.deepEqual(uniqueSmartPicks([{food:foods[0]}],foods),[]);
});

test('repeated selections keep independent prices, quantities, and other people',()=>{
 const picks=[bread,{...bread,price:33}];
 const updated=applyPickerFoods(people,['a'],[bread],picks);
 assert.deepEqual(updated[0].additionalFoods,[bread,{...bread,price:33,quantity:1}]);
 assert.equal(updated[1],people[1]);
 assert.deepEqual(applyPickerFoods(updated,['a'],picks,picks),updated);
 assert.deepEqual(applyPickerFoods(updated,['a'],picks,[bread])[0].additionalFoods,[bread]);
});
test('minus removes newest matching line only and detaches its children',()=>{
 const items=[{foodId:'rice',lineId:'a'},{foodId:'rice',lineId:'b'},{foodId:'tea',lineId:'c',parentLineId:'b'}];
 assert.deepEqual(removeLatest(items,'rice'),[items[0],{foodId:'tea',lineId:'c'}]);
 assert.equal(items[2].parentLineId,'b');
 assert.equal(removeLatest(items,'other'),items);
});
