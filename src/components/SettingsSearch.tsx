import React,{useMemo,useState} from 'react';
import {View,Text,Keyboard} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {createSearchIndex} from '../services/search';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {useAppTheme} from '../theme/useAppTheme';
import {Input} from './Input';
import {Button} from './Button';
const personal=['device','access','updates','export','sessions','sharing','home','sync'];
const entries=[
 {title:'Export history',section:'export',words:'save download csv spreadsheet'},
 {title:'View session',section:'sessions',words:'change season view history default'},
 {title:'Share links',section:'sharing',words:'room invite join app'},
 {title:'Home mode',section:'home',words:'away exclude food'},
 {title:'Sync',section:'sync',words:'refresh status offline'},
 {title:'Account & access',section:'access',words:'delete my account remove member permanently'},
 {title:'App updates',section:'updates',words:'version download github update notifications'},
 {title:'Rules, spending limits & overdue days',section:'rules',words:'approval edit window threshold recovery'},
 {title:'Members, permissions & Home Mode',section:'members',words:'admin role privacy history access enable disable'},
 {title:'Item catalogue & prices',section:'food',words:'food search json items'},
 {title:'Room name & currency',section:'room',words:'rename rupees'},
 {title:'Sessions & room default',section:'seasons',words:'season history active new'},
 {title:'Audit history',section:'audit',words:'activity changes events'},
 {title:'Room-wide theme & feature switches',section:'room-wide',words:'winter summer halloween themes reminders exports tasks joining payment expense pause'},
 {title:'Notifications & device preferences',section:'device',words:'notification permission tour personal settings theme appearance winter summer reminders'},
];
export function SettingsSearch() {
 const member=useBillTurnStore(s=>s.currentMember);const room=useBillTurnStore(s=>s.currentRoom);const {palette}=useAppTheme();const navigation=useNavigation<any>();const [query,setQuery]=useState('');
 const admin=member?.role==='admin'||!!room?.ownerIds.includes(member?.userId||'');
 const index=useMemo(()=>createSearchIndex(entries.filter(e=>admin||personal.includes(e.section)),e=>[e.title,e.words]),[admin]);const matches=useMemo(()=>query.trim()?index(query):[],[query,index]);

 return <View style={{marginBottom:12}}><Input accessibilityLabel="Search settings" placeholder="Find a setting…" value={query} onChangeText={setQuery}/>{matches.map(e=><Button key={e.section} title={e.title} variant="outline" style={{marginBottom:6}} onPress={()=>{Keyboard.dismiss();setQuery('');navigation.navigate(['room-wide',...personal].includes(e.section)?'Settings':'Admin',['room-wide',...personal].includes(e.section)?{focus:e.section,requestKey:Date.now()}:{section:e.section});}}/>)}{query.trim()&&!matches.length&&<Text style={{color:palette.accent}}>No matching settings.</Text>}</View>;
}
