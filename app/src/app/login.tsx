import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Spacing } from '@/constants/theme';
import { errorMessage, SERVER_URL } from '@/lib/api';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

WebBrowser.maybeCompleteAuthSession();

/** 시작 화면 전용 색 (LG 로고 계열). 앱 공통 색(theme)은 건드리지 않는다 */
const PINK = {
  accent: '#A50034',      // 진분홍: 로고·시작하기 버튼
  text: '#2A0A14',
  muted: '#7A5562',
  line: '#E8C9D4',
  bg: ['#FBE4EC', '#FDF0F4', '#FFF8FA'] as const,   // 위 연분홍 → 아래 거의 흰색
};

export default function LoginScreen() {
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
      const result = await WebBrowser.openAuthSessionAsync(loginUrl, redirectUri);
      if (result.type !== 'success') {
        setBusy(false);   // 사용자가 팝업을 닫음
        return;
      }
      const code = Linking.parse(result.url).queryParams?.code;
      if (typeof code !== 'string') throw new Error('로그인 정보를 받지 못했습니다.');
      await signInWithCode(code);
    });

  return (
    <View style={styles.flex}>
      <LinearGradient colors={PINK.bg} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.flex}>
        <View style={styles.top}>
          <Pressable style={styles.lang}>
            <Text style={{ color: PINK.text }}>대한민국/한국어  ⌄</Text>
          </Pressable>
        </View>

        <View style={styles.middle}>
          <View style={styles.brand}>
            <Icon name="home" color={PINK.accent} size={40} />
            <Text style={styles.brandText}>EYEAR</Text>
          </View>
          <Text style={styles.sub}>집 안의 가전을 한곳에서 제어하세요.</Text>
        </View>

        <View style={styles.bottom}>
          <Pressable
            accessibilityRole="button"
            onPress={start}
            disabled={busy}
            style={({ pressed }) => [styles.primary, (pressed || busy) && styles.pressed]}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>시작하기</Text>}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => attempt(() => signIn('demo@example.com', 'demo1234'))}
            disabled={busy}
            style={({ pressed }) => [styles.secondary, (pressed || busy) && styles.pressed]}>
            <Text style={styles.secondaryText}>데모 계정으로 둘러보기</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { alignItems: 'center', paddingTop: Spacing.four },
  lang: {
    borderWidth: 1, borderColor: PINK.line, backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: 999, paddingVertical: 10, paddingHorizontal: 20,
  },
  middle: { flex: 1, justifyContent: 'center', gap: Spacing.two },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  brandText: { fontSize: 36, fontWeight: '800', letterSpacing: 1, color: PINK.accent },
  sub: { textAlign: 'center', fontSize: 15, color: PINK.muted },
  bottom: { padding: Spacing.four, gap: Spacing.three },
  primary: { backgroundColor: PINK.accent, borderRadius: 14, paddingVertical: 17, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  secondary: {
    backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 17, alignItems: 'center',
    borderWidth: 1, borderColor: PINK.line,
  },
  secondaryText: { color: PINK.text, fontSize: 17, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
