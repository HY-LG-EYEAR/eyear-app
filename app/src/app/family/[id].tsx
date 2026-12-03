import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, C, PageHeader, TempStepper, type FamilyMember } from '@/components/family';
import { useResource } from '@/hooks/use-resource';
import { api, errorMessage } from '@/lib/api';
import { loadNode, nodeApi } from '@/lib/node';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

/** 가족 한 명: 이름·온도 수정, 얼굴·목소리 등록 상태, 삭제 */
export default function FamilyMemberScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { homeId } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const memberId = Number(id);

  // 한 명만 주는 API가 없어서 목록에서 찾음
  const load = useCallback(async () => {
    const list = await api<FamilyMember[]>(`/homes/${homeId}/family`);
    const found = list.find((m) => m.id === memberId);
    if (!found) throw new Error('가족을 찾을 수 없습니다.');
    return found;
  }, [homeId, memberId]);
  const { data: member, error, refresh } = useResource(load);

  // 얼굴·목소리 등록 화면에서 돌아오면 등록 여부 새로 받기
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useFocusEffect(
    useCallback(() => {
      refreshRef.current();
    }, []),
  );

  const [name, setName] = useState('');
  const [temp, setTemp] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // 처음 불러왔을 때 한 번만 입력칸에 채우기
  // (다시 불러올 때마다 채우면 쓰고 있던 이름이 서버 값으로 덮어써짐)
  const filled = useRef(false);
  useEffect(() => {
    if (member && !filled.current) {
      filled.current = true;
      setName(member.displayName);
      setTemp(member.preferredTempC);
    }
  }, [member]);

  const changed = !!member && (name.trim() !== member.displayName || temp !== member.preferredTempC);

  async function save() {
    setSaving(true);
    try {
      const saved = await api<FamilyMember>(`/homes/${homeId}/family/${memberId}`, {
        method: 'PUT',
        body: { displayName: name.trim(), preferredTempC: temp },
      });
      // 저장된 값으로 입력칸 맞추기
      setName(saved.displayName);
      setTemp(saved.preferredTempC);
      toast('저장했어요.');
      await refresh();
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!member) return;
    Alert.alert(
      `${member.displayName}님을 삭제할까요?`,
      '등록한 얼굴과 목소리 정보도 더 이상 쓰지 않아요.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            try {
              // 노드가 연결돼 있으면 얼굴·목소리 등록도 지움 (같은 와이파이가 아니면 건너뜀)
              const node = await loadNode();
              if (node) await nodeApi.deleteMember(node, member.identity).catch(() => {});
              await api(`/homes/${homeId}/family/${memberId}`, { method: 'DELETE' });
              toast('삭제했어요.');
              router.back();
            } catch (e) {
              toast(errorMessage(e));
            }
          },
        },
      ],
    );
  }

  const openEnroll = (kind: 'face' | 'voice') => {
    if (!member) return;
    router.push({
      pathname: kind === 'face' ? '/enroll/face' : '/enroll/voice',
      params: { memberId: String(member.id), identity: member.identity, name: member.displayName },
    });
  };

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <PageHeader title="가족 정보" />

      {error ? (
        <Text style={styles.empty}>{errorMessage(error)}</Text>
      ) : !member ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}>
            <View style={styles.top}>
              <Avatar name={name || member.displayName} size={72} />
              <Text style={styles.identity}>{member.identity}</Text>
            </View>

            {/* 기본 정보 */}
            <View style={styles.card}>
              <Text style={styles.label}>이름</Text>
              <TextInput value={name} onChangeText={setName} maxLength={20} style={styles.input} />

              <Text style={styles.label}>좋아하는 온도</Text>
              <TempStepper value={temp} onChange={setTemp} />

              <Pressable
                style={[styles.saveButton, (!changed || !name.trim() || saving) && styles.saveButtonOff]}
                disabled={!changed || !name.trim() || saving}
                onPress={save}>
                {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>저장</Text>}
              </Pressable>
            </View>

            {/* 얼굴·목소리 */}
            <Text style={styles.sectionTitle}>알아보기 등록</Text>
            <View style={styles.card}>
              <EnrollRow
                icon="happy-outline"
                title="얼굴"
                desc="정면 사진 5장"
                done={member.faceEnrolled}
                onPress={() => openEnroll('face')}
              />
              <View style={styles.divider} />
              <EnrollRow
                icon="mic-outline"
                title="목소리"
                desc="짧은 문장 5개 읽기"
                done={member.voiceEnrolled}
                onPress={() => openEnroll('voice')}
              />
            </View>
            <Text style={styles.note}>
              사진과 목소리는 집 안의 EYEAR 기기에만 저장되고, 서버로 보내지 않아요.
            </Text>

            <Pressable style={styles.deleteButton} onPress={confirmDelete}>
              <Text style={styles.deleteText}>가족에서 삭제</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

type EnrollRowProps = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
  done: boolean;
  onPress: () => void;
};

function EnrollRow({ icon, title, desc, done, onPress }: EnrollRowProps) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={24} color={C.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDesc}>{desc}</Text>
      </View>
      <Text style={[styles.rowState, { color: done ? C.ok : C.accent }]}>{done ? '등록됨' : '등록하기'}</Text>
      <Ionicons name="chevron-forward" size={20} color={C.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 20, gap: 14 },
  empty: { fontSize: 15, color: C.muted, textAlign: 'center', marginTop: 40 },

  top: { alignItems: 'center', gap: 8, marginVertical: 8 },
  identity: { fontSize: 13, color: C.muted, letterSpacing: 0.5 },

  card: { backgroundColor: C.card, borderRadius: 22, padding: 20, gap: 10 },
  label: { fontSize: 14, fontWeight: '600', color: C.muted },
  input: {
    borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 17, color: C.text, marginBottom: 6,
  },
  saveButton: { marginTop: 10, backgroundColor: C.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  saveButtonOff: { opacity: 0.35 },
  saveText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },

  sectionTitle: { fontSize: 17, fontWeight: '700', color: C.text, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  rowIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 16, fontWeight: '600', color: C.text },
  rowDesc: { fontSize: 13, color: C.muted },
  rowState: { fontSize: 14, fontWeight: '600' },
  divider: { height: 1, backgroundColor: C.line },
  note: { fontSize: 13, lineHeight: 19, color: C.muted, paddingHorizontal: 4 },

  deleteButton: { marginTop: 18, alignItems: 'center', paddingVertical: 14 },
  deleteText: { color: C.danger, fontSize: 16, fontWeight: '600' },
});
