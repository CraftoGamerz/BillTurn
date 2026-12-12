import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { signOutProviders, withDeadline, createAuthQueue } from './sessionPolicy';

const authenticate = createAuthQueue();

export const FIREBASE_CONFIG = {
  projectId: 'billturn-007',
  appId: '1:413071046623:android:115fbbe0b9f613efb4f66a',
  webClientId: '413071046623-vkke5fhbq5d6spoa6ntaee1ehi2ogkiu.apps.googleusercontent.com',
};

// Safely access native firebase imports if available
export let authModule: any = null;
export let firestoreModule: any = null;
export let messagingModule: any = null;

try {
  authModule = require('@react-native-firebase/auth').default;
  firestoreModule = require('@react-native-firebase/firestore').default;
} catch (e) {
  console.warn('Native Firebase modules not loaded.');
}

try {
  messagingModule = require('@react-native-firebase/messaging').default;
} catch (e) {
  console.warn('Native Firebase messaging module not loaded.');
}

// Initialize Google Sign-In
export function initGoogleSignIn() {
  try {
    GoogleSignin.configure({
      webClientId: FIREBASE_CONFIG.webClientId,
      offlineAccess: false,
    });
  } catch (error) {
    console.warn('Google Sign-In configuration skipped');
  }
}

export function signInWithGoogle() { return authenticate(performGoogleSignIn); }

async function performGoogleSignIn() {
  try {
    if (!authModule) throw new Error('Firebase is unavailable on this device.');
    await GoogleSignin.hasPlayServices();
    const userInfo = await GoogleSignin.signIn();

    // Check if we got the new user object structure (idToken is in data.idToken in newer versions)
    // @ts-ignore
    const idToken = userInfo.idToken || userInfo.data?.idToken;

    if (authModule && idToken) {
      const googleCredential = authModule.GoogleAuthProvider.credential(idToken);
      return authModule().signInWithCredential(googleCredential);
    }
    if (userInfo.type === 'cancelled') return null;
    throw new Error('Google did not return a sign-in token. Please retry.');
  } catch (error) {
    throw error;
  }
}

export function signOutFirebase() { return authenticate(performSignOut); }

async function performSignOut() {
  // Expired-session logout also invalidates remote notifications for this device.
  await Promise.all([
    messagingModule ? withDeadline(messagingModule().deleteToken(), 1500).catch(() => undefined) : Promise.resolve(),
    signOutProviders(async () => { if (authModule) await authModule().signOut(); }, async () => { await GoogleSignin.signOut(); }),
  ]);
}

export function isNativeFirebaseAvailable(): boolean {
  return authModule !== null && firestoreModule !== null;
}

export function deleteVerifiedAccount(uid: string, cleanup: () => Promise<void>) {
  return authenticate(async () => {
    const user = authModule?.().currentUser;
    if (!user || user.uid !== uid) throw new Error('Please sign in again.');
    const result: any = await GoogleSignin.signIn();
    const token = result.data?.idToken || result.idToken;
    if (!token) throw new Error('Google verification cancelled.');
    await user.reauthenticateWithCredential(authModule.GoogleAuthProvider.credential(token));
    if (authModule().currentUser?.uid !== uid) throw new Error('Account changed.');
    await cleanup();
    try {
      if (authModule().currentUser?.uid !== uid) throw new Error('Account changed.');
      await user.delete();
    } catch {
      throw new Error('Room profiles were removed. Retry account deletion from My rooms to finish.');
    }
    await Promise.allSettled([GoogleSignin.signOut(), messagingModule?.().deleteToken()]);
  });
}
