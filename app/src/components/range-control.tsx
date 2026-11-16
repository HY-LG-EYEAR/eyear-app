import { useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { IconButton } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Capability } from '@/lib/types';

const THUMB = 24;

type Props = {
  cap: Capability;
  value: number;
  disabled: boolean;
  onCommit: (value: number) => void;
};

/** − / + 버튼과 드래그 슬라이더로 값을 조절한다. 값은 손을 뗄 때 한 번만 전송한다. */
export function RangeControl({ cap, value, disabled, onCommit }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [dragValue, setDragValue] = useState<number | null>(null);

  const min = cap.min ?? 0;
  const max = cap.max ?? 100;
  const step = cap.step ?? 1;
  const shown = dragValue ?? value;
  const ratio = max > min ? (shown - min) / (max - min) : 0;

  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  // 안쪽 뷰는 터치를 받지 않으므로 locationX는 항상 트랙 기준 좌표다.
  const valueAt = (event: GestureResponderEvent) => {
    const fraction = width ? event.nativeEvent.locationX / width : 0;
    return clamp(min + Math.round((fraction * (max - min)) / step) * step);
  };

  const nudge = (delta: number) => {
    const next = clamp(value + delta);
    if (next !== value) onCommit(next);
  };

  const release = (event: GestureResponderEvent) => {
    const next = valueAt(event);
    setDragValue(null);
    if (next !== value) onCommit(next);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={[styles.label, { color: theme.text }]}>{cap.label}</Text>
        <Text style={[styles.value, { color: theme.accent }]}>
          {shown}
          {cap.unit ?? ''}
        </Text>
      </View>
      <View style={[styles.row, disabled && styles.disabled]} pointerEvents={disabled ? 'none' : 'auto'}>
        <IconButton icon="minus" label={`${cap.label} 낮추기`} onPress={() => nudge(-step)} />
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={cap.label}
          accessibilityValue={{ min, max, now: shown, text: `${shown}${cap.unit ?? ''}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) =>
            nudge(event.nativeEvent.actionName === 'increment' ? step : -step)
          }
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(event) => setDragValue(valueAt(event))}
          onResponderMove={(event) => setDragValue(valueAt(event))}
          onResponderRelease={release}
          onResponderTerminate={() => setDragValue(null)}
          style={styles.track}>
          <View pointerEvents="none" style={[styles.rail, { backgroundColor: theme.surfaceAlt }]}>
            <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: theme.accent }]} />
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                left: Math.max(0, ratio * width - THUMB / 2),
                backgroundColor: theme.accent,
                borderColor: theme.surface,
              },
            ]}
          />
        </View>
        <IconButton icon="plus" label={`${cap.label} 높이기`} onPress={() => nudge(step)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { fontSize: 15, fontWeight: '600' },
  value: { fontSize: 20, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  disabled: { opacity: 0.45 },
  track: { flex: 1, height: 44, justifyContent: 'center' },
  rail: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%' },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 3 },
});
