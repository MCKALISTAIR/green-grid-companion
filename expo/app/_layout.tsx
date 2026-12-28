// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import '../global.css';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import Constants from 'expo-constants';
import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colorScheme } from 'nativewind';
import { useEffect, useLayoutEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { LovableApiGate } from '../components/lovable-api-gate';
import { LovablePreviewErrorReporter } from '../components/lovable-preview-error-reporter';
import { isEmbeddedWeb, LovablePreviewSafeArea } from '../components/lovable-preview-safe-area';
import { LovablePreviewTextSelection } from '../components/lovable-preview-text-selection';
import { LovableSimulatorGuard } from '../components/lovable-simulator-guard';
import { platformStackOptions } from '../components/native/stackOptions';
import { OSBridge } from '../components/os/OSBridge';
import { ExpandHost } from '../components/ui/ExpandCard';
import { publishOS } from '../lib/os';
import { ReminderSync } from '../lib/reminders';
import { ReduceMotionSync, useEntranceReady } from '../lib/motion';
import { navigationThemes, useAppColorScheme } from '../lib/theme';
import { useStopOldAppPush } from '../lib/upgrade';
import { ToastHost } from '../components/ui/Toast';

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const userInterfaceStyle = Constants.expoConfig?.userInterfaceStyle ?? 'light';

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context('./', true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return 'index';
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(',')) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`))
    ? group
    : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export { AppErrorBoundary as ErrorBoundary };

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();
  const [fontsLoaded, fontsFailed] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  // A phone updated from 1.6.0 must not also get the old server's daily outlook.
  useStopOldAppPush();

  useEffect(() => {
    // Press and hold the app icon: straight to the plan or the regions ranking.
    void publishOS({
      quickActions: [
        {
          id: 'plan',
          title: 'Plan a run',
          subtitle: 'Find the cleanest time',
          symbol: 'clock',
          route: '/plan',
        },
        {
          id: 'regions',
          title: 'Compare regions',
          subtitle: 'Cleanest first',
          symbol: 'map',
          route: '/regions',
        },
      ],
    });
  }, []);

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    if (Platform.OS !== 'web') return;
    colorScheme.set(userInterfaceStyle === 'automatic' ? 'system' : userInterfaceStyle);
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== 'web') return;
    document.documentElement.classList.toggle('dark', scheme === 'dark');
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  // A failed font load still opens the app, in the system face.
  if (!entranceReady || (!fontsLoaded && !fontsFailed)) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style="auto" />
                <ReminderSync />
                <ExpandHost>
                  <LovableApiGate>
                    <Stack
                      screenOptions={{
                        headerShown: false,
                        ...platformStackOptions,
                      }}
                    >
                      <Stack.Screen
                        name="welcome"
                        options={{ animation: 'none', gestureEnabled: false }}
                      />
                      <Stack.Screen name="places" options={{ presentation: 'modal' }} />
                    </Stack>
                  </LovableApiGate>
                </ExpandHost>
                <ToastHost />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
