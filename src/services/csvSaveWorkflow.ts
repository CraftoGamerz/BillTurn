import {withDeadline} from './sessionPolicy';
export async function csvSaveWorkflow(load:()=>Promise<string>,choose:()=>Promise<{granted:false}|{granted:true;directoryUri:string}>,write:(directory:string,csv:string)=>Promise<void>) {
 const destination=await choose();
 if(!destination.granted)return false;
 const csv=await withDeadline(load(),20000);
 if(!csv.trim())throw new Error('No export data was returned. Please retry.');
 await withDeadline(write(destination.directoryUri,csv),20000);
 return true;
}
