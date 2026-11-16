import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api, errorMessage } from '@/lib/api';
import { deviceStatus, quickToggleKey } from '@/lib/format';
import type { Device } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

type Props = { device: Device; onChanged: () => Promise<void> | void };

/** 아이콘, 이름, 상태, 빠른 전원 버튼이 있는 2열 그리드용 기기 카드 */
export function DeviceCard({ device, onChanged }: Props) {
  const theme = useTheme();
  const toast = useToast();
  const { typeOf } = useSession();
  const [busy, setBusy] = useState(false);

  const type = typeOf(device.type);
  const toggleKey = quickToggleKey(device, type);
  const on = toggleKey ? Boolean(device.state[toggleKey]) : false;
  const status = deviceStatus(device, type);

  async function toggle() {
    if (!toggleKey) return;
    setBusy(true);
    try {
      await api(`/devices/${device.id}/control`, { method: 'POST', body: { [toggleKey]: !on } });
    } catch (e) {
      toast(errorMessage(e));
    }
    await onChanged();
    setBusy(false);
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: device.active ? theme.accentSoft : theme.surface },
        !device.online && styles.offline,
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${device.name}, ${status}`}
        onPress={() => router.push(`/devices/${device.id}`)}
        style={styles.link}>
        <View style={[styles.iconWrap, { backgroundColor: device.active ? theme.accent : theme.surfaceAlt }]}>
          <Icon name={device.type} color={device.active ? theme.onAccent : theme.textSecondary} />
        </View>
        <Text numberOfLines={1} style={[styles.name, { color: theme.text }]}>
          {device.name}
        </Text>
        <Text numberOfLines={2} style={[styles.status, { color: theme.textSecondary }]}>
          {status}
        </Text>
      </Pressable>
      {toggleKey && device.online ? (
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={`${device.name} ${on ? '끄기' : '켜기'}`}
          aria-checked={on}
          disabled={busy}
          onPress={toggle}
          style={[
            styles.power,
            { backgroundColor: on ? theme.accent : theme.surfaceAlt },
            busy && styles.busy,
          ]}>
          <Icon name="power" color={on ? theme.onAccent : theme.textSecondary} size={20} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function DeviceGrid({ devices, onChanged }: { devices: Device[]; onChanged: Props['onChanged'] }) {
  return (
    <View style={styles.grid}>
      {devices.map((device) => (
        <DeviceCard key={device.id} device={device} onChanged={onChanged} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Spacing.three },
  card: { width: '48.5%', minHeight: 148, borderRadius: Radius.card },
  offline: { opacity: 0.6 },
  link: { flex: 1, padding: Spacing.four, gap: 2 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.three,
  },
  name: { fontSize: 15, fontWeight: '700', lineHeight: 21 },
  status: { fontSize: 13, lineHeight: 18 },
  power: {
    position: 'absolute',
    top: Spacing.four,
    right: Spacing.four,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  busy: { opacity: 0.5 },
});
