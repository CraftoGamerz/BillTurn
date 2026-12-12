import {firestoreModule} from './firebase';
export async function persistPushToken(roomId:string,memberId:string,token:string|null) {
 if(!firestoreModule)return;
 await firestoreModule().collection('rooms').doc(roomId).collection('pushTokens').doc(memberId).set({token});
}
