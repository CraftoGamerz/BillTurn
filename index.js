import { registerRootComponent } from 'expo';
import messaging from '@react-native-firebase/messaging';
import App from './App';

// Android presents FCM notification payloads while the app is backgrounded or
// closed; this also preserves data-only payload handling in those states.
messaging().setBackgroundMessageHandler(async () => undefined);

registerRootComponent(App);
