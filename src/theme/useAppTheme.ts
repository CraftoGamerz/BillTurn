import { useMemo } from 'react';
import { useThemeStore } from '../store/useThemeStore';
import { palettes, themedColor, themedStyles } from './palettes';
import { useBillTurnStore } from '../store/useBillTurnStore';
export function useSeasonTheme() {
 const personal=useThemeStore(s=>s.season);
 const room=useBillTurnStore(s=>s.roomRules.seasonTheme);
 return room && palettes[room] ? room : personal;
}
// Rows using the same static StyleSheet share its transformation, never room data.
const sheets = new WeakMap<object, Map<string, unknown>>();
function sheetFor<T>(styles: T, season: ReturnType<typeof useSeasonTheme>): T {
  if (!styles || typeof styles !== 'object') return themedStyles(styles, season);
  let cache = sheets.get(styles);
  if (!cache) {
    cache = new Map();
    sheets.set(styles, cache);
  }
  if (!cache.has(season)) cache.set(season, themedStyles(styles, season));
  return cache.get(season) as T;
}
export function useAppTheme<T>(styles?: T) {
  const season = useSeasonTheme();
  return useMemo(() => ({ season, styles: sheetFor(styles, season) as T, palette: palettes[season], color: (value: string) => themedColor(value, season) }), [season, styles]);
}
