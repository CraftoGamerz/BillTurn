import {withDeadline} from './sessionPolicy';

type Destination = {granted:false}|{granted:true;directoryUri:string};
export async function csvSaveWorkflow(
  load:()=>Promise<string>, choose:()=>Promise<Destination>,
  write:(destination:string,csv:string)=>Promise<void>, discard?:()=>Promise<void>,
) {
  const destination=await choose();
  if(!destination.granted)return false;
  let csv:string;
  try {
    csv=await withDeadline(load(),60000);
    if(!csv.trim())throw new Error('No export data was returned. Please retry.');
  } catch(error) {
    await discard?.().catch(()=>undefined);
    throw error;
  }
  // A slow document provider can still be writing. Wait for its actual result.
  await write(destination.directoryUri,csv);
  return true;
}
