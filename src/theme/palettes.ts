export const seasonNames = ['Normal', 'Summer', 'Halloween', 'Winter'] as const;
export type SeasonTheme = typeof seasonNames[number];
// Semantic success/danger colors are intentionally stable across seasons.
const normal = { background: '#080D1C', surface: '#0D1529', card: '#121B32', raised: '#1B2743', border: '#394B70', subtleBorder: '#293A5C', primary: '#5B4FDB', button: '#4F46C8', accent: '#C4BCFF', accentMid: '#A89AFF', secondary: '#8FBEFF' };
export const palettes: Record<SeasonTheme, typeof normal> = {
  Normal: { background:'#0D0F15', surface:'#12151D', card:'#181C25', raised:'#222836', border:'#414957', subtleBorder:'#2C323F', primary:'#564AD6', button:'#5146CB', accent:'#C1BBFF', accentMid:'#ACA4FF', secondary:'#9FC1FF' },
  Summer: { ...normal, background: '#111811', surface: '#19231A', card: '#202D22', raised: '#2A3927', border: '#506443', subtleBorder: '#3A4E36', primary: '#756018', button: '#685214', accent: '#FFE49B', accentMid: '#EBCD75', secondary: '#A5E3C2' },
  Halloween: { ...normal, background: '#160F1D', surface: '#211729', card: '#2A1D32', raised: '#36263E', border: '#614369', subtleBorder: '#4B3354', primary: '#9B441D', button: '#873715', accent: '#FFC99A', accentMid: '#F5AC76', secondary: '#D5B8FF' },
  Winter: { ...normal, background: '#0A151D', surface: '#11222F', card: '#172D3C', raised: '#213B4D', border: '#416278', subtleBorder: '#2F4C60', primary: '#26678E', button: '#205B7E', accent: '#BCEBFF', accentMid: '#91D5F5', secondary: '#C4CEFF' },
};
export function themedColor(value: string, season: SeasonTheme): string {
  const palette = palettes[season];
  const key = (Object.keys(normal) as Array<keyof typeof normal>).find(k => normal[k].toLowerCase() === value.toLowerCase());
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
