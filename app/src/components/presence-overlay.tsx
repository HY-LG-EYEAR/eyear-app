import { StyleSheet, Text, View } from 'react-native';

import { PLAN } from '@/constants/floorplan';
import { isRoomId, POSTURE_LABEL, ROOM_CELLS, roomPosToCell } from '@/constants/world';
import type { Presence } from '@/lib/presence';

/** 가족마다 다른 색 (memberId 순서대로) */
export const MEMBER_COLORS = ['#4F5FE8', '#E8794F', '#14B8A6', '#D946EF', '#F59E0B', '#0EA5E9'];
export const memberColor = (memberId: number) => MEMBER_COLORS[(memberId - 1) % MEMBER_COLORS.length];

const DOT = 28;

/**
 * 배치도 위에 겹쳐 그리는 층. 배치도(FloorPlanBoard)와 같은 width를 받아 같은 비율로 계산한다.
 * pointerEvents="none"이라 배치도를 꾹 누르는 동작은 그대로 된다.
 */
export function PresenceOverlay({ width, presence }: { width: number; presence: Presence | null }) {
  if (!presence || !presence.connected) return null;

  const scale = width / PLAN.imageWidth;
  const cellW = (PLAN.width / PLAN.cols) * scale;
  const cellH = (PLAN.height / PLAN.rows) * scale;
  const toPx = (col: number, row: number) => ({
    left: PLAN.left * scale + col * cellW,
    top: PLAN.top * scale + row * cellH,
  });

  // 같은 방에서 위치를 모르는 사람끼리 겹치지 않게 조금씩 비켜 세움
  const unplacedInRoom: Record<string, number> = {};
  const place = (roomId: string, x: number | null, y: number | null) => {
    if (!isRoomId(roomId)) return null;
    const exactPos = x != null && y != null ? { x, y } : null;
    const c = roomPosToCell(roomId, exactPos);
    if (!c.exact) {
      const n = (unplacedInRoom[roomId] = (unplacedInRoom[roomId] ?? 0) + 1) - 1;
      c.col += (n % 3) * 1.3 - 1.3;
      c.row += Math.floor(n / 3) * 1.3;
    }
    return { ...toPx(c.col, c.row), exact: c.exact };
  };

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* 방 재실 상태: 사람 있음 = 연한 파랑, 모름 = 연한 회색 (빈 방으로 보이지 않게) */}
      {presence.rooms.map((r) => {
        if (!isRoomId(r.roomId) || r.occupancy === 'EMPTY') return null;
        const cells = ROOM_CELLS[r.roomId];
        const a = toPx(cells.col, cells.row);
        return (
          <View
            key={`room-${r.roomId}`}
            style={[
              styles.room,
              {
                left: a.left,
                top: a.top,
                width: cells.cols * cellW,
                height: cells.rows * cellH,
                backgroundColor: r.occupancy === 'OCCUPIED' ? 'rgba(79,95,232,0.10)' : 'rgba(107,114,128,0.12)',
              },
            ]}
          />
        );
      })}

      {/* 모르는 사람 */}
      {presence.unknown.map((u, i) => {
        const p = place(u.roomId, u.x, u.y);
        if (!p) return null;
        return (
          <View key={`unknown-${i}`} style={[styles.dotWrap, { left: p.left - DOT / 2, top: p.top - DOT / 2 }]}>
            <View style={[styles.dot, styles.unknownDot, !p.exact && styles.faded]}>
              <Text style={styles.dotText}>?</Text>
            </View>
          </View>
        );
      })}

      {/* 가족 (지금 방에 있는 사람만) */}
      {presence.family.map((m) => {
        if (m.status !== 'SEEN' || !m.roomId) return null;
        const p = place(m.roomId, m.x, m.y);
        if (!p) return null;
        return (
          <View key={m.memberId} style={[styles.dotWrap, { left: p.left - DOT / 2, top: p.top - DOT / 2 }]}>
            <View style={[styles.dot, { backgroundColor: memberColor(m.memberId) }, !p.exact && styles.faded]}>
              <Text style={styles.dotText}>{m.name.slice(0, 1)}</Text>
            </View>
            <View style={styles.tag}>
              <Text style={styles.tagText} numberOfLines={1}>
                {m.name}
                {m.posture ? ` · ${POSTURE_LABEL[m.posture] ?? m.posture}` : ''}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  room: { position: 'absolute', borderRadius: 4 },
  dotWrap: { position: 'absolute', width: DOT, alignItems: 'center' },
  dot: {
    width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#FFFFFF',
    shadowColor: '#000000', shadowOpacity: 0.2, shadowRadius: 3, shadowOffset: { width: 0, height: 1 },
  },
  unknownDot: { backgroundColor: '#9CA3AF' },
  faded: { opacity: 0.55, borderStyle: 'dashed' },
  dotText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  tag: {
    marginTop: 2, backgroundColor: 'rgba(17,24,39,0.78)', borderRadius: 6,
    paddingHorizontal: 5, paddingVertical: 1, minWidth: 40,
  },
  tagText: { color: '#FFFFFF', fontSize: 10, fontWeight: '600', textAlign: 'center' },
});
