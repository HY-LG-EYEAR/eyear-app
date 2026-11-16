import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { niceMax, shortDate } from '@/lib/format';
import type { DailyEnergy } from '@/lib/types';

const PLOT_HEIGHT = 160;
const GRID_FRACTIONS = [1, 0.5, 0];

/** 일별 사용량 막대 차트. 막대를 누르면 값을 보여 주고, 다시 누르면 선택을 해제한다. */
export function EnergyChart({ daily }: { daily: DailyEnergy[] }) {
  const theme = useTheme();
  const [selected, setSelected] = useState<number | null>(null);
  if (daily.length === 0) return null;

  const max = niceMax(Math.max(...daily.map((d) => d.kwh)));
  const labelEvery = daily.length <= 7 ? 1 : 7;
  // 기간을 바꾸면 이전 선택 위치가 범위를 벗어날 수 있다.
  const active = selected !== null ? daily[selected] : undefined;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.readout, { color: theme.textSecondary }]}>
        {active
          ? `${shortDate(active.date)} · ${active.kwh.toFixed(2)} kWh`
          : '막대를 누르면 날짜별 값을 볼 수 있어요'}
      </Text>

      <View style={styles.plotRow}>
        <View style={styles.plot}>
          {GRID_FRACTIONS.map((f) => (
            <View
              key={f}
              style={[styles.gridLine, { top: (1 - f) * PLOT_HEIGHT, backgroundColor: theme.line }]}
            />
          ))}
          <View style={styles.bars}>
            {daily.map((d, i) => {
              const isSelected = i === selected;
              return (
                <Pressable
                  key={d.date}
                  accessibilityRole="button"
                  accessibilityLabel={`${shortDate(d.date)} ${d.kwh.toFixed(2)} kWh`}
                  aria-selected={isSelected}
                  onPress={() => setSelected(isSelected ? null : i)}
                  style={styles.barHit}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: `${(d.kwh / max) * 100}%`,
                        backgroundColor: theme.accent,
                        opacity: selected === null || isSelected ? 1 : 0.4,
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={styles.yAxis}>
          {GRID_FRACTIONS.map((f) => (
            <Text
              key={f}
              style={[styles.axisText, styles.yLabel, { top: (1 - f) * PLOT_HEIGHT - 8, color: theme.textSecondary }]}>
              {+(max * f).toFixed(1)}
            </Text>
          ))}
        </View>
      </View>

      <View style={styles.xAxis}>
        {daily.map((d, i) => (
          <Text
            key={d.date}
            numberOfLines={1}
            style={[styles.axisText, styles.xLabel, { color: theme.textSecondary }]}>
            {(daily.length - 1 - i) % labelEvery === 0 ? shortDate(d.date) : ''}
          </Text>
        ))}
        <View style={styles.yAxisSpacer} />
      </View>
    </View>
  );
}

const Y_AXIS_WIDTH = 28;

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  readout: { fontSize: 13, minHeight: 20 },
  plotRow: { flexDirection: 'row', height: PLOT_HEIGHT },
  plot: { flex: 1 },
  gridLine: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'stretch' },
  // 막대 사이 2px 간격은 막대 폭으로 만들고, 누르는 영역은 칸 전체로 둔다.
  barHit: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 1 },
  bar: { maxWidth: 28, width: '100%', alignSelf: 'center', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  yAxis: { width: Y_AXIS_WIDTH },
  yLabel: { position: 'absolute', right: 0 },
  axisText: { fontSize: 11 },
  xAxis: { flexDirection: 'row' },
  // 30일 보기의 날짜 라벨이 좁은 칸에서 잘리지 않도록 칸 폭을 넘어 표시한다.
  xLabel: { flex: 1, textAlign: 'center', overflow: 'visible' },
  yAxisSpacer: { width: Y_AXIS_WIDTH },
});
