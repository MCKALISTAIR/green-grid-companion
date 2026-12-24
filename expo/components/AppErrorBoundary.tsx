import { type ErrorBoundaryProps } from 'expo-router';
import { Pressable, Text, useColorScheme, View } from 'react-native';

import { palette, space } from '@/lib/theme';

/** Fallback when a route throws. Expo Router looks for this export on layouts and screens. */
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = palette[scheme];

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: space.margin,
        gap: space.stack,
        backgroundColor: c.background,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 22, fontWeight: '700', color: c.foreground, textAlign: 'center' }}
      >
        Something went wrong
      </Text>
      <Text style={{ fontSize: 15, color: c.mutedForeground, textAlign: 'center' }}>
        GridSense hit a problem on this screen. You can try again.
      </Text>
      {__DEV__ ? (
        <Text style={{ fontSize: 13, color: c.mutedForeground, textAlign: 'center' }}>
          {error.message}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          void retry();
        }}
        style={{
          minHeight: 44,
          paddingHorizontal: space.inset,
          paddingVertical: space.item,
          borderRadius: 12,
          backgroundColor: c.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 16, fontWeight: '600', color: c.primaryForeground }}>
          Try again
        </Text>
      </Pressable>
    </View>
  );
}
