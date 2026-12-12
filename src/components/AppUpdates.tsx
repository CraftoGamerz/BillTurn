import React, {useEffect, useRef, useState} from 'react';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useWindowDimensions, AppState, Linking, Switch, Modal, NativeModules, Platform, ScrollView, Text, View} from 'react-native';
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
const autoKey = 'billturn:autoReleaseCheck';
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
  const {height, width, fontScale} = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const available = height - insets.top - insets.bottom - 32;
  const compact = available < 340 || width < 320 || fontScale > 1.3;
  const showing = useRef(false);
  const [release, setRelease] = useState<Release|null>(null);
  const [progress, setProgress] = useState('');
  const [notice, setNotice] = useState('');
  const busy = useRef(false);
  const job = useRef<FileSystem.DownloadResumable|null>(null);
  const verifiedDownload = useRef('');
  useEffect(()=>{
    if (!supported) return;
    let alive = true;
    let pending: AbortController | null = null;
    let background = AppState.currentState === 'background';
    const automatic = async () => (await AsyncStorage.getItem(autoKey)) !== 'off';
    const check = async (manual: boolean) => {
      if (pending || showing.current || (!manual && background)) return;
      const controller = new AbortController();
      pending = controller;
      useCheck.setState({checking:true, message:''});
      const timer = setTimeout(()=>controller.abort(),12000);
      try {
        if (!manual && !(await automatic())) return;
        if (!alive) return;
        const response = await fetch(latestEndpoint, {
          signal:controller.signal,
          headers:{Accept:'application/vnd.github+json', 'Cache-Control':'no-cache'},
        });
        if (!response.ok && response.status !== 404) throw new Error('Release check failed');
        const next = response.status === 404 ? null : readRelease(await response.json(),installer.version);
        if (!alive) return;
        if (!next) {
          useCheck.setState({message:'No newer release available.'});
          return;
        }
        useCheck.setState({message:`Version ${next.version} available`});
        if ((manual || await automatic()) && alive && !background) {
          showing.current = true;
          setNotice('');
          setRelease(next);
        }
      } catch {
        if (alive && manual) useCheck.setState({message:'Could not check GitHub. Try again.'});
      } finally {
        clearTimeout(timer);
        pending = null;
        if (alive) useCheck.setState({checking:false});
      }
    };
    const unsubscribe = useCheck.subscribe((state, previous)=>{
      if (state.request !== previous.request) void check(true);
    });
    const subscription = AppState.addEventListener('change',state=>{
      if (state === 'background') background = true;
      if (state === 'active' && background) {
        background = false;
        void check(false);
      }
    });
    void check(false);
    return ()=>{
      alive = false;
      unsubscribe();
      subscription.remove();
      pending?.abort();
      useCheck.setState({checking:false});
    };
  },[]);

  if (!release) return null;
  const close = () => {
    if (busy.current) return;
    showing.current = false;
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
  const actions = (
    <View style={{flexShrink:0, paddingTop:12, gap:8}}>
        {!!notice && <Text accessibilityLiveRegion="polite" style={{color:palette.accent}}>{notice}</Text>}
        <Button icon={<Download size={18} color="white"/>} disabled={!!progress}
          title={progress || (verifiedDownload.current===release.digest?'Install':`Update · ${(release.size/1e6).toFixed(1)} MB`)}
          onPress={()=>{void install();}} />
        <Button variant="outline" title={job.current?'Cancel download':'Later'}
          disabled={!!progress&&!job.current} onPress={()=>{if(job.current) void job.current.cancelAsync().catch(()=>{});else close();}}/>
    </View>
  );
  return <Modal transparent visible animationType="fade" onRequestClose={close}>
    <View style={{flex:1, justifyContent:'center', alignItems:'center', backgroundColor:'#000A',
      paddingTop:insets.top+16, paddingBottom:insets.bottom+16,
      paddingLeft:insets.left+16, paddingRight:insets.right+16}}>
      <View style={{width:'100%', maxWidth:460, maxHeight:available, flexShrink:1,
        padding:compact?12:18, borderRadius:16, backgroundColor:palette.card}}>
        <ScrollView style={{flexGrow:0, flexShrink:1}} persistentScrollbar
          contentContainerStyle={{paddingRight:8, paddingBottom:4}}>
          <Text style={{color:palette.accent,fontWeight:'600'}}>BillTurn {release.version}</Text>
          <Text accessibilityRole="header" style={{fontSize:22,fontWeight:'700',color:'#F5F7FF',marginVertical:10}}>
            Good news, a new update is here!
          </Text>
          <Text style={{color:'#DBE3F7',fontSize:15,lineHeight:23}}>{release.notes}</Text>
          {compact && actions}
        </ScrollView>
        {!compact && actions}
      </View>
    </View>
  </Modal>;
}
