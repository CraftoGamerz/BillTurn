import React, {useEffect, useRef, useState} from 'react';
import {AppState, Linking, Switch, Modal, NativeModules, Platform, ScrollView, Text, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system';
import {Download} from 'lucide-react-native';
import {create} from 'zustand';
import {repo, latestEndpoint, readRelease, Release} from '../services/releasePolicy';
import {useAppTheme} from '../theme/useAppTheme';
import {Button} from './Button';
import {Card} from './Card';

const installer = NativeModules.UpdateInstaller;
const supported = Platform.OS === 'android' && !!installer;
const lastKey = 'billturn:lastReleaseCheck';
const autoKey = 'billturn:autoReleaseCheck';
const laterKey = 'billturn:releaseLater';
const useCheck = create<{request: number; checking: boolean; message: string}>(() => ({
  request: 0, checking: false, message: '',
}));

export function UpdateSettings() {
  const {checking, message} = useCheck();
  const {palette}=useAppTheme();
  const [automatic,setAutomatic]=useState<boolean|null>(null);
  useEffect(()=>{void AsyncStorage.getItem(autoKey).then(value=>setAutomatic(value!=='off')).catch(()=>setAutomatic(true));},[]);
  if (!supported) return null;
  return <Card>
    <Text style={{color:'#F5F7FF',fontSize:17,fontWeight:'700'}}>App updates</Text>
    <Text style={{color:'#B0BDD7',marginVertical:10}} accessibilityLiveRegion="polite">
      BillTurn {installer.version}{message ? ' · ' + message : ''}
    </Text>
    <View style={{flexDirection:'row',alignItems:'center',marginBottom:12}}>
      <Text style={{color:'#DBE3F7',flex:1}}>Check automatically</Text>
      <Switch accessibilityLabel="Check automatically" trackColor={{true:palette.primary,false:palette.border}}
        value={automatic!==false} disabled={automatic===null} onValueChange={value=>{
          setAutomatic(value);
          void AsyncStorage.setItem(autoKey,value?'on':'off').catch(()=>{
            setAutomatic(!value);useCheck.setState({message:'Could not save this setting.'});
          });
        }}/>
    </View>
    <Button variant="outline" disabled={checking} title={checking?'Checking…':'Check for updates'}
      onPress={()=>useCheck.setState(s=>({request:s.request+1}))} />
    <Button title="Release history" variant="outline" style={{marginTop:8}}
      onPress={async()=>{await Linking.openURL('https://github.com/'+repo+'/releases');}}/>
  </Card>;
}

export function UpdatePrompt() {
  const {palette} = useAppTheme();
  const request = useCheck(s=>s.request);
  const [release, setRelease] = useState<Release|null>(null);
  const [progress, setProgress] = useState('');
  const [notice, setNotice] = useState('');
  const busy = useRef(false);
  const job = useRef<FileSystem.DownloadResumable|null>(null);
  const verifiedDownload = useRef('');
  const checking = useRef(false);

  useEffect(()=>{
    if (!supported || release) return;
    let alive = true;
    const check = async (manual: boolean) => {
      if (checking.current) return;
      checking.current = true;
      const controller = new AbortController();
      const timer = setTimeout(()=>controller.abort(),12000);
      try {
        if (!manual && await AsyncStorage.getItem(autoKey)==='off')return;
        const last = Number(await AsyncStorage.getItem(lastKey).catch(()=>null));
        const elapsed = Date.now()-last;
        if (!manual && elapsed >= 0 && elapsed < 6*3600000) return;
        useCheck.setState({checking:true,message:''});
        const response = await fetch(latestEndpoint, {signal:controller.signal,headers:{Accept:'application/vnd.github+json'}});
        if (!response.ok && response.status !== 404) throw new Error('Release check failed');
        const next = response.status === 404 ? null : readRelease(await response.json(),installer.version);
        if (!alive) return;
        void AsyncStorage.setItem(lastKey,String(Date.now())).catch(()=>{});
        if (!next) {
          useCheck.setState({message:'No newer release available.'});
          return;
        }
        const later = await AsyncStorage.getItem(laterKey).catch(()=>null);
        useCheck.setState({message:`Version ${next.version} available`});
        if (alive && (manual || (later !== next.version && await AsyncStorage.getItem(autoKey)!=='off'))) {
          setNotice('');
          setRelease(next);
        }
      } catch {
        if (manual) useCheck.setState({message:'Could not check GitHub. Try again.'});
      } finally {
        clearTimeout(timer);
        checking.current=false;
        useCheck.setState({checking:false});
      }
    };
    // Consume manual requests once, including when the sheet is dismissed.
    const manual = request > 0;
    const start = setTimeout(()=>void check(manual),manual?0:5000);
    const subscription = AppState.addEventListener('change',s=>{if(s==='active') void check(false);});
    return ()=>{alive=false;clearTimeout(start);subscription.remove();};
  },[request,release]);

  if (!release) return null;
  const close = () => {
    if (busy.current) return;
    void AsyncStorage.setItem(laterKey,release.version).catch(()=>{});
    useCheck.setState({request:0});
    setRelease(null);
  };
  const install = async () => {
    if (busy.current) return;
    busy.current=true;
    setNotice('');
    setProgress('Preparing download…');
    const dir = FileSystem.cacheDirectory+'releases/';
    const file = dir+'BillTurn-'+release.version+'.apk';
    try {
      if (verifiedDownload.current !== release.digest || !(await FileSystem.getInfoAsync(file)).exists) {
        await FileSystem.deleteAsync(dir,{idempotent:true});
        await FileSystem.makeDirectoryAsync(dir,{intermediates:true});
        const download = FileSystem.createDownloadResumable(release.url,file,{},event=>{
          if (job.current===download) setProgress(`Downloading ${Math.min(100,Math.floor(event.totalBytesWritten*100/release.size))}%`);
        });
        job.current=download;
        const result=await download.downloadAsync();
        job.current=null;
        const info=await FileSystem.getInfoAsync(file);
        if (result?.status!==200 || !info.exists || info.size!==release.size) throw new Error('Incomplete download');
        verifiedDownload.current=release.digest;
      }
      setProgress('Verifying update…');
      const result=await installer.install(release.version,release.digest);
      setNotice(result==='permission'
        ? 'Allow installs from BillTurn in Android settings, then return and tap Install.'
        : 'Confirm the update in Android. If you cancelled, tap Install to try again.');
    } catch {
      verifiedDownload.current='';
      setNotice('The update could not be downloaded, verified or opened. Try again later.');
    } finally {
      job.current=null;
      busy.current=false;
      setProgress('');
    }
  };
  return <Modal transparent visible animationType="none" onRequestClose={close}>
    <View style={{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'#000A',padding:20}}>
      <View style={{width:'100%',maxWidth:460,maxHeight:'88%',padding:20,borderRadius:16,backgroundColor:palette.card}}>
        <Text style={{color:palette.accent,fontWeight:'600'}}>BillTurn {release.version}</Text>
        <Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700',color:'#F5F7FF',marginVertical:12}}>Good news, a new update is here!</Text>
        <ScrollView style={{flexShrink:1,marginBottom:14}}>
          <Text style={{color:'#DBE3F7',fontSize:15,lineHeight:23}}>{release.notes}</Text>
        </ScrollView>
        {!!notice && <Text accessibilityLiveRegion="polite" style={{color:palette.accent,marginBottom:10}}>{notice}</Text>}
        <Button icon={<Download size={18} color="white"/>} disabled={!!progress}
          title={progress || (verifiedDownload.current===release.digest?'Install':`Update · ${(release.size/1e6).toFixed(1)} MB`)}
          onPress={()=>{void install();}} />
        <Button style={{marginTop:8}} variant="outline" title={job.current?'Cancel download':'Later'}
          disabled={!!progress&&!job.current} onPress={()=>{if(job.current) void job.current.cancelAsync().catch(()=>{});else close();}}/>
      </View>
    </View>
  </Modal>;
}
