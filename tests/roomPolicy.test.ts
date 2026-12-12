import test from 'node:test';
import assert from 'node:assert/strict';
import {activeRoomIds,defaultRoomKey,inviteBase,roomCode} from '../src/services/roomPolicy';
test('invite links accept current and legacy room codes without accepting paths or other sites',()=>{
 for(const code of ['room_1723012345','g7Z-yx_854']){
  assert.equal(roomCode(inviteBase+code,true),code);
  assert.equal(roomCode('billturn://join/'+code,true),code);
  assert.equal(roomCode(code),code);
  assert.equal(roomCode(code,true),null);
 }
 for(const code of ['','../r','r/s','r%2fs','r?admin=1','https://other.org/','billturn://join/r#admin','x'.repeat(129)])assert.equal(roomCode(code),null);
});
test('room discovery isolates accounts, duplicates and revoked membership',()=>{
 const m={userId:'a',roomId:'first',isActive:true};
 assert.deepEqual(activeRoomIds([m,m,{...m,roomId:'second'},{...m,userId:'b',roomId:'other'},{...m,isActive:false,roomId:'removed'}],'a'),['first','second']);
 assert.notEqual(defaultRoomKey('a'),defaultRoomKey('b'));
});
