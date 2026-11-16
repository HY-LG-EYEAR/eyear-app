import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import {
  Body,
  Button,
  Card,
  Chip,
  ChipWrap,
  Empty,
  Field,
  FieldLabel,
  Gate,
  goBack,
  Screen,
  SectionTitle,
  TopBar,
} from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api, errorMessage } from '@/lib/api';
import { confirmDestructive } from '@/lib/confirm';
import { ALL_DAYS, DAY_LABELS } from '@/lib/format';
import type { Capability, Command, Device, Routine, StateValue } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

type Loaded = { devices: Device[]; routine: Routine | null };

/** 루틴 만들기와 편집 화면. routineId가 없으면 새 루틴을 만든다. */
export function RoutineEditor({ routineId }: { routineId?: string }) {
  const { homeId } = useSession();

  const load = useCallback(async (): Promise<Loaded> => {
    const [devices, routine] = await Promise.all([
      api<Device[]>(`/homes/${homeId}/devices`),
      routineId ? api<Routine>(`/routines/${routineId}`) : Promise.resolve(null),
    ]);
    return { devices, routine };
  }, [homeId, routineId]);
  // 입력 중인 내용을 덮어쓰지 않도록 주기적으로 새로고침하지 않는다.
  const { data, error, refresh } = useResource(load, { poll: false });
  const title = routineId ? '루틴 편집' : '루틴 만들기';

  if (!data) {
    return (
      <Screen header={<TopBar back title={title} />}>
        <Gate data={data} error={error} onRetry={refresh}>
          {() => null}
        </Gate>
      </Screen>
    );
  }
  return <Form title={title} homeId={homeId} routineId={routineId} {...data} />;
}

type FormProps = Loaded & { title: string; homeId: number | null; routineId?: string };

