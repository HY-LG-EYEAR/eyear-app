import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 백엔드 FamilyMemberDto와 같은 모양 */
export type FamilyMember = {
  id: number;
  identity: string;          // MEMBER_1 등. Node·World Model이 쓰는 이름표
  displayName: string;
  preferredTempC: number | null;
  faceEnrolled: boolean;
  voiceEnrolled: boolean;
};

/** 백엔드 FamilyService와 같은 범위 */
export const MIN_TEMP = 18;
export const MAX_TEMP = 30;
export const DEFAULT_TEMP = 24;

/** ThinQ 스타일 색 (홈 화면과 같음) */
export const C = {
  bg: '#F3F5F9',
  card: '#FFFFFF',
  text: '#111827',
  muted: '#6B7280',
  line: '#E5E7EB',
  accent: '#4F5FE8',
  accentSoft: '#EEF0FD',
  ok: '#16A34A',
  okSoft: '#DCFCE7',
  danger: '#DC2626',
};

/** 뒤로 가기 + 제목 */
export function PageHeader({ title, right }: { title: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <Pressable hitSlop={10} accessibilityLabel="뒤로" onPress={() => router.back()}>
        <Ionicons name="chevron-back" size={28} color={C.text} />
      </Pressable>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerRight}>{right}</View>
    </View>
  );
}

/** 이름 첫 글자가 들어간 동그라미 */
export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.4 }]}>{name.trim().slice(0, 1) || '?'}</Text>
    </View>
  );
}

/** 얼굴·목소리 등록 여부 작은 표시 */
export function EnrollChip({ label, done }: { label: string; done: boolean }) {
  return (
    <View style={[styles.chip, { backgroundColor: done ? C.okSoft : '#F3F4F6' }]}>
      <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={14} color={done ? C.ok : C.muted} />
      <Text style={[styles.chipText, { color: done ? C.ok : C.muted }]}>{label}</Text>
    </View>
  );
}

/** 선호 온도 고르기. null이면 '정하지 않음' */
export function TempStepper({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const down = () => onChange(value === null ? DEFAULT_TEMP : Math.max(MIN_TEMP, value - 1));
  const up = () => onChange(value === null ? DEFAULT_TEMP : Math.min(MAX_TEMP, value + 1));
  return (
    <View style={styles.stepperWrap}>
      <View style={styles.stepper}>
        <Pressable
          accessibilityLabel="온도 내리기"
          onPress={down}
          disabled={value === MIN_TEMP}
          style={[styles.stepBtn, value === MIN_TEMP && styles.stepBtnOff]}>
          <Ionicons name="remove" size={24} color={C.text} />
        </Pressable>
        <Text style={styles.stepValue}>{value === null ? '정하지 않음' : `${value}°C`}</Text>
        <Pressable
          accessibilityLabel="온도 올리기"
          onPress={up}
          disabled={value === MAX_TEMP}
          style={[styles.stepBtn, value === MAX_TEMP && styles.stepBtnOff]}>
          <Ionicons name="add" size={24} color={C.text} />
        </Pressable>
      </View>
      {value !== null ? (
        <Pressable hitSlop={6} onPress={() => onChange(null)}>
          <Text style={styles.clear}>온도 정하지 않기</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: C.text },
  headerRight: { minWidth: 28, alignItems: 'flex-end' },

  avatar: { backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.accent, fontWeight: '700' },

  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingVertical: 3, paddingHorizontal: 8 },
  chipText: { fontSize: 12, fontWeight: '600' },

  stepperWrap: { alignItems: 'center', gap: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  stepBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  stepBtnOff: { opacity: 0.35 },
  stepValue: { minWidth: 120, textAlign: 'center', fontSize: 26, fontWeight: '700', color: C.text },
  clear: { fontSize: 14, color: C.muted, textDecorationLine: 'underline' },
});
