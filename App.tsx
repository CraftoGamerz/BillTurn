import {UpdatePrompt} from './src/components/AppUpdates';
import { useThemeStore } from './src/store/useThemeStore';
import { useAppTheme } from './src/theme/useAppTheme';
import React, { useEffect } from 'react';
import { StatusBar, LogBox, AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { RootNavigator } from './src/navigation/RootNavigator';
import { useBillTurnStore } from './src/store/useBillTurnStore';
import { authModule } from './src/services/firebase';
import { AppErrorBoundary } from './src/components/AppErrorBoundary';
import { initializeNotifications, setNotificationAppState } from './src/services/notifications';

LogBox.ignoreLogs([
  'Non-serializable values were found in the navigation state',
  'Sending `onAnimatedValueUpdate`',
]);

export default function App() {
  const { color: themeColor } = useAppTheme();

  const setUser = useBillTurnStore((s) => s.setUser);
  const findAndLoadUserRoom = useBillTurnStore((s) => s.findAndLoadUserRoom);
  const refreshPushToken = useBillTurnStore((s) => s.refreshPushToken);

  useEffect(() => {
    void useThemeStore.getState().hydrate().catch(() => undefined);
    initializeNotifications().then(() => refreshPushToken()).catch(() => undefined);
    setNotificationAppState(AppState.currentState);
    let previousAppState = AppState.currentState;
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      setNotificationAppState(nextState);
      if (nextState === 'active' && previousAppState !== 'active') {
        void refreshPushToken();
        const state=useBillTurnStore.getState();
        // Live listeners survive backgrounding. Only rebuild them after an error.
        if (state.syncStatus==='error' || !state.financialReady) {
          void state.refreshRoomData().catch(()=>undefined);
        } else if (!state.financialRefreshing) {
          void state.refreshFinancialData().catch(()=>undefined);
        }
      }
      previousAppState = nextState;
    });
    if (authModule) {
      const unsubscribe = authModule().onAuthStateChanged((user: any) => {
        const previousUid = useBillTurnStore.getState().user?.uid;
        if (user) {
          const userProfile = {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
          };
          setUser(userProfile);
          if (previousUid !== user.uid) void findAndLoadUserRoom(user.uid);
        } else {
          setUser(null);
        }
      });
      return () => {
        appStateSubscription.remove();
        unsubscribe();
      };
    }
    setUser(null);
    return () => appStateSubscription.remove();
  }, [findAndLoadUserRoom, refreshPushToken, setUser]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor={themeColor("#080D1C")} />
        <AppErrorBoundary>
        <UpdatePrompt />
          <RootNavigator />
        </AppErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
