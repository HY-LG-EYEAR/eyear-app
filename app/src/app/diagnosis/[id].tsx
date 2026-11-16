import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, Card, Gate, List, ListRow, Screen, TopBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import type { Diagnosis } from '@/lib/types';

export default function DiagnosisScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const load = useCallback(() => api<Diagnosis>(`/devices/${id}/diagnosis`, { method: 'POST' }), [id]);
  const { data, error, refresh } = useResource(load, { poll: false });

  return (
    <Screen header={<TopBar back title="스마트 진단" />}>
      <Gate data={data} error={error} onRetry={refresh}>
        {(result) => {
          const ok = result.overall === 'OK';
          return (
            <>
              <Card style={styles.summary}>
                <Text style={[styles.name, { color: theme.text }]}>{result.deviceName}</Text>
                <Text style={{ color: ok ? theme.accent : theme.warn }}>
                  {ok ? '모든 항목이 정상입니다' : '확인이 필요한 항목이 있습니다'}
                </Text>
              </Card>
              <List>
                {result.checks.map((check) => {
                  const passed = check.status === 'OK';
                  return (
                    <ListRow
                      key={check.name}
                      title={check.name}
                      subtitle={check.message}
                      trailing={
                        <View>
                          <Text style={[styles.status, { color: passed ? theme.accent : theme.warn }]}>
                            {passed ? '정상' : '확인 필요'}
                          </Text>
                        </View>
                      }
                    />
                  );
                })}
              </List>
              <Button label="고객지원 보기" onPress={() => router.push('/support')} />
              <Body muted>시뮬레이션 기기의 진단 결과입니다.</Body>
            </>
          );
        }}
      </Gate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { alignItems: 'center', gap: Spacing.one },
  name: { fontSize: 18, fontWeight: '700' },
  status: { fontSize: 13, fontWeight: '700' },
});
