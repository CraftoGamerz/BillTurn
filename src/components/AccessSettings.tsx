import React,{useRef,useState} from 'react';
import {Alert,Text,View} from 'react-native';
import {UserMinus,Trash2} from 'lucide-react-native';
import {deleteAccount,removeFromRoom} from '../services/accountAccess';
import {isRoomOwner} from '../services/expensePrivacy';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {formatError} from '../utils/errorHelpers';
import {Card} from './Card';
import {Input} from './Input';
import {Button} from './Button';
import {useToastStore} from './Toast';

export function AccessSettings({accountOnly=false}:{accountOnly?:boolean}) {
 const room=useBillTurnStore(s=>s.currentRoom);
 const me=useBillTurnStore(s=>s.currentMember);
 const uid=useBillTurnStore(s=>s.user?.uid);
 const members=useBillTurnStore(s=>s.members);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 const matching=members.filter(m=>!m.removedAt&&!room?.ownerIds.includes(m.userId)&&m.displayName.toLowerCase().includes(query.trim().toLowerCase()));
 const creator=!accountOnly&&isRoomOwner(room,me);
 const confirm=(title:string,message:string,action:()=>Promise<void>)=>{
   Alert.alert(title,message,[{text:'Cancel',style:'cancel'},{text:'Confirm',style:'destructive',onPress:async()=>{
    if(lock.current)return;
    lock.current=true;setBusy(true);
    try{await action();useToastStore.getState().show('Removal complete','success');}
    catch(e){Alert.alert('Removal incomplete',formatError(e));}
    finally{lock.current=false;setBusy(false);}
   }}]);
 };
 if(!uid)return null;
 return <Card>
  <Text style={{color:'#F5F7FF',fontWeight:'700',fontSize:17,marginBottom:12}}>Account & access</Text>
  {creator&&<Button title={open?'Close member list':'Remove a room member'} variant="outline" disabled={busy}
    icon={<UserMinus color="#FF98A9" size={17}/>} onPress={()=>setOpen(v=>!v)}/>}
  {creator&&open&&<View style={{gap:6,marginTop:10}}>
    <Input placeholder="Find a member" value={query} onChangeText={setQuery}/>
    {matching.map(m=>
      <Button key={m.id} title={m.displayName+' · '+m.id.slice(-6)} variant="outline" disabled={busy} onPress={()=>confirm(
        'Remove '+m.displayName+' permanently?', 'Room '+room?.name+' · '+m.id.slice(-6)+'\nThis account cannot rejoin. Shared records remain. Review outstanding payments and tasks first.',()=>removeFromRoom(m))}/>)}
    {!matching.length&&<Text style={{color:'#B0BDD7'}}>No matching members.</Text>}
  </View>}
  <Button style={{marginTop:8}} icon={<Trash2 color="#FF98A9" size={16}/>} textStyle={{color:'#FF98A9'}}
    title={busy?'Working…':'Delete my BillTurn account'} variant="outline" disabled={busy}
    onPress={()=>confirm('Permanently delete your account?',
      'After Google verification, your BillTurn login and room profiles will be removed across all rooms. Shared transactions, IDs and audit history remain. Settle dues first. Your Google account stays intact.',()=>deleteAccount(uid))}/>
 </Card>;
}
