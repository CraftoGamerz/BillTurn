/** Run with trusted Admin credentials on a workstation, never ship this script or credentials. */
const admin=require('../functions/node_modules/firebase-admin');
async function migratePrivatePush(db,apply=false){
 let count=0,cursor;
 for(;;){let query=db.collectionGroup('members').orderBy('__name__').limit(200);if(cursor)query=query.startAfter(cursor);const page=await query.get();if(page.empty)break;
  for(const doc of page.docs){if(!Object.hasOwn(doc.data(),'pushToken')||doc.ref.parent.parent?.parent.id!=='rooms')continue;count++;if(!apply)continue;
   await db.runTransaction(async tx=>{const fresh=await tx.get(doc.ref),target=doc.ref.parent.parent.collection('pushTokens').doc(doc.id),existing=await tx.get(target);if(!Object.hasOwn(fresh.data()||{},'pushToken'))return;if(!existing.exists)tx.set(target,{token:fresh.data().pushToken||null});tx.update(doc.ref,{pushToken:admin.firestore.FieldValue.delete()});});
  }cursor=page.docs.at(-1);if(page.size<200)break;
 }return count;
}
module.exports={migratePrivatePush};
if(require.main===module){
 const projectId=process.env.GOOGLE_CLOUD_PROJECT;
 if(!projectId)throw Error('Set GOOGLE_CLOUD_PROJECT to the intended Firebase project.');
 admin.initializeApp({projectId});const apply=process.argv.includes('--apply');
 migratePrivatePush(admin.firestore(),apply).then(async count=>{console.log(`${apply?'Migrated':'Would migrate'} ${count} legacy push registrations. No tokens printed.`);await admin.app().delete();}).catch(e=>{console.error('Migration failed:',e.code||'unknown');process.exitCode=1;});
}
