export const inviteBase = 'https://craftogamerz.github.io/BillTurn/#join/';
export const defaultRoomKey = (uid: string) => 'billturn:default-room:' + uid;
export function roomCode(input: string, linkOnly = false): string | null {
  const value = input.trim();
  const prefix = [inviteBase, 'billturn://join/'].find(p => value.startsWith(p));
  if (linkOnly && !prefix) return null;
  const code = prefix ? value.slice(prefix.length) : value;
  return /^[a-zA-Z0-9_-]{1,128}$/.test(code) ? code : null;
}

export function activeRoomIds(rows: {roomId:string;userId:string;isActive:boolean}[], uid:string) {
  return [...new Set(rows.filter(row=>row.userId===uid && row.isActive===true && typeof row.roomId==='string' && roomCode(row.roomId)===row.roomId).map(row=>row.roomId))];
}

// Keep former profiles in the ledger, never in the current room roster.
export function roomRoster<T extends {isActive:boolean;removedAt?:unknown}>(members:readonly T[]) {
  const manageable=members.filter(m=>!m.removedAt);
  const active=manageable.filter(m=>m.isActive);
  return {active,manageable};
}
