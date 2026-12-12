// Explicit owner-operated migration. Dry-run by default; never logs record data.
import admin from '../functions/node_modules/firebase-admin';
import { privacyMigration } from '../src/services/privacyMigration';
import { AuditLog, Expense, Payment } from '../src/types';

async function main() {
  const args = process.argv.slice(2);
  const value = (flag: string) => args[args.indexOf(flag) + 1];
  if (!args.includes('--project') || !args.includes('--room')) throw new Error('Usage: npx tsx scripts/migratePrivacy.ts --project PROJECT_ID --room ROOM_ID [--apply]');
  const projectId = value('--project'), roomId = value('--room');
  if (!/^[\w-]+$/.test(projectId) || !/^[\w-]+$/.test(roomId)) throw new Error('Invalid project or room ID.');
  admin.initializeApp({ projectId });
  const db = admin.firestore();
  const room = db.collection('rooms').doc(roomId);
  if (!(await room.get()).exists) throw new Error('Room not found.');
  const snapshots = await Promise.all(['expenses', 'payments', 'auditLogs'].map(name => room.collection(name).get()));
  const records = snapshots.map(s => s.docs.map(d => ({ ...d.data(), id: d.id })));
  const plan = privacyMigration(records[0] as Expense[], records[1] as Payment[], records[2] as AuditLog[]);
  console.log(`${args.includes('--apply') ? 'APPLY' : 'DRY RUN'}: ${plan.length} audience updates in ${projectId}/${roomId}. No monetary values change.`);
  if (!args.includes('--apply')) return;
  for (let start = 0; start < plan.length; start += 400) {
    const batch = db.batch();
    plan.slice(start, start + 400).forEach(row => batch.update(room.collection(row.collection).doc(row.id), { involvedMemberIds: row.involvedMemberIds }));
    await batch.commit();
  }
  await room.update({ privacySchemaVersion: 1 });
  console.log('Migration complete. Deploy strict Firestore rules and require updated clients before reopening writes.');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
