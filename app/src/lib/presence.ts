import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { api, errorMessage } from '@/lib/api';

/** 서버 GET /api/homes/{homeId}/presence 응답 (WorldService.Presence와 같은 모양) */
export type FamilyStatus = 'SEEN' | 'MOVING' | 'NOT_SEEN' | 'NOT_ENROLLED' | 'UNKNOWN';

export type FamilyPresence = {
  memberId: number;
  name: string;
  identity: string;
  status: FamilyStatus;
  roomId: string | null;      // SEEN일 때만
  posture: string | null;
  x: number | null;           // 방 좌표 (m). 레이더 위치를 모르면 null
  y: number | null;
  lastSeenRoomId: string | null;
  lastSeenAt: string | null;
};

export type Presence = {
  connected: boolean;         // World Model 스냅샷이 최근(35초 안)에 왔는지
  asOf: string | null;
  family: FamilyPresence[];
  unknown: { roomId: string; x: number | null; y: number | null }[];
  rooms: { roomId: string; occupancy: 'OCCUPIED' | 'EMPTY' | 'UNKNOWN' }[];
};

const EVERY_MS = 2000;

/** 화면이 보이는 동안만 2초마다 물어본다. 다른 탭으로 가면 멈춤 (배터리 아끼기) */
export function usePresence(homeId: number | null) {
  const [data, setData] = useState<Presence | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!homeId) return;
      let alive = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const tick = async () => {
        try {
          const p = await api<Presence>(`/homes/${homeId}/presence`);
          if (alive) {
            setData(p);
            setError(null);
          }
        } catch (e) {
          if (alive) setError(errorMessage(e));
        } finally {
          if (alive) timer = setTimeout(tick, EVERY_MS);
        }
      };
      tick();
      return () => {
        alive = false;
        if (timer) clearTimeout(timer);
      };
    }, [homeId]),
  );

  return { data, error };
}

/** "오전 8:40" / 오늘이 아니면 "12/1 오후 9:00" */
export function formatSeenAt(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  const time = `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, '0')}`;
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay ? time : `${d.getMonth() + 1}/${d.getDate()} ${time}`;
}
