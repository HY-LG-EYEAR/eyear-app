import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { memberColor } from '@/components/presence-overlay';
import { POSTURE_LABEL, roomName } from '@/constants/world';
import { formatSeenAt, type FamilyPresence, type Presence } from '@/lib/presence';

const C = { text: '#111827', muted: '#6B7280', line: '#E5E7EB', ok: '#16A34A', warn: '#F59E0B', off: '#D1D5DB' };

/** 배치도 아래 "지금 우리 집" 목록. 가족 목록(DB)을 기준으로 항상 모두 보여 준다 */
export function FamilyPresenceList({ presence, error }: { presence: Presence | null; error: string | null }) {
  if (!presence) {
    return error ? <Text style={styles.empty}>{error}</Text> : null;
  }
  const unknownByRoom = presence.unknown.reduce<Record<string, number>>((acc, u) => {
    acc[u.roomId] = (acc[u.roomId] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <View style={styles.card}>
      <Text style={styles.title}>지금 우리 집</Text>

      {!presence.connected ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>EYEAR 연결을 확인하고 있어요. 지금은 위치를 알 수 없어요.</Text>
        </View>
      ) : null}

      {presence.family.length === 0 ? (
        <Pressable onPress={() => router.push('/family')}>
          <Text style={styles.empty}>등록한 가족이 없어요. 메뉴 → 가족 관리에서 추가해 주세요.</Text>
        </Pressable>
      ) : (
        presence.family.map((m) => <Row key={m.memberId} m={m} />)
      )}

      {Object.entries(unknownByRoom).map(([room, n]) => (
        <View key={room} style={styles.row}>
          <View style={[styles.avatar, { backgroundColor: '#9CA3AF' }]}>
            <Text style={styles.avatarText}>?</Text>
          </View>
          <View style={styles.body}>
            <Text style={styles.name}>모르는 사람 {n}명</Text>
            <Text style={styles.sub}>{roomName(room)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function Row({ m }: { m: FamilyPresence }) {
  const last = m.lastSeenRoomId ? `마지막으로 본 곳: ${roomName(m.lastSeenRoomId)} · ${formatSeenAt(m.lastSeenAt)}` : '';
  const view: Record<FamilyPresence['status'], { dot: string; text: string; sub?: string }> = {
    SEEN: {
      dot: C.ok,
      text: `${roomName(m.roomId)}${m.posture ? ` · ${POSTURE_LABEL[m.posture] ?? m.posture}` : ''}`,
      sub: m.x == null ? '방 안 어딘가 (정확한 위치는 모름)' : undefined,
    },
    MOVING: { dot: C.warn, text: '이동 중' },
    NOT_SEEN: { dot: C.off, text: '집에서 안 보임', sub: last },
    NOT_ENROLLED: { dot: C.off, text: '얼굴·목소리 미등록', sub: '등록하면 위치를 알 수 있어요' },
    UNKNOWN: { dot: C.off, text: '확인 중', sub: last },
  };
  const v = view[m.status];
  return (
    <Pressable style={styles.row} onPress={() => router.push(`/family/${m.memberId}`)}>
      <View style={[styles.avatar, { backgroundColor: memberColor(m.memberId) }]}>
        <Text style={styles.avatarText}>{m.name.slice(0, 1)}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.name}>{m.name}</Text>
        <View style={styles.statusLine}>
          <View style={[styles.statusDot, { backgroundColor: v.dot }]} />
          <Text style={styles.status}>{v.text}</Text>
        </View>
        {v.sub ? <Text style={styles.sub}>{v.sub}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 18, gap: 4, marginBottom: 16 },
  title: { fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 6 },
  banner: { backgroundColor: '#FEF3C7', borderRadius: 12, padding: 10, marginBottom: 6 },
  bannerText: { fontSize: 13, color: '#92400E', lineHeight: 19 },
  empty: { fontSize: 14, color: C.muted, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  body: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '600', color: C.text },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  status: { fontSize: 14, color: C.text },
  sub: { fontSize: 12, color: C.muted },
});
