import { router } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';

import { DeviceGrid } from '@/components/device-card';
import { Chip, ChipRow, Empty, Gate, IconButton, Screen, SectionTitle, TopBar } from '@/components/ui';
import { useResource } from '@/hooks/use-resource';
import { api } from '@/lib/api';
import type { Device, Room } from '@/lib/types';
import { useSession } from '@/providers/session';

const ALL = 'all';
const NONE = 'none';

export default function DevicesScreen() {
  const { homeId, catalog } = useSession();
  const [filter, setFilter] = useState(ALL);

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
