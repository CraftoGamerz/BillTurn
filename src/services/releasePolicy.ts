export const repo = 'CraftoGamerz/BillTurn';
export const latestEndpoint = `https://api.github.com/repos/${repo}/releases/latest`;

function parts(version: string) {
  if (!/^(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})\.(0|[1-9]\d{0,7})$/.test(version)) throw new Error('Invalid version');
  return version.split('.').map(Number);
}

export function newer(candidate: string, installed: string) {
  const a = parts(candidate), b = parts(installed);
  const first = a.findIndex((value, i) => value !== b[i]);
  return first !== -1 && a[first] > b[first];
}

export function readRelease(data: any, installed: string) {
  if (data?.draft || data?.prerelease) return null;
  if (typeof data?.tag_name !== 'string' || !data.tag_name.startsWith('v')) throw new Error('Missing version');
  const version = data.tag_name.slice(1);
  if (!newer(version, installed)) return null;
  const name = `BillTurn-v${version}.apk`;
  const url = `https://github.com/${repo}/releases/download/v${version}/${name}`;
  const apk = data.assets?.find((a: any) => a?.name === name);
  if (apk?.browser_download_url !== url || apk.state !== 'uploaded' ||
      !Number.isSafeInteger(apk.size) || apk.size < 1 || apk.size > 150000000 ||
      typeof apk.digest !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(apk.digest)) {
    throw new Error('Invalid Android release');
  }
  const body:string=typeof data.body==='string'?data.body:'';
  const directives=body.split(/\r?\n/).filter(line=>/^Minimum version:/i.test(line.trim()));
  const minimum=directives.length===1?directives[0].split(':').slice(1).join(':').trim():'';
  let required=false;
  try{
    required=!!minimum&&newer(minimum,installed)&&!newer(minimum,version);
  }catch{ /* Ignore invalid policy. Only accept exact numeric versions. */ }
  const notes = body ? body.replace(/^Minimum version:.*$/gim,'').trim().slice(0, 6000)
    .replace(/^#{1,6}\s+/gm, '').replace(/^[-*] /gm, '• ').replace(/\*\*/g, '') : '';
  return { required, version, url, digest: apk.digest.slice(7) as string, size: apk.size as number,
    notes: notes || 'A new version of BillTurn is available.' };
}
export type Release = NonNullable<ReturnType<typeof readRelease>>;
