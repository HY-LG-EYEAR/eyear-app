import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Body, Button } from '@/components/ui';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { SessionProvider, useSession } from '@/providers/session';
import { ToastProvider } from '@/providers/toast';

SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { status, bootError, retry, needsOnboarding } = useSession();
  const theme = useTheme();

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync();
  }, [status]);

  if (status === 'loading') return null;

  if (status === 'error') {
    return (
      <View style={[styles.boot, { backgroundColor: theme.background }]}>
        <Body style={styles.bootMessage}>{bootError}</Body>
        <Button label="다시 시도" onPress={retry} />
      </View>
    );
  }

  const signedIn = status === 'signedIn';
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }}>
      <Stack.Protected guard={signedIn} redirectTo="/login">
        {/* 가족이 아직 없으면(처음 가입) 처음 설정 화면부터 */}
        <Stack.Protected guard={!needsOnboarding} redirectTo="/onboarding">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="devices/new" />
          <Stack.Screen name="devices/[id]" />
          <Stack.Screen name="routines/new" />
          <Stack.Screen name="routines/[id]" />
          <Stack.Screen name="diagnosis/index" />
          <Stack.Screen name="diagnosis/[id]" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="homes" />
          <Stack.Screen name="support" />
        </Stack.Protected>
        <Stack.Protected guard={needsOnboarding} redirectTo="/">
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        </Stack.Protected>
      </Stack.Protected>
      <Stack.Protected guard={!signedIn} redirectTo="/">
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const theme = useTheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style="auto" />
      <View style={[styles.root, { backgroundColor: theme.background }]}>
        <View style={styles.column}>
          <SessionProvider>
            <ToastProvider>
              <Navigator />
            </ToastProvider>
          </SessionProvider>
        </View>
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center' },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? MaxContentWidth : undefined,
  },
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.four, padding: Spacing.five },
  bootMessage: { textAlign: 'center' },
});
