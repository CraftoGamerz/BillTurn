import { createSearchIndex } from '../src/services/search';
import test from 'node:test';
import assert from 'node:assert/strict';
import { financialSummary, personalAverage } from '../src/services/financialSummary';
import { buildHistoryCsv, csvCell } from '../src/services/csvExport';
import { palettes, themedColor, themedStyles } from '../src/theme/palettes';
import { shouldCollapsePanel } from '../src/services/panelGesture';
import { featureEnabled } from '../src/services/featurePolicy';
import { formatError } from '../src/utils/errorHelpers';
import { reminderDue, REMINDER_INTERVAL } from '../src/services/reminderPolicy';
const expense=(id:string,payer:string,amount=300,people=['a','b','c']):any=>({id,title:'Meal, "shared"',note:'=SUM(1,2)',roomId:'r',seasonId:'s',date:1000,createdAt:1000,createdBy:'a',items:[{name:'Meal',basePrice:amount/people.length,consumers:people.map(memberId=>({memberId,extraAmount:0}))}],payerIds:[payer],payerAllocations:[{memberId:payer,amount}],total:amount,splitMethod:'manual'});
test('financial summary preserves own spend and actual payer, reciprocal offset, partial payments and duplicates',()=>{
 const e=expense('one','a'), other=expense('two','b',120,['a','b']);
 const s=financialSummary([e,e,other],[],'a');
 assert.equal(s.totalSpent,160);assert.equal(s.personallyPaid,300);assert.equal(s.paidForOthers,200);assert.equal(s.owedByOthers,140);assert.equal(s.owedToOthers,0);assert.equal(s.currentSetOff,60);
 const p:any={id:'p',fromMemberId:'b',toMemberId:'a',amount:20,status:'approved',createdAt:2000,allocations:[{expenseId:'one',allocatedAmount:80,remainingExpenseDebt:20}],offsetAllocations:[{expenseId:'two',allocatedAmount:60,remainingExpenseDebt:0}]};
 const paid=financialSummary([e,other],[p,p],'a');assert.equal(paid.cashReceived,20);assert.equal(paid.recordedSetOff,60);assert.equal(paid.currentSetOff,0);assert.equal(paid.owedByOthers,120);assert.equal(paid.totalSpent,160);
});
test('average is personal share per participating expense, ignores duplicates and nonparticipation',()=>{
 assert.deepEqual(personalAverage([expense('1','a'),expense('1','a'),expense('2','a',60,['a','b']),expense('3','b',50,['b'])],'a'),{count:2,average:65});
 assert.deepEqual(personalAverage([],'a'),{count:0,average:0});
});
test('CSV deduplicates sources and scopes, keeps typed rows, quotes newlines and neutralizes formulas',()=>{
 const e=expense('one','a'); const member:any={id:'a',displayName:'=1+1',joinedAt:1,isActive:true};
 const csv=buildHistoryCsv({expenses:[e,e],payments:[],members:[member,member],seasons:[],audit:[],currency:'₹',scope:'Your authorized history',exportedAt:2000});
 assert.equal(csv.split('\r\n').filter(l=>l.startsWith('"expense",')).length,1);
 assert.equal(csv.split('\r\n').filter(l=>l.startsWith('"share",')).length,3);
 assert.equal(csv.split('\r\n').filter(l=>l.startsWith('"contribution",')).length,1);
 assert.equal(csv.split('\r\n').filter(l=>l.startsWith('"net_due",')).length,2);
 assert.ok(csv.includes('Your authorized history'));assert.ok(csv.includes("'=1+1"));
 assert.equal(csvCell('a,"b"\nc'),'"a,""b""\nc"');assert.ok(csvCell(' \t=2').startsWith("\"'"));
});
test('CSV net dues have only one direction and distinct repeated purchases remain',()=>{
 const e=expense('one','a'), f=expense('two','b');
 const csv=buildHistoryCsv({expenses:[e,f],payments:[],members:[],seasons:[],audit:[],currency:'₹',scope:'Room',exportedAt:2000});
 assert.equal(csv.split('\r\n').filter(l=>l.startsWith('"expense",')).length,2);
 assert.ok(!csv.split('\r\n').some(l=>l.startsWith('"net_due","a__b"')||l.startsWith('"net_due","b__a"')));
 assert.equal(csv.split('\r\n').filter(l=>l.startsWith('"current_set_off",')).length,1);
});
test('panel gesture thresholds support fling, cancel upward momentum and retain a short drag',()=>{
 assert.equal(shouldCollapsePanel(10,1500,500),false);assert.equal(shouldCollapsePanel(30,900,500),true);assert.equal(shouldCollapsePanel(150,0,500),true);assert.equal(shouldCollapsePanel(60,100,500),false);assert.equal(shouldCollapsePanel(180,-500,500),false);
});
test('global pause always overrides room enable; missing flags preserve normal behavior',()=>{
 assert.equal(featureEnabled('payments'),true);assert.equal(featureEnabled('payments',{payments:false},{payments:true}),false);assert.equal(featureEnabled('expenses',{}, {expenses:false}),false);
 assert.match(formatError({code:'firestore/permission-denied',message:'FirebaseError: missing permission'}),/Admin/);assert.doesNotMatch(formatError({message:'Firebase internal failure'}),/Firebase|firestore|internal/i);assert.match(formatError(new Error('Network request failed')),/connection/);
});
test('reminders require real dues, respect opt-out and exact three-day boundary',()=>{
 const first=1000,now=first+REMINDER_INTERVAL;
 assert.equal(reminderDue(now,undefined,first,1),true);assert.equal(reminderDue(now-1,undefined,first,1),false);assert.equal(reminderDue(now,now-1,first,1),false);assert.equal(reminderDue(now,undefined,first,0),false);assert.equal(reminderDue(now,undefined,first,1,false),false);
});
test('seasonal themes map shared tokens recursively and retain AA text/button contrast',()=>{
 const luminance=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0);
 for(const [name,p] of Object.entries(palettes)) for(const [foreground,background] of [['#F5F7FF',p.background],['#B0BDD7',p.card],['#9BAAC8',p.raised],[p.accent,p.card],['#FFFFFF',p.button],['#FFFFFF',p.primary]]) assert.ok((Math.max(luminance(foreground),luminance(background))+.05)/(Math.min(luminance(foreground),luminance(background))+.05)>=4.5,`${name} ${foreground}/${background}`);
 assert.equal(themedColor('#080D1C','Normal'),palettes.Normal.background);assert.equal(themedStyles({card:{backgroundColor:'#080D1C'}},'Winter').card.backgroundColor,palettes.Winter.background);assert.notEqual(themedColor('rgba(91, 79, 219, 0.2)','Summer'),'rgba(91, 79, 219, 0.2)');
});

test('search ranks two-edit long spelling mistakes and short transpositions without widening numeric filters',()=>{
 const search=createSearchIndex(['Electricity','Electric kettle','Tea','Dinner 120','Dinner 121'],name=>[name]);
 assert.equal(search('eletrcity')[0],'Electricity');assert.equal(search('tae')[0],'Tea');assert.deepEqual(search('dinner 120'),['Dinner 120']);assert.deepEqual(search('dinner nonsense'),[]);
});
