import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloorPlanBoard } from '@/components/floor-plan-board';

const C = { bg: '#EFF1F5', card: '#FFFFFF', text: '#111827', muted: '#6B7280', accent: '#4F5FE8' };

export default function FloorPlanScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const { name, address } = useLocalSearchParams<{ name?: string; address?: string }>();
  const [editing, setEditing] = useState(false);

  const boardWidth = screenWidth - 40 - 32; // 화면 폭 - 바깥 여백 - 카드 안 여백

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      {!editing ? (
        <Pressable hitSlop={12} onPress={() => router.back()} style={styles.back}>
          <Ionicons name="arrow-back" size={26} color="#4B5563" />
        </Pressable>
      ) : (
        <View style={styles.back} />
      )}

      <Text style={styles.title}>{editing ? '가구 배치' : name ?? '우리 집'}</Text>
      {!editing && address ? <Text style={styles.address}>{address}</Text> : null}

      <View style={styles.planCard}>
        <FloorPlanBoard width={boardWidth} onEditingChange={setEditing} />
      </View>

      {!editing ? (
        <>
          <View style={{ flex: 1 }} />
          <Pressable style={styles.button} onPress={() => router.dismissAll()}>
            <Text style={styles.buttonText}>이 배치로 시작하기</Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 20 },
  back: { alignSelf: 'flex-start', paddingVertical: 8, minHeight: 42 },
  title: { fontSize: 24, fontWeight: '800', color: C.text, marginTop: 12 },
  address: { fontSize: 15, color: C.muted, marginTop: 6 },
  planCard: { backgroundColor: C.card, borderRadius: 24, padding: 16, marginTop: 20 },
  button: { backgroundColor: C.accent, borderRadius: 16, height: 56, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
});
