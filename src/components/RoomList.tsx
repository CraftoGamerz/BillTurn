import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Share, Text, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Star, Share2, ChevronRight, RefreshCw} from 'lucide-react-native';
import {defaultRoomKey, inviteBase} from '../services/roomPolicy';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {Room} from '../types';
import {useAppTheme} from '../theme/useAppTheme';
import {AnimatedPressable} from './AnimatedPressable';
import {Input} from './Input';
import {Button} from './Button';

export function RoomList({uid, onBack}:{uid:string; onBack:()=>void}) {
  const current=useBillTurnStore(s=>s.currentRoom);
  const list=useBillTurnStore(s=>s.listMyRooms);
  const {palette}=useAppTheme();
  const [rooms,setRooms]=useState<Room[]>([]);
  const [preferred,setPreferred]=useState('');
  const [query,setQuery]=useState('');
  const [error,setError]=useState('');
  const [pending,setPending]=useState('');
  const [refresh,reload]=useState(0);
  const [loading,setLoading]=useState(true);
  const locked=useRef(false);
  useEffect(()=>{
    let alive=true;
    setLoading(true);
    setError('');
    Promise.all([list(),AsyncStorage.getItem(defaultRoomKey(uid))]).then(([rows,pin])=>{
      if(!alive)return;
      setRooms(rows);
      setPreferred(pin||'');
    }).catch(()=>{if(alive)setError('Could not refresh rooms. Check your connection.');})
      .finally(()=>{if(alive)setLoading(false);});
    return ()=>{alive=false;};
  },[uid,list,refresh]);

  const act=async (room:Room,pin:boolean)=>{
    if(locked.current)return;
    locked.current=true;
    setPending(room.id);
    setError('');
    try {
      if(pin){
        const id=preferred===room.id?'':room.id;
        if(id)await AsyncStorage.setItem(defaultRoomKey(uid),id);
        else await AsyncStorage.removeItem(defaultRoomKey(uid));
        setPreferred(id);
      } else if(room.id===current?.id)onBack();
      else await useBillTurnStore.getState().switchRoom(room.id);
    } catch {
      setError('Room unavailable. Refresh your rooms and retry.');
    } finally {locked.current=false;setPending('');}
  };
  const rows=rooms.filter(r=>(r.name||'').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred)||(a.name||'').localeCompare(b.name||''));
  return <View style={{marginBottom:16,gap:10}}>
    {current && <Button variant="outline" title="Share room invite" icon={<Share2 size={17} color={palette.accent}/>}
      onPress={async()=>{await Share.share({message:`Join ${current.name} on BillTurn\n${inviteBase}${current.id}\nRoom code: ${current.id}`});}}/>}
    <View style={{flexDirection:'row',alignItems:'center'}}>
      <Text style={{flex:1,color:'#B0BDD7',fontSize:13,lineHeight:19}}>Star a room to open it on launch. Otherwise BillTurn opens your last room on this device.</Text>
      <AnimatedPressable accessibilityRole="button" accessibilityLabel="Refresh rooms" disabled={loading||!!pending}
        style={{width:44,height:44,alignItems:'center',justifyContent:'center'}} onPress={()=>reload(v=>v+1)}>
        {loading?<ActivityIndicator color={palette.accent}/>:<RefreshCw size={18} color={palette.accent}/>}
      </AnimatedPressable>
    </View>
    {!!error&&<Text accessibilityRole="alert" style={{color:'#FDA4AF'}}>{error}</Text>}
    {(rooms.length>3||query.length>0)&&<Input placeholder="Find a room" value={query} onChangeText={setQuery}/>}
    {!loading&&!rows.length&&!error&&<Text style={{color:'#B0BDD7'}}>{query?'No matching rooms.':'Create your first room or join with an invite.'}</Text>}
    {rows.map(room=>{
      const pinned=preferred===room.id;
      const here=room.id===current?.id;
      return <View key={room.id} style={{flexDirection:'row',alignItems:'center',backgroundColor:palette.card,borderRadius:12,paddingRight:6}}>
        <AnimatedPressable accessibilityRole="button" disabled={!!pending} onPress={()=>void act(room,false)}
          style={{flex:1,padding:14,flexDirection:'row',alignItems:'center',gap:6}}>
          <View style={{flex:1}}>
            <Text numberOfLines={2} style={{color:'#F5F7FF',fontSize:16,fontWeight:'600'}}>{room.name}</Text>
            <Text style={{color:palette.secondary,fontSize:12,marginTop:4}}>{[here?'Current':'',pinned?'Default':'',room.ownerIds?.includes(uid)?'Creator':'',room.id.slice(-6)].filter(Boolean).join(' · ')}</Text>
          </View>
          {pending===room.id?<ActivityIndicator color={palette.accent}/>:<ChevronRight size={16} color="#B0BDD7"/>}
        </AnimatedPressable>
        <AnimatedPressable accessibilityRole="checkbox" accessibilityState={{checked:pinned}} accessibilityLabel={`Open ${room.name} by default`}
          style={{width:46,height:48,alignItems:'center',justifyContent:'center'}} disabled={loading||!!pending} onPress={()=>void act(room,true)}>
          <Star size={20} color={palette.accent} fill={pinned?palette.accent:'transparent'}/>
        </AnimatedPressable>
      </View>;
    })}
  </View>;
}
