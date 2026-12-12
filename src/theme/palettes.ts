export const seasonNames = ['Normal', 'Summer', 'Halloween', 'Winter'] as const;
export type SeasonTheme = typeof seasonNames[number];
// Semantic success/danger colors are intentionally stable across seasons.
const normal = { background: '#080D1C', surface: '#0D1529', card: '#121B32', raised: '#1B2743', border: '#394B70', subtleBorder: '#293A5C', primary: '#5B4FDB', button: '#4F46C8', accent: '#C4BCFF', accentMid: '#A89AFF', secondary: '#8FBEFF' };
export const palettes: Record<SeasonTheme, typeof normal> = {
  Normal: { background:'#0D0F15', surface:'#12151D', card:'#181C25', raised:'#222836', border:'#414957', subtleBorder:'#2C323F', primary:'#564AD6', button:'#5146CB', accent:'#C1BBFF', accentMid:'#ACA4FF', secondary:'#9FC1FF' },
  Summer: { background: '#1C1118', surface: '#271920', card: '#30202A', raised: '#392736', border: '#704954', subtleBorder: '#50313F', primary: '#AC4217', button: '#9E3916', accent: '#FFE288', accentMid: '#FFBA72', secondary: '#FFBF99' },
  Halloween: { ...normal, background: '#160F1D', surface: '#211729', card: '#2A1D32', raised: '#36263E', border: '#614369', subtleBorder: '#4B3354', primary: '#9B441D', button: '#873715', accent: '#FFC99A', accentMid: '#F5AC76', secondary: '#D5B8FF' },
  Winter: { background: '#071126', surface: '#0D1C37', card: '#132543', raised: '#173253', border: '#3F6188', subtleBorder: '#244465', primary: '#235CC1', button: '#2055AD', accent: '#A9ECFF', accentMid: '#81D3FF', secondary: '#C5C5FF' },
};
const colorKeys = new Map((Object.keys(normal) as Array<keyof typeof normal>).map(key => [normal[key].toLowerCase(), key]));
export function themedColor(value: string, season: SeasonTheme): string {
  const palette = palettes[season];
  const key = colorKeys.get(value.toLowerCase());
  if (key) return palette[key];
  const match = value.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/);
  if (!match) return value;
  const hex = '#' + match.slice(1,4).map(n => Number(n).toString(16).padStart(2,'0')).join('');
  const mapped = themedColor(hex, season);
  if (mapped === hex) return value;
  return `rgba(${parseInt(mapped.slice(1,3),16)},${parseInt(mapped.slice(3,5),16)},${parseInt(mapped.slice(5,7),16)},${match[4] || 1})`;
}
export function themedStyles<T>(value: T, season: SeasonTheme): T {
  if (typeof value === 'string') return themedColor(value, season) as T;
  if (Array.isArray(value)) return value.map(v => themedStyles(v, season)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, themedStyles(v, season)])) as T;
  return value;
}
