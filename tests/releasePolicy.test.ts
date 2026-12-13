import test from 'node:test';
import assert from 'node:assert/strict';
import {newer, readRelease, repo} from '../src/services/releasePolicy';

const apk = {name:'BillTurn-v1.0.13.apk',size:10000,state:'uploaded',digest:'sha256:'+'a'.repeat(64),
 browser_download_url:`https://github.com/${repo}/releases/download/v1.0.13/BillTurn-v1.0.13.apk`};
const data = {tag_name:'v1.0.13',body:'## Changes\n- **New** UI',assets:[apk]};
test('compare numeric release components and ignore old, draft and preview releases',()=>{
 assert.ok(newer('1.10.0','1.9.99'));
 assert.ok(!newer('1.9.99','2.0.0'));
 for(const flag of ['draft','prerelease']) assert.equal(readRelease({...data,[flag]:true},'1.0.12'),null);
 assert.equal(readRelease(data,'1.0.13'),null);
 assert.equal(readRelease(data,'1.0.14'),null);
 assert.throws(()=>newer('1.0.15-beta','1.0.13'));
});
test('parse GitHub notes and accept only the matching release asset',()=>{
 assert.equal(readRelease(data,'1.0.12')?.notes,'Changes\n• New UI');
 for(const patch of [{name:'Other.apk'},{size:0},{size:150000001},{digest:null},{state:'open'},{browser_download_url:'https://example.com/a.apk'}]){
  assert.throws(()=>readRelease({...data,assets:[{...apk,...patch}]},'1.0.12'));
 }
});

test('long release notes remain bounded and short notes remain complete',()=>{
 const body='Feature details. '.repeat(500);
 assert.equal(readRelease({...data,body},'1.0.12')?.notes,body.slice(0,6000));
 assert.equal(readRelease({...data,body:'One change'},'1.0.12')?.notes,'One change');
});

test('publisher can enforce a floor independently of optional upgrades',()=>{
  const policy=(value:string,installed='1.0.11')=>readRelease({...data,body:'Changes\nMinimum version: '+value},installed);
  assert.equal(policy('1.0.12')?.required,true);
  assert.equal(policy('1.0.12','1.0.12')?.required,false);
  assert.equal(policy('1.0.13')?.required,true);
  assert.equal(policy('1.0.13')?.notes,'Changes');
  for(const value of ['1.0.14','broken','1.0.12\nMinimum version: 1.0.13','1.0.12-extra'])assert.equal(policy(value)?.required,false);
  assert.equal(readRelease(data,'1.0.11')?.required,false);
});
