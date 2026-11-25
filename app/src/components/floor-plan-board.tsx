import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Animated, Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { DEFAULT_ITEMS, FURNITURE, PLAN, type FurnitureKind, type PlacedItem } from '@/constants/floorplan';

const PLAN_IMAGE = require('../../assets/images/floorplan.png');
const STORAGE_KEY = 'eyear.floorplan.items.v5'; // 기본 가구 크기가 바뀌어서 예전 저장값은 무시
const ACCENT = '#4F5FE8';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** 놓인 가구 목록을 폰에 저장하고 불러온다 (서버 저장은 다음 단계) */
export function useFloorPlanItems() {
  const [items, setItems] = useState<PlacedItem[]>([]);

  // 화면이 보일 때마다 다시 읽기 (다른 화면에서 배치를 바꾸고 돌아와도 반영되게)
  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem(STORAGE_KEY)
        .then((saved) => setItems(saved ? (JSON.parse(saved) as PlacedItem[]) : DEFAULT_ITEMS))
        .catch(() => setItems(DEFAULT_ITEMS));
    }, []),
  );

  const update = useCallback((change: (prev: PlacedItem[]) => PlacedItem[]) => {
    setItems((prev) => {
      const next = change(prev);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  return { items, update };
}

type BoardProps = {
  width: number;                                   // 화면에 그릴 배치도 가로 크기
  onEditingChange?: (editing: boolean) => void;
  editable?: boolean;                              // false면 보기 전용 (디바이스 탭용)
  onRequestEdit?: () => void;                      // 보기 전용일 때 꾹 누르면 호출
};

/** 배치도 + 가구. 꾹 누르면 격자가 나오고 가구를 놓거나 옮길 수 있다 */
export function FloorPlanBoard({ width, onEditingChange, editable = true, onRequestEdit }: BoardProps) {
  const { items, update } = useFloorPlanItems();
  const [editing, setEditing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const gridOpacity = useRef(new Animated.Value(0)).current;

  // 이미지 픽셀 → 화면 크기 변환
  const scale = width / PLAN.imageWidth;
  const height = PLAN.imageHeight * scale;
  const cellW = (PLAN.width / PLAN.cols) * scale;
  const cellH = (PLAN.height / PLAN.rows) * scale;
  const originX = PLAN.left * scale;
  const originY = PLAN.top * scale;

  const selected = items.find((i) => i.id === selectedId);

  function changeEditing(on: boolean) {
    setEditing(on);
    setSelectedId(null);
    onEditingChange?.(on);
    Animated.timing(gridOpacity, { toValue: on ? 1 : 0, duration: 250, useNativeDriver: true }).start();
  }

  function startEditing() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    changeEditing(true);
  }

  /** 끌어서 놓은 자리로 옮기기 (집 밖으로 못 나가게) */
  const drop = useCallback(
    (id: string, col: number, row: number) => {
      update((prev) =>
        prev.map((i) =>
          i.id === id ? { ...i, col: clamp(col, 0, PLAN.cols - i.w), row: clamp(row, 0, PLAN.rows - i.h) } : i,
        ),
      );
      Haptics.selectionAsync().catch(() => {});
    },
    [update],
  );

  /** 서랍에서 고른 가구를 집 가운데에 놓기 */
  function add(kind: FurnitureKind) {
    const f = FURNITURE[kind];
    const item: PlacedItem = {
      id: `${kind}-${Date.now()}`,
      kind,
      w: f.w,
      h: f.h,
      col: Math.floor((PLAN.cols - f.w) / 2),
      row: Math.floor((PLAN.rows - f.h) / 2),
    };
    update((prev) => [...prev, item]);
    setSelectedId(item.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }

  /** 90도 회전 = 가로세로 칸 수 바꾸기 */
  function rotate() {
    if (!selected) return;
    update((prev) =>
      prev.map((i) =>
        i.id === selected.id
          ? { ...i, w: i.h, h: i.w, col: clamp(i.col, 0, PLAN.cols - i.h), row: clamp(i.row, 0, PLAN.rows - i.w) }
          : i,
      ),
    );
  }

  function remove() {
    if (!selected) return;
    update((prev) => prev.filter((i) => i.id !== selected.id));
    setSelectedId(null);
  }

  return (
    <View>
      {/* 배치도 */}
      <Pressable
        delayLongPress={400}
        onLongPress={editing ? undefined : editable ? startEditing : onRequestEdit}
        onPress={() => setSelectedId(null)}>
        <View style={{ width, height }}>
          <Image source={PLAN_IMAGE} style={{ width, height }} />

          {/* 격자 (편집할 때만 보임) */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: gridOpacity }]}>
            <Svg width={width} height={height}>
              {Array.from({ length: PLAN.cols + 1 }, (_, i) => (
                <Line
                  key={`c${i}`}
                  x1={originX + i * cellW}
                  y1={originY}
                  x2={originX + i * cellW}
                  y2={originY + PLAN.rows * cellH}
                  stroke="rgba(79,95,232,0.28)"
                  strokeWidth={1}
                />
              ))}
              {Array.from({ length: PLAN.rows + 1 }, (_, i) => (
                <Line
                  key={`r${i}`}
                  x1={originX}
                  y1={originY + i * cellH}
                  x2={originX + PLAN.cols * cellW}
                  y2={originY + i * cellH}
                  stroke="rgba(79,95,232,0.28)"
                  strokeWidth={1}
                />
              ))}
            </Svg>
          </Animated.View>

          {/* 가구 */}
          {items.map((item) => (
            <PlacedItemView
              key={item.id}
              item={item}
              editing={editing}
              selected={item.id === selectedId}
              cellW={cellW}
              cellH={cellH}
              originX={originX}
              originY={originY}
              onSelect={setSelectedId}
              onDrop={drop}
            />
          ))}
        </View>
      </Pressable>

      {/* 아래 패널 */}
      {editing ? (
        <View style={styles.panel}>
          {selected ? (
            <View style={styles.toolbar}>
              <Text style={styles.toolbarTitle}>{FURNITURE[selected.kind].label}</Text>
              <ToolButton icon="rotate-right" label="회전" onPress={rotate} />
              <ToolButton icon="trash-can-outline" label="삭제" danger onPress={remove} />
            </View>
          ) : (
            <Text style={styles.hint}>가구를 고르고, 끌어서 원하는 자리에 놓아 보세요.</Text>
          )}

          {/* 가구 서랍 */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.palette}>
            {(Object.keys(FURNITURE) as FurnitureKind[]).map((kind) => {
              const f = FURNITURE[kind];
              return (
                <Pressable key={kind} onPress={() => add(kind)} style={styles.paletteItem}>
                  <View style={[styles.paletteIcon, { backgroundColor: f.color }]}>
                    <MaterialCommunityIcons name={f.icon} size={24} color={f.iconColor} />
                  </View>
                  <Text numberOfLines={1} style={styles.paletteLabel}>{f.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable style={styles.doneButton} onPress={() => changeEditing(false)}>
            <Text style={styles.doneText}>완료</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.hint}>
          {editable ? '배치도를 꾹 누르면 가구를 배치할 수 있어요.' : '배치도를 꾹 누르면 배치를 바꿀 수 있어요.'}
        </Text>
      )}
    </View>
  );
}

type ItemProps = {
  item: PlacedItem;
  editing: boolean;
  selected: boolean;
  cellW: number;
  cellH: number;
  originX: number;
  originY: number;
  onSelect: (id: string) => void;
  onDrop: (id: string, col: number, row: number) => void;
};

/** 놓인 가구 하나. 편집 중에는 손가락으로 끌 수 있고, 놓으면 가까운 칸에 붙는다 */
function PlacedItemView({ item, editing, selected, cellW, cellH, originX, originY, onSelect, onDrop }: ItemProps) {
  const f = FURNITURE[item.kind];
  const [drag, setDrag] = useState({ dx: 0, dy: 0 });

  // PanResponder는 한 번만 만들기 때문에 최신 값은 ref로 읽는다
  const latest = useRef({ item, editing, cellW, cellH, onSelect, onDrop });
  latest.current = { item, editing, cellW, cellH, onSelect, onDrop };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => latest.current.editing,
      onMoveShouldSetPanResponder: () => latest.current.editing,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => latest.current.onSelect(latest.current.item.id),
      onPanResponderMove: (_, g) => setDrag({ dx: g.dx, dy: g.dy }),
      onPanResponderRelease: (_, g) => {
        const { item: it, cellW: cw, cellH: ch, onDrop: drop } = latest.current;
        drop(it.id, it.col + Math.round(g.dx / cw), it.row + Math.round(g.dy / ch));
        setDrag({ dx: 0, dy: 0 });
      },
      onPanResponderTerminate: () => setDrag({ dx: 0, dy: 0 }),
    }),
  ).current;

  const w = item.w * cellW;
  const h = item.h * cellH;
  const iconSize = clamp(Math.min(w, h) * 0.55, 12, 26);
  const dragging = drag.dx !== 0 || drag.dy !== 0;

  // 손을 떼면 붙을 칸 (미리보기용)
  const targetCol = clamp(item.col + Math.round(drag.dx / cellW), 0, PLAN.cols - item.w);
  const targetRow = clamp(item.row + Math.round(drag.dy / cellH), 0, PLAN.rows - item.h);

  return (
    <>
    {dragging ? (
      <View
        pointerEvents="none"
        style={[styles.ghost, { left: originX + targetCol * cellW, top: originY + targetRow * cellH, width: w, height: h }]}
      />
    ) : null}
    <View
      {...pan.panHandlers}
      style={[
        styles.item,
        {
          left: originX + item.col * cellW + drag.dx,
          top: originY + item.row * cellH + drag.dy,
          width: w,
          height: h,
          backgroundColor: f.color,
          borderColor: selected ? ACCENT : f.border,
          borderWidth: selected ? 2 : 1.5,
        },
        dragging && styles.itemDragging,
      ]}>
      <MaterialCommunityIcons name={f.icon} size={iconSize} color={f.iconColor} />
      {w > 56 && h > 40 ? (
        <Text numberOfLines={1} style={styles.itemLabel}>{f.label}</Text>
      ) : null}
    </View>
    </>
  );
}

function ToolButton({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: 'rotate-right' | 'trash-can-outline';
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? '#DC2626' : '#374151';
  return (
    <Pressable onPress={onPress} style={styles.toolButton}>
      <MaterialCommunityIcons name={icon} size={20} color={color} />
      <Text style={[styles.toolText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    position: 'absolute',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  itemDragging: {
    opacity: 0.85,
    zIndex: 10,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  itemLabel: { fontSize: 10, color: '#374151' },
  ghost: {
    position: 'absolute',
    borderRadius: 6,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: ACCENT,
    backgroundColor: 'rgba(79,95,232,0.12)',
  },

  hint: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginTop: 14 },

  panel: { marginTop: 4 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  toolbarTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: '#111827' },
  toolButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  toolText: { fontSize: 14, fontWeight: '600' },

  palette: { gap: 10, paddingVertical: 14 },
  paletteItem: { width: 64, alignItems: 'center', gap: 6 },
  paletteIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  paletteLabel: { fontSize: 11, color: '#374151' },

  doneButton: { backgroundColor: ACCENT, borderRadius: 14, height: 48, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
