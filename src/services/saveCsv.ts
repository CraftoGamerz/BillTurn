import { Platform, Share } from 'react-native';
import * as FileSystem from 'expo-file-system';
import {csvSaveWorkflow} from './csvSaveWorkflow';
import {withDeadline} from './sessionPolicy';
export async function saveCsv(source: string | (()=>Promise<string>)) {
 const load=typeof source==='string'?async()=>source:source;
 if (Platform.OS !== 'android') { const csv=await withDeadline(load(),20000);await Share.share({ message: csv, title: 'BillTurn history.csv' }); return true; }
 return csvSaveWorkflow(load,()=>FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(),async(directory,csv)=>{
  const uri = await FileSystem.StorageAccessFramework.createFileAsync(directory, `BillTurn-history-${new Date().toISOString().replace(/[:.]/g,'-')}.csv`, 'text/csv');
  await FileSystem.StorageAccessFramework.writeAsStringAsync(uri,csv,{encoding:FileSystem.EncodingType.UTF8});
 });
}
