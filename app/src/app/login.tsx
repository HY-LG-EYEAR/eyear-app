import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Body, Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage, SERVER_URL } from '@/lib/api';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const theme = useTheme();
  const toast = useToast();
  const { signIn, signInWithCode } = useSession();
  const [busy, setBusy] = useState(false);

  async function attempt(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      toast(errorMessage(e));
      setBusy(false);
    }
  }

  // 시작하기: Spring 로그인 페이지를 팝업으로 열고, 돌아오면 코드를 토큰으로 바꾼다
  const start = () =>
    attempt(async () => {
      const redirectUri = Linking.createURL('auth');   // Expo Go: exp://IP:포트/--/auth, 실제 앱: eyear://auth
      const loginUrl = `${SERVER_URL}/auth/login?redirect_uri=${encodeURIComponent(redirectUri)}`;
      console.log('로그인 주소:', loginUrl);
      const result = await WebBrowser.openAuthSessionAsync(
        `${SERVER_URL}/auth/login?redirect_uri=${encodeURIComponent(redirectUri)}`,
        redirectUri,
      );
      if (result.type !== 'success') {
        setBusy(false);   // 사용자가 팝업을 닫음
        return;
      }
      const code = Linking.parse(result.url).queryParams?.code;
      if (typeof code !== 'string') throw new Error('로그인 정보를 받지 못했습니다.');
      await signInWithCode(code);
    });

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <View style={styles.top}>
        <Pressable style={[styles.lang, { borderColor: '#d1d5db' }]}>
          <Text style={{ color: theme.text }}>대한민국/한국어  ⌄</Text>
        </Pressable>
      </View>

      <View style={styles.middle}>
        <View style={styles.brand}>
          <Icon name="home" color={theme.accent} size={40} />
          <Text style={[styles.brandText, { color: theme.text }]}>EYEAR</Text>
        </View>
        <Body muted style={styles.center}>집 안의 가전을 한곳에서 제어하세요.</Body>
      </View>

      <View style={styles.bottom}>
        <Button label="시작하기" variant="primary" onPress={start} disabled={busy} />
        <Button
          label="데모 계정으로 둘러보기"
          onPress={() => attempt(() => signIn('demo@example.com', 'demo1234'))}
          disabled={busy}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { alignItems: 'center', paddingTop: Spacing.four },
  lang: { borderWidth: 1, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 20 },
  middle: { flex: 1, justifyContent: 'center', gap: Spacing.two },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  brandText: { fontSize: 36, fontWeight: '800', letterSpacing: 1 },
  center: { textAlign: 'center' },
  bottom: { padding: Spacing.four, gap: Spacing.three },
});