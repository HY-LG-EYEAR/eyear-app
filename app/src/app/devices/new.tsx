import { router } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';

import {
  Body,
  Button,
  Card,
  Chip,
  ChipWrap,
  Field,
  FieldLabel,
  Gate,
  List,
  ListRow,
  Screen,
  SectionTitle,
  TopBar,
} from '@/components/ui';
import { useResource } from '@/hooks/use-resource';
import { api, errorMessage } from '@/lib/api';
import type { Device, DeviceType, Room } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

export default function AddDeviceScreen() {
  const { homeId, catalog } = useSession();
  const toast = useToast();
  const [selected, setSelected] = useState<DeviceType | null>(null);
  const [name, setName] = useState('');
  const [roomId, setRoomId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Room[]>(`/homes/${homeId}/rooms`), [homeId]);
  const { data: rooms, error, refresh } = useResource(load, { poll: false });

  function choose(type: DeviceType) {
    setSelected(type);
    setName(type.label);
  }

  async function submit() {
    if (!selected) return;
    setBusy(true);
    try {
      const device = await api<Device>(`/homes/${homeId}/devices`, {
        method: 'POST',
        body: { type: selected.type, name: name.trim(), roomId },
      });
      toast('기기를 등록했습니다.');
      router.replace(`/devices/${device.id}`);
    } catch (e) {
      toast(errorMessage(e));
      setBusy(false);
    }
  }

  if (!selected) {
    const categories = [...new Set(catalog.map((t) => t.category))];
    return (
      <Screen header={<TopBar back title="기기 추가" />}>
        <Body muted>추가할 기기 종류를 선택하세요. 시뮬레이션 기기로 등록됩니다.</Body>
        {categories.map((category) => (
          <Fragment key={category}>
            <SectionTitle>{category}</SectionTitle>
            <List>
              {catalog
                .filter((t) => t.category === category)
                .map((t) => (
                  <ListRow key={t.type} icon={t.type} title={t.label} chevron onPress={() => choose(t)} />
                ))}
            </List>
          </Fragment>
        ))}
      </Screen>
    );
  }

  return (
    <Screen
      header={
        <TopBar
          back
          title={`${selected.label} 추가`}
          actions={<Button small label="종류 변경" onPress={() => setSelected(null)} />}
        />
      }>
      <Card>
        <Field label="기기 이름" value={name} onChangeText={setName} maxLength={30} />
        <FieldLabel>공간</FieldLabel>
        <Gate data={rooms} error={error} onRetry={refresh}>
          {(list) => (
            <ChipWrap>
              <Chip label="미지정" selected={roomId === null} onPress={() => setRoomId(null)} />
              {list.map((r) => (
                <Chip key={r.id} label={r.name} selected={roomId === r.id} onPress={() => setRoomId(r.id)} />
              ))}
            </ChipWrap>
          )}
        </Gate>
        <Button label="등록" variant="primary" onPress={submit} disabled={busy || !name.trim()} />
      </Card>
    </Screen>
  );
}
