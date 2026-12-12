import React from 'react';
import {View,Share} from 'react-native';
import {Share2,UserPlus} from 'lucide-react-native';
import {repo} from '../services/releasePolicy';
import {inviteBase} from '../services/roomPolicy';
import {useAppTheme} from '../theme/useAppTheme';
import {useBillTurnStore} from '../store/useBillTurnStore';
import {Button} from './Button';

export function ShareLinks(){
  const {palette}=useAppTheme();
  const room=useBillTurnStore(s=>s.currentRoom);
  const enabled=useBillTurnStore(s=>s.roomRules.features?.joining!==false);
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginVertical:10}}>
    <Button variant="outline" title="Share app" style={{flexGrow:1}}
      icon={<Share2 size={16} color={palette.accent}/>}
      onPress={async()=>{await Share.share({message:'Download BillTurn for Android\nhttps://github.com/'+repo+'/releases/latest'});}}/>
    {room&&enabled&&<Button variant="outline" title="Invite to room" style={{flexGrow:1}}
      icon={<UserPlus size={17} color={palette.secondary}/>}
      onPress={async()=>{await Share.share({message:'Join '+room.name+' on BillTurn\n'+inviteBase+room.id+'\nRoom code: '+room.id});}}/>}
  </View>;
}