function Form({ title, homeId, routineId, devices, routine }: FormProps) {
  const toast = useToast();
  const { typeOf } = useSession();
  const [name, setName] = useState(routine?.name ?? '');
  const [trigger, setTrigger] = useState(routine?.trigger ?? 'MANUAL');
  const [time, setTime] = useState(routine?.time ?? '07:00');
  const [days, setDays] = useState(routine?.days.length ? routine.days : ALL_DAYS);
  const [actions, setActions] = useState<Record<number, Command>>(
    Object.fromEntries((routine?.actions ?? []).map((a) => [a.deviceId, a.command])),
  );
  const [busy, setBusy] = useState(false);

  const toggleDevice = (id: number) =>
    setActions((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = {};
      return next;
    });

  const setCommand = (id: number, key: string, value: StateValue | null) =>
    setActions((prev) => {
      const command = { ...prev[id] };
      if (value === null) delete command[key];
      else command[key] = value;
      return { ...prev, [id]: command };
    });

  const toggleDay = (day: string) =>
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));

  function validate() {
    if (!name.trim()) return '루틴 이름을 입력해 주세요.';
    if (trigger === 'TIME') {
      if (!TIME_PATTERN.test(time)) return '시간을 07:00 형식으로 입력해 주세요.';
      if (!days.length) return '반복 요일을 하나 이상 선택해 주세요.';
    }
    const blank = devices.find((d) => actions[d.id] && Object.keys(actions[d.id]).length === 0);
    if (blank) return `${blank.name}: 동작을 하나 이상 선택해 주세요.`;
    return null;
  }

  async function save() {
    const problem = validate();
    if (problem) {
      toast(problem);
      return;
    }
    const body = {
      name: name.trim(),
      trigger,
      time: trigger === 'TIME' ? time : null,
      days: trigger === 'TIME' ? days : [],
      actions: Object.entries(actions).map(([deviceId, command]) => ({
        deviceId: Number(deviceId),
        command,
      })),
    };
    setBusy(true);
    try {
      if (routineId) await api(`/routines/${routineId}`, { method: 'PUT', body });
      else await api(`/homes/${homeId}/routines`, { method: 'POST', body });
      toast('루틴을 저장했습니다.');
      goBack('/routines');
    } catch (e) {
      toast(errorMessage(e));
      setBusy(false);
    }
  }

  async function remove() {
    if (!(await confirmDestructive('이 루틴을 삭제할까요?'))) return;
    try {
      await api(`/routines/${routineId}`, { method: 'DELETE' });
      goBack('/routines');
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  return (
    <Screen header={<TopBar back title={title} />}>
      <Card>
        <Field label="루틴 이름" value={name} onChangeText={setName} maxLength={30} />
        <FieldLabel>실행 조건</FieldLabel>
        <ChipWrap>
          <Chip label="직접 실행" selected={trigger === 'MANUAL'} onPress={() => setTrigger('MANUAL')} />
          <Chip label="시간 예약" selected={trigger === 'TIME'} onPress={() => setTrigger('TIME')} />
        </ChipWrap>
        {trigger === 'TIME' ? (
          <>
            <Field
              label="시간 (24시간 형식)"
              value={time}
              onChangeText={setTime}
              placeholder="07:00"
              maxLength={5}
              keyboardType="numbers-and-punctuation"
            />
            <FieldLabel>반복 요일</FieldLabel>
            <ChipWrap>
              {ALL_DAYS.map((day) => (
                <Chip
                  key={day}
                  label={DAY_LABELS[day]}
                  selected={days.includes(day)}
                  onPress={() => toggleDay(day)}
                />
              ))}
            </ChipWrap>
          </>
        ) : null}
      </Card>

      <SectionTitle>실행할 기기</SectionTitle>
      <Body muted>꺼진 기기의 설정을 바꾸려면 전원도 함께 켜기로 선택하세요.</Body>
      {devices.length ? (
        devices.map((device) => (
          <DeviceActionCard
            key={device.id}
            device={device}
            capabilities={typeOf(device.type)?.capabilities.filter((c) => c.writable) ?? []}
            command={actions[device.id]}
            onToggle={() => toggleDevice(device.id)}
            onChange={(key, value) => setCommand(device.id, key, value)}
          />
        ))
      ) : (
        <Empty message="먼저 기기를 등록해 주세요." />
      )}

      <Button label="저장" variant="primary" onPress={save} disabled={busy} />
      {routineId ? <Button label="루틴 삭제" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}

type DeviceActionProps = {
  device: Device;
  capabilities: Capability[];
  command: Command | undefined;
  onToggle: () => void;
  onChange: (key: string, value: StateValue | null) => void;
};

function DeviceActionCard({ device, capabilities, command, onToggle, onChange }: DeviceActionProps) {
  const theme = useTheme();
  const checked = Boolean(command);
  return (
    <Card>
      <Pressable
        accessibilityRole="checkbox"
        aria-checked={checked}
        onPress={onToggle}
        style={styles.check}>
        <View
          style={[
            styles.checkBox,
            {
              borderColor: checked ? theme.accent : theme.line,
              backgroundColor: checked ? theme.accent : 'transparent',
            },
          ]}>
          {checked ? <Icon name="check" color={theme.onAccent} size={16} /> : null}
        </View>
        <Text style={[styles.deviceName, { color: theme.text }]}>{device.name}</Text>
      </Pressable>
      {checked
        ? capabilities.map((cap) => (
            <CommandField
              key={cap.key}
              cap={cap}
              value={command?.[cap.key]}
              onChange={(value) => onChange(cap.key, value)}
            />
          ))
        : null}
    </Card>
  );
}

type CommandFieldProps = {
  cap: Capability;
  value: StateValue | undefined;
  onChange: (value: StateValue | null) => void;
};

/** 기기 하나의 동작 입력. 선택하지 않은 항목은 루틴이 바꾸지 않는다. */
function CommandField({ cap, value, onChange }: CommandFieldProps) {
  const theme = useTheme();

  if (cap.kind === 'RANGE') {
    return (
      <View style={styles.rangeRow}>
        <FieldLabel>
          {cap.label} ({cap.min}~{cap.max}
          {cap.unit ?? ''})
        </FieldLabel>
        <TextInput
          accessibilityLabel={cap.label}
          value={value === undefined ? '' : String(value)}
          onChangeText={(text) => {
            const trimmed = text.trim();
            if (trimmed === '') onChange(null);
            // 음수 온도를 입력하는 도중의 '-'는 숫자로 바꿀 수 없어 그대로 무시한다.
            else if (/^-?\d+$/.test(trimmed)) onChange(Number(trimmed));
          }}
          placeholder="변경 안 함"
          placeholderTextColor={theme.textSecondary}
          keyboardType="numbers-and-punctuation"
          style={[styles.rangeInput, { color: theme.text, borderColor: theme.line, backgroundColor: theme.background }]}
        />
      </View>
    );
  }

  const options =
    cap.kind === 'TOGGLE'
      ? [
          { value: true as StateValue, label: '켜기' },
          { value: false as StateValue, label: '끄기' },
        ]
      : (cap.options ?? []).map((o) => ({ value: o.value as StateValue, label: o.label }));

  return (
    <View style={styles.selectRow}>
      <FieldLabel>{cap.label}</FieldLabel>
      <ChipWrap>
        <Chip label="변경 안 함" selected={value === undefined} onPress={() => onChange(null)} />
        {options.map((option) => (
          <Chip
            key={String(option.value)}
            label={option.label}
            selected={value === option.value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </ChipWrap>
    </View>
  );
}

const styles = StyleSheet.create({
  check: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 32 },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceName: { fontSize: 15, fontWeight: '600', flex: 1 },
  rangeRow: { gap: 6 },
  rangeInput: { minHeight: 44, borderWidth: 1, borderRadius: Radius.control, paddingHorizontal: Spacing.three, fontSize: 16 },
  selectRow: { gap: 6 },
});
