import { router } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DeviceGrid } from '@/components/device-card';
import { FamilyPresenceList } from '@/components/family-presence-list';
import { FloorPlanBoard } from '@/components/floor-plan-board';
import { PresenceOverlay } from '@/components/presence-overlay';
import { Chip, ChipRow, Empty, Gate, IconButton, Screen, SectionTitle, TopBar } from '@/components/ui';
import { useResource } from '@/hooks/use-resource';
import { api } from '@/lib/api';
import { usePresence } from '@/lib/presence';
import type { Device, Room } from '@/lib/types';
import { useSession } from '@/providers/session';

const ALL = 'all';
const NONE = 'none';
const PLAN_CARD_PADDING = 16;

export default function DevicesScreen() {
  const { homeId, catalog } = useSession();
  const [filter, setFilter] = useState(ALL);
  const [planCardWidth, setPlanCardWidth] = useState(0);   // 배치도 카드의 실제 가로 크기 (화면에서 잼)
  const presence = usePresence(homeId);                      // 2초마다 "지금 누가 어디"

  const load = useCallback(async () => {
    const [devices, rooms] = await Promise.all([
      api<Device[]>(`/homes/${homeId}/devices`),
      api<Room[]>(`/homes/${homeId}/rooms`),
    ]);
    return { devices, rooms };
  }, [homeId]);
  const { data, error, refresh, refreshing, pullToRefresh } = useResource(load);

  const categories = [...new Set(catalog.map((t) => t.category))];

  return (
    <Screen
      tab
      refreshing={refreshing}
      onRefresh={pullToRefresh}
      header={
        <TopBar
          title="디바이스"
          actions={<IconButton icon="plus" label="기기 추가" onPress={() => router.push('/devices/new')} />}
        />
      }>
      {/* 우리 집 배치도 (보기 전용, 꾹 누르면 편집 화면으로) */}
      <View
        style={styles.planCard}
        onLayout={(e) => setPlanCardWidth(e.nativeEvent.layout.width)}>
        {planCardWidth > 0 ? (
          <View>
            <FloorPlanBoard
              width={planCardWidth - PLAN_CARD_PADDING * 2}
              editable={false}
              onRequestEdit={() => router.push('/floorplan')}
            />
            {/* 배치도 위에 사람 겹쳐 그리기 (터치는 배치도로 그대로 감) */}
            <PresenceOverlay width={planCardWidth - PLAN_CARD_PADDING * 2} presence={presence.data} />
          </View>
        ) : null}
      </View>

      {/* 가족마다 지금 어디 있는지 */}
      <FamilyPresenceList presence={presence.data} error={presence.error} />

      <Gate data={data} error={error} onRetry={refresh}>
        {({ devices, rooms }) => {
          // 필터로 고른 공간이 삭제되었거나 다른 집으로 옮겨 가면 전체로 되돌린다.
          const hasUnassigned = devices.some((d) => d.roomId == null);
          const filterValid =
            filter === ALL ||
            (filter === NONE && hasUnassigned) ||
            rooms.some((r) => String(r.id) === filter);
          const active = filterValid ? filter : ALL;
          const shown = devices.filter((d) => {
            if (active === ALL) return true;
            if (active === NONE) return d.roomId == null;
            return String(d.roomId) === active;
          });
          return (
            <>
              <ChipRow>
                <Chip label="전체" selected={active === ALL} onPress={() => setFilter(ALL)} />
                {rooms.map((r) => (
                  <Chip
                    key={r.id}
                    label={r.name}
                    selected={active === String(r.id)}
                    onPress={() => setFilter(String(r.id))}
                  />
                ))}
                {hasUnassigned ? (
                  <Chip label="미지정" selected={active === NONE} onPress={() => setFilter(NONE)} />
                ) : null}
              </ChipRow>
              {categories.map((category) => {
                const items = shown.filter((d) => d.category === category);
                if (!items.length) return null;
                return (
                  <Fragment key={category}>
                    <SectionTitle>{category}</SectionTitle>
                    <DeviceGrid devices={items} onChanged={refresh} />
                  </Fragment>
                );
              })}
              {shown.length ? null : (
                <Empty
                  message="이 공간에 기기가 없습니다."
                  action="기기 추가"
                  onAction={() => router.push('/devices/new')}
                />
              )}
            </>
          );
        }}
      </Gate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: PLAN_CARD_PADDING,
    marginBottom: 16,
  },
});
