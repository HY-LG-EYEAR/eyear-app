import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { RangeControl } from '@/components/range-control';
import {
  Body,
  Button,
  Card,
  Chip,
  ChipWrap,
  Field,
  FieldLabel,
  Gate,
  goBack,
  IconButton,
  List,
  ListRow,
  Screen,
  SectionTitle,
  TopBar,
} from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api, errorMessage } from '@/lib/api';
import { confirmDestructive } from '@/lib/confirm';
import { deviceStatus, formatValue } from '@/lib/format';
import type { Capability, Command, Device, EnergyReport, Room } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

export default function DeviceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const toast = useToast();
  const { typeOf } = useSession();

  const loadDevice = useCallback(() => api<Device>(`/devices/${id}`), [id]);
  const { data: device, error, refresh, mutate } = useResource(loadDevice);

  const loadExtras = useCallback(async () => {
    const energy = await api<EnergyReport>(`/devices/${id}/energy?days=7`);
    const detail = await api<Device>(`/devices/${id}`);
    const rooms = await api<Room[]>(`/homes/${detail.homeId}/rooms`);
    return { energy, rooms };
  }, [id]);
  const { data: extras } = useResource(loadExtras, { poll: false });

  const type = device ? typeOf(device.type) : undefined;

  async function send(command: Command) {
    try {
      await mutate(api<Device>(`/devices/${id}/control`, { method: 'POST', body: command }), (prev) => ({
        ...prev,
        state: { ...prev.state, ...command },
      }));
    } catch (e) {
      toast(errorMessage(e));
      await refresh(); // 실패한 값에 컨트롤이 머물지 않게 서버 값으로 되돌린다.
    }
  }

  async function toggleFavorite() {
    if (!device) return;
    const favorite = !device.favorite;
    try {
      await mutate(api<Device>(`/devices/${id}`, { method: 'PATCH', body: { favorite } }), (prev) => ({
        ...prev,
        favorite,
      }));
    } catch (e) {
      toast(errorMessage(e));
      await refresh();
    }
  }

  async function saveEdit(name: string, roomId: number | null) {
    try {
      await mutate(
        api<Device>(`/devices/${id}`, {
          method: 'PATCH',
          body: { name, roomId, clearRoom: roomId === null },
        }),
      );
      toast('변경 내용을 저장했습니다.');
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  async function remove() {
    if (!device) return;
    const ok = await confirmDestructive(
      `${device.name}을(를) 삭제할까요? 사용 기록도 함께 삭제되고, 루틴에서도 빠집니다.`,
    );
    if (!ok) return;
    try {
      await api(`/devices/${id}`, { method: 'DELETE' });
      toast('기기를 삭제했습니다.');
      goBack('/devices');
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  return (
    <Screen
      header={
        <TopBar
          back
          title={device?.name ?? '기기'}
          actions={
            device ? (
              <IconButton
                icon="star"
                label="즐겨찾기"
                selected={device.favorite}
                filled={device.favorite}
                color={device.favorite ? theme.accent : theme.text}
                onPress={toggleFavorite}
              />
            ) : null
          }
        />
      }>
      <Gate data={device} error={error} onRetry={refresh}>
        {(d) => {
          const capabilities = type?.capabilities ?? [];
          const hasPower = capabilities.some((c) => c.key === 'power');
          const powerOff = hasPower && !d.state.power;
          return (
            <>
              <View style={[styles.hero, { backgroundColor: d.active ? theme.accentSoft : theme.surface }]}>
                <View style={[styles.heroIcon, { backgroundColor: d.active ? theme.accent : theme.surfaceAlt }]}>
                  <Icon
                    name={d.type}
                    size={36}
                    color={d.active ? theme.onAccent : theme.textSecondary}
                  />
                </View>
                <Text style={[styles.heroStatus, { color: theme.text }]}>{deviceStatus(d, type)}</Text>
                <Body muted>
                  {d.typeLabel}
                  {d.roomName ? ` · ${d.roomName}` : ''}
                </Body>
              </View>

              {!d.online ? (
                <View style={[styles.notice, { backgroundColor: theme.warnSoft }]}>
                  <Text style={[styles.noticeText, { color: theme.warn }]}>
                    기기가 연결되어 있지 않아 제어할 수 없습니다.
                  </Text>
                </View>
              ) : null}
              {d.online && powerOff ? <Body muted>다른 설정을 바꾸려면 전원을 켜 주세요.</Body> : null}

              {capabilities.map((cap) => (
                <Control
                  key={cap.key}
                  cap={cap}
                  device={d}
                  disabled={!d.online || (cap.key !== 'power' && powerOff)}
                  onSend={send}
                />
              ))}

              <SectionTitle>사용량</SectionTitle>
              <Card style={styles.row}>
                <Body>최근 7일</Body>
                <Text style={[styles.value, { color: theme.text }]}>
                  {extras ? `${extras.energy.totalKwh.toFixed(2)} kWh` : '–'}
                </Text>
              </Card>

              <SectionTitle>관리</SectionTitle>
              <List>
                <ListRow
                  icon="stethoscope"
                  title="스마트 진단"
                  chevron
                  onPress={() => router.push(`/diagnosis/${id}`)}
                />
              </List>
              {extras ? <EditForm device={d} rooms={extras.rooms} onSave={saveEdit} /> : null}
              <Button label="기기 삭제" variant="danger" onPress={remove} />
            </>
          );
        }}
      </Gate>
    </Screen>
  );
}

type ControlProps = {
  cap: Capability;
  device: Device;
  disabled: boolean;
  onSend: (command: Command) => void;
};

/** 서버가 준 기능 명세(capability)에 맞는 제어 UI를 그린다. */
function Control({ cap, device, disabled, onSend }: ControlProps) {
  const theme = useTheme();
  const value = device.state[cap.key];

  switch (cap.kind) {
    case 'TOGGLE':
      return (
        <Card style={styles.row}>
          <Text style={[styles.label, { color: theme.text }]}>{cap.label}</Text>
          <Switch
            accessibilityLabel={cap.label}
            value={Boolean(value)}
            disabled={disabled}
            onValueChange={(next) => onSend({ [cap.key]: next })}
            trackColor={{ true: theme.accent, false: theme.surfaceAlt }}
          />
        </Card>
      );
    case 'RANGE':
      return (
        <Card>
          <RangeControl
            cap={cap}
            value={Number(value)}
            disabled={disabled}
            onCommit={(next) => onSend({ [cap.key]: next })}
          />
        </Card>
      );
    case 'SELECT':
      return (
        <Card>
          <Text style={[styles.label, { color: theme.text }]}>{cap.label}</Text>
          <ChipWrap>
            {cap.options?.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={option.value === value}
                disabled={disabled}
                onPress={() => {
                  if (option.value !== value) onSend({ [cap.key]: option.value });
                }}
              />
            ))}
          </ChipWrap>
        </Card>
      );
    default:
      return (
        <Card style={styles.row}>
          <Text style={[styles.label, { color: theme.text }]}>{cap.label}</Text>
          <Text style={[styles.value, { color: theme.text }]}>{formatValue(cap, value)}</Text>
        </Card>
      );
  }
}

type EditFormProps = {
  device: Device;
  rooms: Room[];
  onSave: (name: string, roomId: number | null) => Promise<void>;
};

function EditForm({ device, rooms, onSave }: EditFormProps) {
  const [name, setName] = useState(device.name);
  const [roomId, setRoomId] = useState(device.roomId);
  const [busy, setBusy] = useState(false);
  const changed = name.trim() !== device.name || roomId !== device.roomId;

  async function save() {
    setBusy(true);
    await onSave(name.trim(), roomId);
    setBusy(false);
  }

  return (
    <Card>
      <Field label="기기 이름" value={name} onChangeText={setName} maxLength={30} />
      <FieldLabel>공간</FieldLabel>
      <ChipWrap>
        <Chip label="미지정" selected={roomId === null} onPress={() => setRoomId(null)} />
        {rooms.map((r) => (
          <Chip key={r.id} label={r.name} selected={roomId === r.id} onPress={() => setRoomId(r.id)} />
        ))}
      </ChipWrap>
      <Button label="변경 저장" onPress={save} disabled={busy || !changed || !name.trim()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', borderRadius: 20, paddingVertical: Spacing.five, gap: Spacing.one },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  heroStatus: { fontSize: 20, fontWeight: '700' },
  notice: { borderRadius: 12, padding: Spacing.three },
  noticeText: { fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 15, fontWeight: '600' },
  value: { fontSize: 15, fontWeight: '700' },
});
