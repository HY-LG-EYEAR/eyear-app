import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button, Card, Empty, Gate, IconButton, Screen, TopBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api, errorMessage } from '@/lib/api';
import { routineTriggerText } from '@/lib/format';
import type { Routine, RoutineRunResult } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

export default function RoutinesScreen() {
  const theme = useTheme();
  const toast = useToast();
  const { homeId } = useSession();
  const [runningId, setRunningId] = useState<number | null>(null);

  const load = useCallback(() => api<Routine[]>(`/homes/${homeId}/routines`), [homeId]);
  const { data, error, refresh, refreshing, pullToRefresh } = useResource(load);

  async function run(routine: Routine) {
    setRunningId(routine.id);
    try {
      const result = await api<RoutineRunResult>(`/routines/${routine.id}/run`, { method: 'POST' });
      toast(
        result.failures.length
          ? `${result.succeeded}개 성공, ${result.failures.length}개 실패: ${result.failures[0]}`
          : `${result.succeeded}개 기기에 적용했습니다.`,
      );
    } catch (e) {
      toast(errorMessage(e));
    }
    setRunningId(null);
  }

  async function setEnabled(routine: Routine, enabled: boolean) {
    try {
      await api(`/routines/${routine.id}/enabled`, { method: 'PATCH', body: { enabled } });
    } catch (e) {
      toast(errorMessage(e));
    }
    await refresh();
  }

  return (
    <Screen
      tab
      refreshing={refreshing}
      onRefresh={pullToRefresh}
      header={
        <TopBar
          title="스마트 루틴"
          actions={<IconButton icon="plus" label="루틴 추가" onPress={() => router.push('/routines/new')} />}
        />
      }>
      <Gate data={data} error={error} onRetry={refresh}>
        {(routines) =>
          routines.length ? (
            routines.map((r) => (
              <Card key={r.id}>
                <View style={styles.head}>
                  <View style={styles.flex}>
                    <Text style={[styles.name, { color: theme.text }]}>{r.name}</Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      {routineTriggerText(r)} · 기기 {r.actions.length}대
                    </Text>
                  </View>
                  {r.trigger === 'TIME' ? (
                    <Switch
                      accessibilityLabel={`${r.name} 예약 사용`}
                      value={r.enabled}
                      onValueChange={(next) => setEnabled(r, next)}
                      trackColor={{ true: theme.accent, false: theme.surfaceAlt }}
                    />
                  ) : null}
                </View>
                <View style={styles.actions}>
                  <Button
                    small
                    label="실행"
                    icon="play"
                    variant="primary"
                    disabled={runningId === r.id || r.actions.length === 0}
                    onPress={() => run(r)}
                  />
                  <Button small label="편집" onPress={() => router.push(`/routines/${r.id}`)} />
                </View>
              </Card>
            ))
          ) : (
            <Empty
              message="자주 쓰는 동작을 루틴으로 묶어 보세요."
              action="루틴 만들기"
              onAction={() => router.push('/routines/new')}
            />
          )
        }
      </Gate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  name: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 13, marginTop: 2 },
  actions: { flexDirection: 'row', gap: Spacing.two },
});
