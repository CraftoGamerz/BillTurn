import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { SeasonTheme, seasonNames } from '../theme/palettes';
interface ThemeState { season: SeasonTheme; snow: boolean; setSnow:(value:boolean)=>Promise<void>; hydrated: boolean; hydrate: () => Promise<void>; setSeason: (season: SeasonTheme) => Promise<void> }
let changed = false;
let writes: Promise<unknown> = Promise.resolve();
let revision=0;
export const useThemeStore = create<ThemeState>((set) => ({
  season: 'Normal', snow:true, hydrated: false,
  setSnow: async snow=>{await AsyncStorage.setItem('billturn:snow',String(snow));set({snow});},
  hydrate: async () => {
    try { const [saved,snow] = await Promise.all([AsyncStorage.getItem('billturn:season-theme'),AsyncStorage.getItem('billturn:snow')]); if (!changed && seasonNames.includes(saved as SeasonTheme)) set({ season: saved as SeasonTheme }); set({snow:snow!=='false'}); }
    finally { set({ hydrated: true }); }
  },
  setSeason: async season => { changed=true;const current=++revision;writes=writes.catch(()=>undefined).then(()=>AsyncStorage.setItem('billturn:season-theme',season));await writes;if(current===revision)set({season}); },
}));
