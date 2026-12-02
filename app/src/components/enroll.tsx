import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { C } from '@/components/family';
import { api } from '@/lib/api';
import { nodeApi, REJECT_REASON, type EnrollResult, type NodeConfig, type NodeStatus } from '@/lib/node';

export type EnrollKind = 'face' | 'voice';

/**
 * 노드에 등록하고, 저장되면 백엔드에 "등록됨"을 기록한다.
 *   1) PUT  노드 가족 목록에 추가 (이미 있으면 그대로)
 *   2) POST 사진·녹음 보내기
 *   3) PATCH 백엔드 등록 여부 (노드가 saved: true일 때만)
 */
export async function enrollToNode(
  node: NodeConfig,
  homeId: number,
  memberId: number,
  identity: string,
  kind: EnrollKind,
  uris: string[],
) {
  await nodeApi.addMember(node, identity);
  const result =
    kind === 'face'
      ? await nodeApi.uploadFaces(node, identity, uris)
      : await nodeApi.uploadVoices(node, identity, uris);
  if (result.saved) {
    await api(`/homes/${homeId}/family/${memberId}/enrollment`, {
      method: 'PATCH',
      body: kind === 'face' ? { faceEnrolled: true } : { voiceEnrolled: true },
    });
  }
  return result;
}

/** 기기가 준비 안 됐을 때 보여 주는 화면 (찾는 중 / QR 안 찍음 / 못 찾음) */
export function NodeGate({ status, onRetry }: { status: NodeStatus; onRetry: () => void }) {
  if (status === 'checking') {
    return (
      <View style={styles.need}>
        <ActivityIndicator size="large" color={C.accent} />
        <Text style={styles.needTitle}>EYEAR 기기를 찾고 있어요</Text>
        <Text style={styles.needText}>잠시만 기다려 주세요. 최대 20초쯤 걸려요.</Text>
        <Pressable style={{ paddingTop: 6 }} onPress={() => router.push('/node')}>
          <Text style={styles.needLink}>다른 기기 QR 코드 찍기</Text>
        </Pressable>
      </View>
    );
  }
  if (status === 'unpaired') {
    return (
      <View style={styles.need}>
        <Ionicons name="qr-code-outline" size={44} color={C.accent} />
        <Text style={styles.needTitle}>먼저 EYEAR 기기를 연결해 주세요</Text>
        <Text style={styles.needText}>기기에 붙은 QR 코드를 한 번만 찍으면 돼요.</Text>
        <Pressable style={styles.needButton} onPress={() => router.push('/node')}>
          <Text style={styles.needButtonText}>QR 코드 찍기</Text>
        </Pressable>
      </View>
    );
  }
  if (status === 'cellular') {
    return (
      <View style={styles.need}>
        <Ionicons name="cellular-outline" size={44} color="#F59E0B" />
        <Text style={styles.needTitle}>지금 모바일 데이터를 쓰고 있어요</Text>
        <Text style={styles.needText}>
          얼굴과 목소리는 집 안의 EYEAR 기기에 바로 저장돼요.{'\n'}집 와이파이에 연결한 뒤 다시 시도해 주세요.
        </Text>
        <Pressable style={styles.needButton} onPress={onRetry}>
          <Text style={styles.needButtonText}>다시 찾기</Text>
        </Pressable>
      </View>
    );
  }
  // notFound
  return (
    <View style={styles.need}>
      <Ionicons name="wifi-outline" size={44} color="#F59E0B" />
      <Text style={styles.needTitle}>EYEAR 기기를 찾지 못했어요</Text>
      <Text style={styles.needText}>기기가 켜져 있는지, 폰이 기기와 같은 와이파이에 있는지 확인해 주세요.</Text>
      <Pressable style={styles.needButton} onPress={onRetry}>
        <Text style={styles.needButtonText}>다시 찾기</Text>
      </Pressable>
      <Pressable style={{ paddingTop: 6 }} onPress={() => router.push('/node')}>
        <Text style={styles.needLink}>QR 코드 다시 찍기</Text>
      </Pressable>
    </View>
  );
}

/** 노드가 돌려준 결과: 몇 개 받았는지 + 안 받은 이유 */
export function ResultCard({ result, unit }: { result: EnrollResult; unit: string }) {
  return (
    <View style={styles.result}>
      <View style={styles.resultTop}>
        <Ionicons
          name={result.saved ? 'checkmark-circle' : 'alert-circle'}
          size={28}
          color={result.saved ? C.ok : C.danger}
        />
        <Text style={styles.resultTitle}>{result.saved ? '등록했어요' : '등록하지 못했어요'}</Text>
      </View>
      <Text style={styles.resultText}>
        {result.saved
          ? `${unit} ${result.accepted}개를 썼어요.`
          : `쓸 수 있는 ${unit}이 ${result.accepted}개뿐이에요. 3개 이상 필요해요.`}
      </Text>
      {result.rejected.map((r) => (
        <Text key={r.index} style={styles.rejected}>
          • {r.index + 1}번째 {unit}: {REJECT_REASON[r.reason] ?? r.reason}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  need: { alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 22, padding: 28, marginTop: 20 },
  needTitle: { fontSize: 17, fontWeight: '700', color: C.text, textAlign: 'center' },
  needText: { fontSize: 14, color: C.muted, textAlign: 'center' },
  needButton: { marginTop: 8, backgroundColor: C.accent, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 24 },
  needButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  needLink: { fontSize: 14, color: C.muted, textDecorationLine: 'underline' },

  result: { backgroundColor: C.card, borderRadius: 22, padding: 20, gap: 8 },
  resultTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultTitle: { fontSize: 18, fontWeight: '700', color: C.text },
  resultText: { fontSize: 15, color: C.text, lineHeight: 22 },
  rejected: { fontSize: 14, color: C.muted, lineHeight: 21 },
});
