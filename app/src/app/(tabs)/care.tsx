import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { EnergyChart } from '@/components/energy-chart';
import { Icon } from '@/components/icon';
import { Body, Card, Chip, ChipRow, Empty, Gate, List, Screen, SectionTitle, TopBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useResource } from '@/hooks/use-resource';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { shortDate } from '@/lib/format';
import type { EnergyReport } from '@/lib/types';
import { useSession } from '@/providers/session';

const PERIODS = [7, 30];

export default function ReportScreen() {
  const theme = useTheme();
  const { homeId } = useSession();
  const [days, setDays] = useState(7);
  const [showTable, setShowTable] = useState(false);

  const load = useCallback(
    () => api<EnergyReport>(`/homes/${homeId}/energy?days=${days}`),
    [homeId, days],
  );
  const { data, error, refresh, refreshing, pullToRefresh } = useResource(load, { poll: false });

  return (
    <Screen tab refreshing={refreshing} onRefresh={pullToRefresh} header={<TopBar title="에너지 리포트" />}>
      <ChipRow>
        {PERIODS.map((n) => (
          <Chip key={n} label={`최근 ${n}일`} selected={days === n} onPress={() => setDays(n)} />
        ))}
      </ChipRow>
      <Gate data={data} error={error} onRetry={refresh}>
        {(report) => {
          const top = Math.max(...report.byDevice.map((d) => d.kwh), 0);
          return (
            <>
              <Card>
                <View>
                  <Body muted>일별 사용 전력</Body>
                  <Text style={[styles.total, { color: theme.text }]}>
                    {report.totalKwh.toFixed(1)}
                    <Text style={[styles.unit, { color: theme.textSecondary }]}> kWh</Text>
                  </Text>
                </View>
                {/* 기간이 바뀌면 선택한 막대 위치를 초기화한다. */}
                <EnergyChart key={days} daily={report.daily} />
                <Pressable
                  accessibilityRole="button"
                  aria-expanded={showTable}
                  onPress={() => setShowTable(!showTable)}
                  style={styles.tableToggle}>
                  <Text style={[styles.tableToggleText, { color: theme.textSecondary }]}>표로 보기</Text>
                  <Icon name={showTable ? 'chevronDown' : 'chevron'} color={theme.textSecondary} size={16} />
                </Pressable>
                {showTable
                  ? report.daily.map((d) => (
                      <View key={d.date} style={[styles.tableRow, { borderTopColor: theme.line }]}>
                        <Text style={[styles.tableCell, { color: theme.text }]}>{shortDate(d.date)}</Text>
                        <Text style={[styles.tableCell, { color: theme.text }]}>{d.kwh.toFixed(2)} kWh</Text>
                      </View>
                    ))
                  : null}
              </Card>

              <SectionTitle>기기별 사용량</SectionTitle>
              {report.byDevice.length ? (
                <List>
                  {report.byDevice.map((d) => (
                    <Pressable
                      key={d.deviceId}
                      accessibilityRole="button"
                      accessibilityLabel={`${d.name} ${d.kwh.toFixed(2)} kWh`}
                      onPress={() => router.push(`/devices/${d.deviceId}`)}
                      style={styles.shareRow}>
                      <Icon name={d.type} color={theme.text} />
                      <View style={styles.share}>
                        <View style={styles.shareHead}>
                          <Text numberOfLines={1} style={[styles.shareName, { color: theme.text }]}>
                            {d.name}
                          </Text>
                          <Text style={[styles.shareValue, { color: theme.textSecondary }]}>
                            {d.kwh.toFixed(2)} kWh
                          </Text>
                        </View>
                        <View style={[styles.shareTrack, { backgroundColor: theme.surfaceAlt }]}>
                          <View
                            style={[
                              styles.shareFill,
                              { width: `${top ? (d.kwh / top) * 100 : 0}%`, backgroundColor: theme.accent },
                            ]}
                          />
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </List>
              ) : (
                <Empty message="등록된 기기가 없습니다." />
              )}
              <Body muted>데모 값입니다. 실제 전력 계량 데이터가 아니라 시뮬레이터가 계산한 값입니다.</Body>
            </>
          );
        }}
      </Gate>
    </Screen>
  );
}

const styles = StyleSheet.create({
  total: { fontSize: 32, fontWeight: '700', marginTop: 2 },
  unit: { fontSize: 15, fontWeight: '500' },
  tableToggle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, minHeight: 36 },
  tableToggleText: { fontSize: 13, fontWeight: '600' },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tableCell: { fontSize: 14 },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
  share: { flex: 1, gap: 6 },
  shareHead: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  shareName: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
  shareValue: { fontSize: 13 },
  shareTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  shareFill: { height: '100%', borderRadius: 3 },
});
