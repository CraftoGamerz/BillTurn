import React,{useEffect,useRef,useState} from 'react';
import {Alert,Text,View,ActivityIndicator} from 'react-native';
import {ArrowUpRight,ChevronDown} from 'lucide-react-native';
import {AnimatedPressable} from './AnimatedPressable';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {useFeatureStore} from '../store/useFeatureStore';
import {featureEnabled} from '../services/featurePolicy';
import {financialApi} from '../services/financialApi';
import {isRoomOwner} from '../services/expensePrivacy';
import {firestoreModule} from '../services/firebase';
import {useAppTheme} from '../theme/useAppTheme';
import {expenseWindowOpen} from '../services/expensePolicy';
import {formatMoney} from '../utils/money';
import {Card} from './Card';import {Button} from './Button';import {Input} from './Input';import {FilterChips} from './FilterChips';
type Draft={requestId:string;toMemberId:string;amount:number;note:string};
export function LendingCard() {
 const room=useBillTurnStore(s=>s.currentRoom),member=useBillTurnStore(s=>s.currentMember),members=useBillTurnStore(s=>s.members),financialReady=useBillTurnStore(s=>s.financialReady);
 const expenses=useBillTurnStore(s=>s.expenses),payments=useBillTurnStore(s=>s.payments);
 const global=useFeatureStore(s=>s.features);const {palette}=useAppTheme();
 const [open,setOpen]=useState(false),[to,setTo]=useState(''),[amount,setAmount]=useState(''),[note,setNote]=useState(''),[draft,setDraft]=useState<Draft|null>(null),[loaded,setLoaded]=useState(false),[restoreError,setRestoreError]=useState(false),[busy,setBusy]=useState(false);const lock=useRef(false);
 const key=`billturn:loan-draft:${member?.id}`;
 useEffect(()=>{let live=true;setLoaded(false);setRestoreError(false);void AsyncStorage.getItem(key).then(raw=>{if(!live)return;if(raw){const saved=JSON.parse(raw);if(!saved||typeof saved.requestId!=='string'||typeof saved.toMemberId!=='string'||typeof saved.amount!=='number'||!Number.isFinite(saved.amount)||typeof saved.note!=='string')throw new Error('Invalid saved loan');setDraft(saved);setTo(saved.toMemberId);setAmount(String(saved.amount));setNote(saved.note);setOpen(true);}setLoaded(true);}).catch(()=>{if(live){setLoaded(false);setRestoreError(true);setOpen(true);}});return()=>{live=false;};},[key]);
 const send=async()=>{if(lock.current||!room||!member||!firestoreModule)return;lock.current=true;setBusy(true);try{const request=draft||{requestId:'loan_'+firestoreModule().collection('rooms').doc().id,toMemberId:to,amount:Number(amount),note};await AsyncStorage.setItem(key,JSON.stringify(request));setDraft(request);if(useBillTurnStore.getState().currentMember?.id!==member.id)throw new Error('The signed-in account changed. Reopen Payments.');await financialApi(room.id,'createLoan',request);await AsyncStorage.removeItem(key);setDraft(null);setAmount('');setNote('');setOpen(false);void useBillTurnStore.getState().refreshFinancialData().catch(()=>undefined);}finally{lock.current=false;setBusy(false);}};
 const valid=!!to&&Number.isFinite(Number(amount))&&Number(amount)>0&&Number(amount)<=10000000&&/^\d+(\.\d{1,2})?$/.test(amount);
 const owner = isRoomOwner(room,member);
 const [loanLimit,setLoanLimit]=useState(5);
 const visibleLoans = open ? expenses.filter(expense => expense.kind==='loan' && (owner || expense.createdBy===member?.userId)) : [];
 const latestApproval = open ? payments.reduce((latest,payment)=>payment.status==='approved'?Math.max(latest,payment.approvedAt??payment.createdAt):latest,0) : 0;
 return <View style={{marginBottom:12}}><AnimatedPressable accessibilityRole="button" accessibilityLabel={open?'Close lending form':'Lend money'} accessibilityState={{expanded:open,disabled:busy}} disabled={busy} onPress={()=>setOpen(!open)} style={{alignSelf:'flex-start',minHeight:44,flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:8}}><ArrowUpRight size={16} color={palette.accent}/><Text style={{color:palette.accent,fontSize:13,fontWeight:'700'}}>Lend money</Text>{busy?<ActivityIndicator size="small" color={palette.accent}/>:<ChevronDown size={14} color={palette.accent} style={{transform:[{rotate:open?'180deg':'0deg'}]}}/>}</AnimatedPressable>{open&&<Card><View style={{gap:10,marginTop:4}}>
  <Text style={{color:'#B0BDD7',lineHeight:20}}>Record money you have already handed to a roommate. This does not transfer money or charge interest. It joins your shared dues and can offset money you owe them.</Text>
  {restoreError&&<Text style={{color:palette.accent}}>Could not restore a saved loan. Recording is blocked to prevent a duplicate. Check history before discarding the saved request.</Text>}
  {draft?<Text style={{color:palette.accent}}>Saved loan awaiting confirmation. Retry safely using the same request.</Text>:<FilterChips options={members.filter(m=>m.isActive&&m.id!==member?.id).map(m=>({key:m.id,label:m.displayName}))} value={to} onChange={setTo}/>}
  {draft&&<Text style={{color:'#F5F7FF'}}>Borrower: {members.find(m=>m.id===to)?.displayName||'Roommate'}</Text>}
  <Input label={`Amount (${room?.currency||'₹'})`} keyboardType="decimal-pad" value={amount} onChangeText={setAmount} editable={!draft&&!busy}/>
  <Input label="Optional note" maxLength={500} value={note} onChangeText={setNote} editable={!draft&&!busy}/>
  <Button title={draft?'Retry saved loan':'I handed over this money · record loan'} disabled={!loaded||busy||!financialReady||(!draft&&!valid)||!featureEnabled('payments',global,room?.roomRules?.features,isRoomOwner(room,member))} onPress={send}/>
  {(draft||restoreError)&&<Button title="Discard saved request" variant="outline" disabled={busy} onPress={()=>Alert.alert('Check history first','If this loan already appears in history, it was recorded. Discarding this draft does not delete a recorded loan.',[{text:'Keep draft',style:'cancel'},{text:'Discard draft',onPress:()=>{void AsyncStorage.removeItem(key).then(()=>{setDraft(null);setRestoreError(false);setLoaded(true);}).catch(()=>Alert.alert('Could not discard','The saved request is still available. Please retry.'));}}])}/>}
  <Text style={{color:'#B0BDD7',fontSize:12,lineHeight:18}}>Only you can record your lending. Your roommate can repay through Payments; you confirm receipt. Reminder preferences and Admin pauses apply.</Text>
  {!!visibleLoans.length&&<Text style={{color:palette.accent,fontWeight:'700'}}>Recorded loans</Text>}
  {visibleLoans.slice(0,loanLimit).map(loan=><View key={loan.id} style={{gap:6,paddingVertical:8,borderTopWidth:1,borderColor:palette.border}}>
    <Text style={{color:'#F5F7FF'}}>{loan.title} · {formatMoney(loan.total,room?.currency)}</Text>
    <Text style={{color:'#B0BDD7'}}>{new Date(loan.date).toLocaleDateString()}</Text>
    {room && loan.createdAt>latestApproval && (owner||expenseWindowOpen(loan,room.roomRules)) && <Button title="Delete loan" variant="outline" disabled={busy||!financialReady} onPress={()=>new Promise<void>(resolve=>Alert.alert('Delete this loan?','This removes the recorded loan from room balances.',[
      {text:'Cancel',style:'cancel',onPress:()=>resolve()},
      {text:'Delete',style:'destructive',onPress:()=>{void financialApi(room.id,'deleteLoan',{id:loan.id}).then(()=>useBillTurnStore.getState().refreshFinancialData()).catch(error=>Alert.alert('Could not delete loan',error.message)).finally(resolve);}},
    ],{cancelable:true,onDismiss:resolve}))}/>}
  </View>)}
  {visibleLoans.length>loanLimit&&<Button title="Show more loans" variant="outline" onPress={()=>setLoanLimit(v=>v+10)}/>}
 </View></Card>}</View>;
}
