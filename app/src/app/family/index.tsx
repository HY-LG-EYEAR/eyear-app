import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, C, DEFAULT_TEMP, EnrollChip, PageHeader, TempStepper, type FamilyMember } from '@/components/family';
import { useResource } from '@/hooks/use-resource';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

/** 가족 관리: 목록 + 추가 */
export default function FamilyScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { homeId } = useSession();
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    if (!homeId) return [] as FamilyMember[];
    return api<FamilyMember[]>(`/homes/${homeId}/family`);
  }, [homeId]);
  const { data, error, refresh, refreshing, pullToRefresh } = useResource(load);

  // 상세 화면에서 고치고 돌아오면 목록 새로 불러오기
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useFocusEffect(
    useCallback(() => {
      refreshRef.current();
    }, []),
  );

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title="가족 관리" />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 110 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pullToRefresh} />}>
        <Text style={styles.intro}>
          가족을 등록하면 EYEAR가 얼굴과 목소리로 누구인지 알아보고,{'\n'}좋아하는 온도에 맞춰 에어컨을 조절해요.
        </Text>

        {!homeId ? (
          <Text style={styles.empty}>먼저 집을 만들어 주세요.</Text>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.empty}>{errorMessage(error)}</Text>
            <Pressable style={styles.retry} onPress={refresh}>
              <Text style={styles.retryText}>다시 시도</Text>
            </Pressable>
          </View>
        ) : !data ? (
          <ActivityIndicator style={{ marginTop: 40 }} />
        ) : data.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="people-outline" size={44} color={C.muted} />
            <Text style={styles.empty}>아직 등록한 가족이 없어요.</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {data.map((m) => (
              <Pressable key={m.id} style={styles.card} onPress={() => router.push(`/family/${m.id}`)}>
                <Avatar name={m.displayName} />
                <View style={styles.cardBody}>
                  <Text style={styles.name}>{m.displayName}</Text>
                  <Text style={styles.sub}>
                    {m.preferredTempC !== null ? `좋아하는 온도 ${m.preferredTempC}°C` : '좋아하는 온도 없음'}
                  </Text>
                  <View style={styles.chips}>
                    <EnrollChip label="얼굴" done={m.faceEnrolled} />
                    <EnrollChip label="목소리" done={m.voiceEnrolled} />
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={22} color={C.muted} />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {homeId ? (
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable style={styles.addButton} onPress={() => setAdding(true)}>
            <Ionicons name="add" size={22} color="#FFFFFF" />
            <Text style={styles.addButtonText}>가족 추가</Text>
          </Pressable>
        </View>
      ) : null}

      <AddSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onSave={async (displayName, preferredTempC) => {
          await api<FamilyMember>(`/homes/${homeId}/family`, {
            method: 'POST',
            body: { displayName, preferredTempC },
          });
          setAdding(false);
          toast(`${displayName}님을 추가했어요.`);
          await refresh();
        }}
        onError={(e) => toast(errorMessage(e))}
      />
    </View>
  );
}

type AddSheetProps = {
  visible: boolean;
  onClose: () => void;
  onSave: (displayName: string, preferredTempC: number | null) => Promise<void>;
  onError: (e: unknown) => void;
};

/** 아래에서 올라오는 가족 추가 창 */
function AddSheet({ visible, onClose, onSave, onError }: AddSheetProps) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [temp, setTemp] = useState<number | null>(DEFAULT_TEMP);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setName('');
    setTemp(DEFAULT_TEMP);
  };

  async function save() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave(name.trim(), temp);
      reset();
    } catch (e) {
      onError(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetRoot}>
        <Pressable accessibilityLabel="닫기" onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={styles.sheetTitle}>가족 추가</Text>

          <Text style={styles.label}>이름</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="예: 엄마, 지민"
            placeholderTextColor="#9CA3AF"
            maxLength={20}
            autoFocus
            returnKeyType="done"
            style={styles.input}
          />

          <Text style={styles.label}>좋아하는 온도</Text>
          <TempStepper value={temp} onChange={setTemp} />

          <Pressable
            style={[styles.saveButton, (!name.trim() || saving) && styles.saveButtonOff]}
            disabled={!name.trim() || saving}
            onPress={save}>
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>추가하기</Text>}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 20, gap: 16 },
  intro: { fontSize: 14, lineHeight: 21, color: C.muted },

  center: { alignItems: 'center', gap: 12, marginTop: 30 },
  emptyBox: { alignItems: 'center', gap: 10, marginTop: 40 },
  empty: { fontSize: 15, color: C.muted, textAlign: 'center' },
  retry: { backgroundColor: C.card, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18 },
  retryText: { color: C.accent, fontSize: 15 },

  list: { gap: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 22, padding: 18 },
  cardBody: { flex: 1, gap: 4 },
  name: { fontSize: 17, fontWeight: '700', color: C.text },
  sub: { fontSize: 14, color: C.muted },
  chips: { flexDirection: 'row', gap: 6, marginTop: 4 },

  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg },
  addButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.accent, borderRadius: 16, paddingVertical: 16,
  },
  addButtonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },

  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, gap: 12 },
  sheetTitle: { fontSize: 20, fontWeight: '700', color: C.text, marginBottom: 4 },
  label: { fontSize: 14, fontWeight: '600', color: C.muted, marginTop: 6 },
  input: {
    borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 17, color: C.text,
  },
  saveButton: { marginTop: 14, backgroundColor: C.accent, borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  saveButtonOff: { opacity: 0.4 },
  saveText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
});
