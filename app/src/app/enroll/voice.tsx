import { Ionicons } from '@expo/vector-icons';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { enrollToNode, NodeGate, ResultCard } from '@/components/enroll';
import { C, PageHeader } from '@/components/family';
import { useReadyNode, type EnrollResult } from '@/lib/node';
import { deleteTempFiles, keepRecording } from '@/lib/temp-files';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

/** 노드 문서의 권장 문장 (Node 등록 CLI와 같음) */
const SENTENCES = [
  '하이 엘지, 불 켜줘',
  '하이 엘지, 에어컨 켜줘',
  '오늘 저녁은 뭐 먹을까요',
  '방 안이 조금 덥네요',
  '내일 아침 일곱 시에 깨워 주세요',
];
const MIN_MS = 800;      // 노드: 말소리 0.8초 이상
const MAX_MS = 15000;    // 노드: 15초 이하

/** 목소리 등록: 문장 5개 녹음 → 노드 */
export default function VoiceEnrollScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { homeId } = useSession();
  const { memberId, identity, name } = useLocalSearchParams<{ memberId: string; identity: string; name: string }>();
  const { status: nodeStatus, node, retry: findNode } = useReadyNode();

  // 아이폰에서 m4a(AAC)로 녹음됨
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recState = useAudioRecorderState(recorder);
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [clips, setClips] = useState<(string | null)[]>(SENTENCES.map(() => null));
  const [current, setCurrent] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<EnrollResult | null>(null);

  useEffect(() => {
    (async () => {
      const { granted } = await AudioModule.requestRecordingPermissionsAsync();
      setPermission(granted ? 'granted' : 'denied');
      if (granted) await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
    })();
    return () => {
      setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
    };
  }, []);

  // 15초가 넘으면 알아서 멈춤
  useEffect(() => {
    if (recState.isRecording && recState.durationMillis >= MAX_MS) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recState.isRecording, recState.durationMillis]);

  // 화면을 나가면 녹음 파일을 폰에서 지움 (생체정보는 노드에만)
  const clipsRef = useRef<(string | null)[]>([]);
  clipsRef.current = clips;
  useEffect(() => () => deleteTempFiles(clipsRef.current), []);

  const recorded = clips.filter(Boolean).length;
  const allDone = recorded === SENTENCES.length;

  async function start(index: number) {
    if (recState.isRecording) return;
    setCurrent(index);
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      toast('녹음을 시작하지 못했어요.');
    }
  }

  async function stop() {
    if (!recState.isRecording) return;
    const ms = recState.durationMillis;
    await recorder.stop();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (ms < MIN_MS || !recorder.uri) {
      deleteTempFiles([recorder.uri]);
      toast('너무 짧아요. 문장을 끝까지 읽어 주세요.');
      return;
    }
    let uri: string;
    try {
      uri = keepRecording(recorder.uri, current);
    } catch {
      toast('녹음을 저장하지 못했어요. 다시 녹음해 주세요.');
      return;
    }
    deleteTempFiles([clips[current]]); // 같은 문장을 다시 녹음했으면 예전 녹음은 지움
    const next = [...clips];
    next[current] = uri;
    setClips(next);
    // 아직 안 한 다음 문장으로
    const nextIndex = next.findIndex((c) => !c);
    if (nextIndex >= 0) setCurrent(nextIndex);
  }

  async function upload() {
    if (!node || !homeId) return;
    setUploading(true);
    try {
      const r = await enrollToNode(node, homeId, Number(memberId), identity, 'voice', clips as string[]);
      setResult(r);
    } catch (e) {
      toast(e instanceof Error ? e.message : '등록하지 못했어요.');
    } finally {
      setUploading(false);
    }
  }

  function retry() {
    deleteTempFiles(clips);
    setClips(SENTENCES.map(() => null));
    setCurrent(0);
    setResult(null);
  }

  const header = <PageHeader title={`${name ?? ''} 목소리 등록`} />;

  if (nodeStatus !== 'ready' && !result) {
    return (
      <View style={styles.root}>
        <Stack.Screen options={{ headerShown: false }} />
        {header}
        <View style={styles.pad}>
          <NodeGate status={nodeStatus} onRetry={findNode} />
        </View>
      </View>
    );
  }

  if (permission === 'denied') {
    return (
      <View style={styles.root}>
        <Stack.Screen options={{ headerShown: false }} />
        {header}
        <View style={[styles.pad, styles.center]}>
          <Ionicons name="mic-off-outline" size={44} color={C.accent} />
          <Text style={styles.title}>마이크를 쓸 수 있게 허용해 주세요</Text>
          <Pressable style={styles.primary} onPress={() => Linking.openSettings()}>
            <Text style={styles.primaryText}>설정 열기</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (result) {
    return (
      <View style={styles.root}>
        <Stack.Screen options={{ headerShown: false }} />
        {header}
        <ScrollView contentContainerStyle={[styles.pad, { gap: 16, paddingBottom: insets.bottom + 24 }]}>
          <ResultCard result={result} unit="녹음" />
          <Pressable style={styles.primary} onPress={result.saved ? () => router.back() : retry}>
            <Text style={styles.primaryText}>{result.saved ? '완료' : '다시 녹음하기'}</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  const recording = recState.isRecording;

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      {header}
      <ScrollView contentContainerStyle={[styles.pad, { gap: 12, paddingBottom: insets.bottom + 180 }]}>
        <Text style={styles.desc}>
          조용한 곳에서 평소 말투로 한 문장씩 읽어 주세요. 문장을 누르면 다시 녹음할 수 있어요.
        </Text>
        {SENTENCES.map((s, i) => {
          const active = i === current;
          return (
            <Pressable
              key={s}
              disabled={recording}
              onPress={() => setCurrent(i)}
              style={[styles.sentence, active && styles.sentenceActive]}>
              <View style={[styles.badge, clips[i] ? styles.badgeDone : null]}>
                {clips[i] ? (
                  <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                ) : (
                  <Text style={styles.badgeText}>{i + 1}</Text>
                )}
              </View>
              <Text style={[styles.sentenceText, active && styles.sentenceTextActive]}>{s}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* 아래 녹음 버튼 */}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        {allDone && !recording ? (
          <>
            <Pressable style={[styles.primary, styles.wide, uploading && styles.off]} disabled={uploading} onPress={upload}>
              {uploading ? (
                <View style={styles.row}>
                  <ActivityIndicator color="#FFFFFF" />
                  <Text style={styles.primaryText}>등록하는 중...</Text>
                </View>
              ) : (
                <Text style={styles.primaryText}>등록하기</Text>
              )}
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.now}>
              {recording ? `녹음 중 ${(recState.durationMillis / 1000).toFixed(1)}초` : `"${SENTENCES[current]}"`}
            </Text>
            <Pressable
              accessibilityLabel={recording ? '녹음 멈추기' : '녹음 시작'}
              disabled={permission !== 'granted'}
              onPress={() => (recording ? stop() : start(current))}
              style={[styles.mic, recording && styles.micOn]}>
              <Ionicons name={recording ? 'stop' : 'mic'} size={34} color="#FFFFFF" />
            </Pressable>
            <Text style={styles.tip}>
              {recording ? '다 읽었으면 눌러서 멈춰요' : `눌러서 녹음 시작 · ${recorded}/${SENTENCES.length}`}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  pad: { paddingHorizontal: 20 },
  center: { alignItems: 'center', gap: 12, marginTop: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  title: { fontSize: 20, fontWeight: '700', color: C.text, textAlign: 'center' },
  desc: { fontSize: 15, color: C.muted, lineHeight: 22, marginBottom: 4 },

  sentence: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 18,
    padding: 16, borderWidth: 2, borderColor: 'transparent',
  },
  sentenceActive: { borderColor: C.accent },
  sentenceText: { flex: 1, fontSize: 17, color: C.muted },
  sentenceTextActive: { color: C.text, fontWeight: '600' },
  badge: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' },
  badgeDone: { backgroundColor: C.ok },
  badgeText: { fontSize: 13, fontWeight: '700', color: C.muted },

  bottom: {
    position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: 12,
    paddingTop: 16, paddingHorizontal: 20, backgroundColor: C.bg,
  },
  now: { fontSize: 16, fontWeight: '600', color: C.text, textAlign: 'center' },
  mic: { width: 78, height: 78, borderRadius: 39, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  micOn: { backgroundColor: C.danger },
  tip: { fontSize: 13, color: C.muted },

  primary: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 24, alignItems: 'center' },
  wide: { alignSelf: 'stretch' },
  primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  off: { opacity: 0.6 },
});
