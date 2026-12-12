import test from 'node:test';
import assert from 'node:assert/strict';
import {showAddMenu} from '../src/services/fabPolicy';
test('Home and Profile keep direct actions clear and ledger tabs retain the add menu',()=>{
 assert.equal(showAddMenu({index:0,routes:[{name:'MainTabs'}]}),false);
 for(const name of ['Expenses','ExpensesList','Payments','Tasks'])assert.equal(showAddMenu({routes:[{name:'MainTabs',state:{routes:[{name}]}}]}),true);
 for(const name of ['Profile','Home','Auth','AddExpense','Settings'])assert.equal(showAddMenu({index:1,routes:[{name:'MainTabs'},{name}]}),false);
 assert.equal(showAddMenu(undefined),false);
});
