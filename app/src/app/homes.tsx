import { useCallback, useState } from 'react';

import {
  Button,
  Card,
  Empty,
  Field,
  Gate,
  List,
  ListRow,
  Screen,
  SectionTitle,
  TopBar,
} from '@/components/ui';
import { useResource } from '@/hooks/use-resource';
import { api, errorMessage } from '@/lib/api';
import { confirmDestructive } from '@/lib/confirm';
import type { Home, Room } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

export default function HomesScreen() {
  const toast = useToast();
  const { homes, homeId, selectHome, reloadHomes } = useSession();
  const [homeName, setHomeName] = useState('');
  const [roomName, setRoomName] = useState('');

  const load = useCallback(() => api<Room[]>(`/homes/${homeId}/rooms`), [homeId]);
  const { data: rooms, error, refresh } = useResource(load, { poll: false });

  async function addHome() {
    try {
      const created = await api<Home>('/homes', { method: 'POST', body: { name: homeName.trim() } });
      await reloadHomes(created.id);
      setHomeName('');
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  async function addRoom() {
    try {
      await api(`/homes/${homeId}/rooms`, { method: 'POST', body: { name: roomName.trim() } });
      setRoomName('');
      await refresh();
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  async function removeRoom(room: Room) {
    const ok = await confirmDestructive(
      `${room.name}을(를) 삭제할까요? 안에 있던 기기는 공간 미지정으로 남습니다.`,
    );
    if (!ok) return;
    try {
      await api(`/rooms/${room.id}`, { method: 'DELETE' });
      await refresh();
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  return (
    <Screen header={<TopBar back title="집과 공간 관리" />}>
      <SectionTitle>집</SectionTitle>
      <List>
        {homes.map((home) => (
          <ListRow
            key={home.id}
            title={home.name}
            subtitle={home.id === homeId ? '현재 집' : undefined}
            selected={home.id === homeId}
            onPress={() => selectHome(home.id)}
          />
        ))}
      </List>
      <Card>
        <Field label="새 집 이름" value={homeName} onChangeText={setHomeName} maxLength={30} />
        <Button label="집 추가" onPress={addHome} disabled={!homeName.trim()} />
      </Card>

      <SectionTitle>공간</SectionTitle>
      <Gate data={rooms} error={error} onRetry={refresh}>
        {(list) =>
          list.length ? (
            <List>
              {list.map((room) => (
                <ListRow
                  key={room.id}
                  title={room.name}
                  trailing={
                    <Button small variant="danger" label="삭제" onPress={() => removeRoom(room)} />
                  }
                />
              ))}
            </List>
          ) : (
            <Empty message="공간이 없습니다." />
          )
        }
      </Gate>
      <Card>
        <Field label="새 공간 이름" value={roomName} onChangeText={setRoomName} maxLength={30} />
        <Button label="공간 추가" onPress={addRoom} disabled={!roomName.trim()} />
      </Card>
    </Screen>
  );
}
