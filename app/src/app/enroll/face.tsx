import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { enrollToNode, NodeGate, ResultCard } from '@/components/enroll';
import { C, PageHeader } from '@/components/family';
import { useReadyNode, type EnrollResult } from '@/lib/node';
import { deleteTempFiles } from '@/lib/temp-files';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

/** 한 장씩 다르게 찍어야 방 카메라가 여러 각도에서도 알아봐요 (노드 문서: 정면·좌우·위아래) */
const POSES = [
  '정면을 봐 주세요',
  '고개를 왼쪽으로 살짝 돌려 주세요',
  '고개를 오른쪽으로 살짝 돌려 주세요',
  '턱을 살짝 들어 주세요',
  '턱을 살짝 내려 주세요',
];

/** 얼굴 등록: 셀카 5장 → 노드 */
export default function FaceEnrollScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { homeId } = useSession();
  const { memberId, identity, name } = useLocalSearchParams<{ memberId: string; identity: string; name: string }>();
  const { status: nodeStatus, node, retry: findNode } = useReadyNode();
  const [permission, requestPermission] = useCameraPermissions();

  const camera = useRef<CameraView>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [shooting, setShooting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<EnrollResult | null>(null);

  const done = photos.length >= POSES.length;

  // 화면을 나가면 찍은 사진을 폰에서 지움 (생체정보는 노드에만)
  const photosRef = useRef<string[]>([]);
  photosRef.current = photos;
  useEffect(() => () => deleteTempFiles(photosRef.current), []);

  async function shoot() {
    if (!camera.current || shooting) return;
    setShooting(true);
    try {
      const pic = await camera.current.takePictureAsync({ quality: 0.7 });
      if (pic?.uri) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setPhotos((p) => [...p, pic.uri]);
      }
    } catch {
      toast('사진을 찍지 못했어요. 다시 눌러 주세요.');
    } finally {
      setShooting(false);
    }
  }

  function retake() {
    deleteTempFiles(photos);
    setPhotos([]);
    setResult(null);
  }

  async function upload() {
    if (!node || !homeId) return;
    setUploading(true);
    try {
      const r = await enrollToNode(node, homeId, Number(memberId), identity, 'face', photos);
      setResult(r);
    } catch (e) {
      toast(e instanceof Error ? e.message : '등록하지 못했어요.');
    } finally {
      setUploading(false);
    }
  }

  const header = <PageHeader title={`${name ?? ''} 얼굴 등록`} />;

  // 노드 연결 확인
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

  // 카메라 권한
  if (!permission) return <View style={styles.root} />;
  if (!permission.granted) {
    return (
      <View style={styles.root}>
        <Stack.Screen options={{ headerShown: false }} />
        {header}
        <View style={[styles.pad, styles.center]}>
          <Ionicons name="camera-outline" size={44} color={C.accent} />
          <Text style={styles.title}>카메라를 쓸 수 있게 허용해 주세요</Text>
          <Text style={styles.desc}>사진은 EYEAR 기기에서 특징만 뽑고 바로 지워져요.</Text>
          <Pressable
            style={styles.primary}
            onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}>
            <Text style={styles.primaryText}>{permission.canAskAgain ? '허용하기' : '설정 열기'}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // 결과
  if (result) {
    return (
      <View style={styles.root}>
        <Stack.Screen options={{ headerShown: false }} />
        {header}
        <ScrollView contentContainerStyle={[styles.pad, { gap: 16, paddingBottom: insets.bottom + 24 }]}>
          <ResultCard result={result} unit="사진" />
          <Thumbs photos={photos} rejected={result.rejected.map((r) => r.index)} />
          {result.saved ? (
            <Pressable style={styles.primary} onPress={() => router.back()}>
              <Text style={styles.primaryText}>완료</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.primary} onPress={retake}>
              <Text style={styles.primaryText}>다시 찍기</Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    );
  }

  // 다 찍음 → 확인 후 보내기
  if (done) {
    return (
      <View style={styles.root}>
        <Stack.Screen options={{ headerShown: false }} />
        {header}
        <ScrollView contentContainerStyle={[styles.pad, { gap: 16, paddingBottom: insets.bottom + 24 }]}>
          <Text style={styles.title}>사진 5장을 다 찍었어요</Text>
          <Text style={styles.desc}>얼굴이 잘 보이는지 확인하고 등록해 주세요.</Text>
          <Thumbs photos={photos} />
          <Pressable style={[styles.primary, uploading && styles.off]} disabled={uploading} onPress={upload}>
            {uploading ? (
              <View style={styles.row}>
                <ActivityIndicator color="#FFFFFF" />
                <Text style={styles.primaryText}>등록하는 중...</Text>
              </View>
            ) : (
              <Text style={styles.primaryText}>등록하기</Text>
            )}
          </Pressable>
          <Pressable style={styles.secondary} disabled={uploading} onPress={retake}>
            <Text style={styles.secondaryText}>처음부터 다시 찍기</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  // 찍는 중
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      {header}
      <View style={styles.pad}>
        <Text style={styles.step}>
          {photos.length + 1} / {POSES.length}
        </Text>
        <Text style={styles.title}>{POSES[photos.length]}</Text>
      </View>

      <View style={styles.cameraBox}>
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="front" />
        {/* 얼굴 위치 안내 타원 */}
        <View pointerEvents="none" style={styles.oval} />
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        <Thumbs photos={photos} small />
        <Pressable accessibilityLabel="사진 찍기" style={styles.shutter} disabled={shooting} onPress={shoot}>
          <View style={styles.shutterInner} />
        </Pressable>
        <Text style={styles.tip}>밝은 곳에서, 한 사람만 나오게 찍어 주세요</Text>
      </View>
    </View>
  );
}

function Thumbs({ photos, rejected = [], small }: { photos: string[]; rejected?: number[]; small?: boolean }) {
  const size = small ? 44 : 60;
  return (
    <View style={styles.thumbs}>
      {POSES.map((_, i) => (
        <View key={i} style={[styles.thumb, { width: size, height: size }, rejected.includes(i) && styles.thumbBad]}>
          {photos[i] ? <Image source={{ uri: photos[i] }} style={StyleSheet.absoluteFill} /> : null}
          {rejected.includes(i) ? (
            <View style={styles.thumbX}>
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  pad: { paddingHorizontal: 20 },
  center: { alignItems: 'center', gap: 12, marginTop: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  step: { fontSize: 14, fontWeight: '700', color: C.accent },
  title: { fontSize: 22, fontWeight: '700', color: C.text, marginTop: 4, textAlign: 'left' },
  desc: { fontSize: 15, color: C.muted, lineHeight: 22 },

  cameraBox: {
    flex: 1, marginHorizontal: 20, marginTop: 16, borderRadius: 28, overflow: 'hidden',
    backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center',
  },
  oval: { width: '62%', aspectRatio: 0.78, borderRadius: 999, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)', borderStyle: 'dashed' },

  bottom: { alignItems: 'center', gap: 14, paddingTop: 16 },
  shutter: { width: 78, height: 78, borderRadius: 39, borderWidth: 4, borderColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: C.accent },
  tip: { fontSize: 13, color: C.muted },

  thumbs: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  thumb: { borderRadius: 12, overflow: 'hidden', backgroundColor: C.line },
  thumbBad: { borderWidth: 2, borderColor: C.danger },
  thumbX: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(220,38,38,0.45)', alignItems: 'center', justifyContent: 'center' },

  primary: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 24, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  off: { opacity: 0.6 },
  secondary: { alignItems: 'center', paddingVertical: 12 },
  secondaryText: { color: C.muted, fontSize: 15, fontWeight: '600' },
});
