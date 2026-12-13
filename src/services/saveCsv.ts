import {NativeModules,Platform,Share} from 'react-native';
import {csvSaveWorkflow} from './csvSaveWorkflow';
import {withDeadline} from './sessionPolicy';

export async function saveCsv(source:string|(()=>Promise<string>)) {
  const load=typeof source==='string'?async()=>source:source;
  if(Platform.OS!=='android'){
    const csv=await withDeadline(load(),60000);
    const result=await Share.share({message:csv,title:'BillTurn history.csv'});
    return result.action===Share.sharedAction;
  }
  const document=NativeModules.CsvDocument;
  const filename='BillTurn-history-'+new Date().toISOString().replace(/[:.]/g,'-')+'.csv';
  return csvSaveWorkflow(load,async()=>await document.choose(filename)
    ? {granted:true,directoryUri:filename} : {granted:false},
    (_,csv)=>document.complete(csv),()=>document.complete(null));
}
