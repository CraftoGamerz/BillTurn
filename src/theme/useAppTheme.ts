import { useMemo } from 'react';
import { useThemeStore } from '../store/useThemeStore';
import { palettes, themedColor, themedStyles } from './palettes';
import { useBillTurnStore } from '../store/useBillTurnStore';
export function useSeasonTheme() {
 const personal=useThemeStore(s=>s.season);
 const room=useBillTurnStore(s=>s.roomRules.seasonTheme);
 return room && palettes[room] ? room : personal;
}
export function useAppTheme<T>(styles?: T) {
  const season = useSeasonTheme();
  return useMemo(() => ({ styles: themedStyles(styles, season) as T, palette: palettes[season], color: (value: string) => themedColor(value, season) }), [season, styles]);
}

