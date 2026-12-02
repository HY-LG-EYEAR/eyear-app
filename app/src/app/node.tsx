import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, PageHeader } from '@/components/family';
import { isDemoNode, pairNode, parseNodeQr, saveNode, useNodeConfig, type DiscoverResult } from '@/lib/node';
import { useToast } from '@/providers/toast';

type Phase = 'scan' | 'searching' | 'done' | 'manual';

/** EYEAR 기기 연결: 기기에 붙은 QR 코드를 찍으면 끝 */
export default function NodeScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { node, reload } = useNodeConfig();
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>('scan');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<DiscoverResult | null>(null);
  const [manualCode, setManualCode] = useState('');
  const busy = useRef(false);

  async function pair(qr: { code: string; url?: string }) {
    setPhase('searching');
    setProgress(0);
    const r = await pairNode(qr, setProgress);
    setResult(r);
    setPhase('done');
    await reload();
    if (r.status === 'found') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  function onScanned({ data }: BarcodeScanningResult) {
    if (busy.current || phase !== 'scan') return;
    const qr = parseNodeQr(data);
    if (!qr) {
      busy.current = true;
      toast('EYEAR 기기의 QR 코드가 아니에요.');
      setTimeout(() => (busy.current = false), 2000);
      return;
    }
    busy.current = true;
    pair(qr).finally(() => (busy.current = false));
  }

  async function disconnect() {
    await saveNode(null);
    await reload();
    setResult(null);
    setPhase('scan');
    toast('연결을 해제했어요.');
  }

  const body = (() => {
    // 찾는 중
    if (phase === 'searching') {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.accent} />
          <Text style={styles.title}>EYEAR 기기를 찾고 있어요</Text>
          <Text style={styles.desc}>기기와 같은 와이파이에 있어야 해요.</Text>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </View>
      );
    }

    // 결과
    if (phase === 'done' && result) {
      const ok = result.status === 'found';
      const title = ok
        ? 'EYEAR 기기와 연결됐어요'
        : result.status === 'badCode'
          ? '다른 집의 기기예요'
          : result.status === 'cellular'
            ? '지금 모바일 데이터를 쓰고 있어요'
            : '기기를 찾지 못했어요';
      const message = ok
        ? '이제 얼굴과 목소리를 등록할 수 있어요.'
        : result.status === 'badCode'
          ? '우리 집 기기에 붙은 QR 코드를 찍어 주세요.'
          : result.status === 'cellular'
            ? 'QR 코드는 저장했어요.\n집 와이파이에 연결하면 기기를 찾을 수 있어요.'
            : 'QR 코드는 저장했어요.\n기기가 켜져 있는지, 폰이 기기와 같은 와이파이에 있는지 확인해 주세요.';
      return (
        <View style={styles.center}>
          <Ionicons
            name={ok ? 'checkmark-circle' : 'alert-circle'}
            size={64}
            color={ok ? C.ok : result.status === 'badCode' ? C.danger : '#F59E0B'}
          />
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.desc}>{message}</Text>
          {ok ? (
            <Pressable style={styles.primary} onPress={() => router.back()}>
              <Text style={styles.primaryText}>완료</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.primary} onPress={() => setPhase('scan')}>
              <Text style={styles.primaryText}>다시 찍기</Text>
            </Pressable>
          )}
        </View>
      );
    }

    // QR이 안 찍힐 때: 기기 QR 아래 적힌 6자리 숫자 직접 입력
    if (phase === 'manual') {
      return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.manual} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>기기 코드를 입력해 주세요</Text>
            <Text style={styles.desc}>EYEAR 기기의 QR 코드 아래에 적힌 6자리 숫자예요.</Text>
            <TextInput
              value={manualCode}
              onChangeText={(t) => setManualCode(t.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              placeholderTextColor="#C4C9D2"
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
              style={styles.codeInput}
            />
            <Pressable
              style={[styles.primary, manualCode.length !== 6 && styles.off]}
              disabled={manualCode.length !== 6}
              onPress={() => pair({ code: manualCode })}>
              <Text style={styles.primaryText}>연결하기</Text>
            </Pressable>
            <Pressable style={styles.link} onPress={() => setPhase('scan')}>
              <Text style={styles.linkText}>QR 코드로 연결하기</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      );
    }

    // 카메라 권한
    if (!permission) return null;
    if (!permission.granted) {
      return (
        <View style={styles.center}>
          <Ionicons name="qr-code-outline" size={48} color={C.accent} />
          <Text style={styles.title}>QR 코드를 찍으려면{'\n'}카메라를 허용해 주세요</Text>
          <Pressable
            style={styles.primary}
            onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}>
            <Text style={styles.primaryText}>{permission.canAskAgain ? '허용하기' : '설정 열기'}</Text>
          </Pressable>
        </View>
      );
    }

    // QR 찍기
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.pad}>
          {node ? (
            <View style={styles.connected}>
              <Ionicons name="checkmark-circle" size={20} color={C.ok} />
              <Text style={styles.connectedText}>
                {isDemoNode(node)
                  ? '시연 모드로 연결되어 있어요 (실제 기기 없음)'
                  : node.url
                    ? 'EYEAR 기기와 연결되어 있어요'
                    : '기기 코드가 저장되어 있어요'}
              </Text>
              <Pressable hitSlop={8} onPress={disconnect}>
                <Text style={styles.disconnect}>해제</Text>
              </Pressable>
            </View>
          ) : null}
          <Text style={styles.title}>EYEAR 기기의{'\n'}QR 코드를 찍어 주세요</Text>
          <Text style={styles.desc}>기기 옆면이나 바닥에 붙어 있어요.</Text>
        </View>
        <View style={styles.cameraBox}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={onScanned}
          />
          <View pointerEvents="none" style={styles.frame} />
        </View>
        <Pressable style={[styles.link, { paddingBottom: insets.bottom + 16 }]} onPress={() => setPhase('manual')}>
          <Text style={styles.linkText}>QR 코드가 안 찍혀요</Text>
        </Pressable>
      </View>
    );
  })();

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title="EYEAR 기기 연결" />
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  pad: { paddingHorizontal: 20, gap: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 28, paddingBottom: 60 },

  title: { fontSize: 22, lineHeight: 30, fontWeight: '700', color: C.text, textAlign: 'center' },
  desc: { fontSize: 15, lineHeight: 22, color: C.muted, textAlign: 'center' },

  connected: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.okSoft, borderRadius: 14, padding: 12, marginBottom: 8 },
  connectedText: { flex: 1, fontSize: 14, color: C.ok, fontWeight: '600' },
  disconnect: { fontSize: 14, color: C.danger, fontWeight: '600' },

  cameraBox: {
    flex: 1, marginHorizontal: 20, marginTop: 20, borderRadius: 28, overflow: 'hidden',
    backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center',
  },
  frame: { width: '62%', aspectRatio: 1, borderRadius: 24, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)' },

  bar: { width: '80%', height: 6, borderRadius: 3, backgroundColor: C.line, overflow: 'hidden', marginTop: 8 },
  barFill: { height: '100%', backgroundColor: C.accent },

  manual: { paddingHorizontal: 24, paddingTop: 40, gap: 16 },
  codeInput: {
    backgroundColor: C.card, borderRadius: 18, paddingVertical: 18, textAlign: 'center',
    fontSize: 34, fontWeight: '700', letterSpacing: 10, color: C.text,
  },

  primary: { alignSelf: 'stretch', backgroundColor: C.accent, borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  off: { opacity: 0.4 },
  link: { alignItems: 'center', paddingTop: 16 },
  linkText: { fontSize: 15, color: C.muted, textDecorationLine: 'underline' },
});
