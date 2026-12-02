import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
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

import { C, DEFAULT_TEMP, TempStepper, type FamilyMember } from '@/components/family';
import { api, errorMessage } from '@/lib/api';
import { useNodeConfig } from '@/lib/node';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

/**
 * 처음 가입했을 때(가족이 0명) 보여 주는 설정 화면.
 *   1단계  내 정보 → 백엔드에 가족 1번(MEMBER_1)으로 저장
 *   2단계  EYEAR 연결 → 얼굴 → 목소리 (노드와 같은 와이파이에서만 가능, 나중에 하기 가능)
 */
export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { user, homeId, finishOnboarding } = useSession();
  const { node } = useNodeConfig();
  const [step, setStep] = useState<1 | 2>(1);
  const [me, setMe] = useState<FamilyMember | null>(null);

  const [name, setName] = useState(user?.name ?? '');
  const [temp, setTemp] = useState<number | null>(DEFAULT_TEMP);
  const [saving, setSaving] = useState(false);

  // 얼굴·목소리 등록 화면에서 돌아오면 등록 여부 새로 받기
  useFocusEffect(
    useCallback(() => {
      if (!me || !homeId) return;
      api<FamilyMember[]>(`/homes/${homeId}/family`)
        .then((list) => {
          const found = list.find((m) => m.id === me.id);
          if (found) setMe(found);
        })
        .catch(() => {});
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [me?.id, homeId]),
  );

  async function saveProfile() {
    if (!homeId) {
      toast('집 정보를 찾을 수 없어요. 다시 로그인해 주세요.');
      return;
    }
    setSaving(true);
    try {
      const created = await api<FamilyMember>(`/homes/${homeId}/family`, {
        method: 'POST',
        body: { displayName: name.trim(), preferredTempC: temp },
      });
      setMe(created);
      setStep(2);
    } catch (e) {
      toast(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  function done() {
    finishOnboarding();
    router.replace('/');
  }

  function openEnroll(kind: 'face' | 'voice') {
    if (!me) return;
    if (!node) {
      toast('먼저 EYEAR 기기의 QR 코드를 찍어 주세요.');
      router.push('/node');
      return;
    }
    router.push({
      pathname: kind === 'face' ? '/enroll/face' : '/enroll/voice',
      params: { memberId: String(me.id), identity: me.identity, name: me.displayName },
    });
  }

  const anyDone = !!me && (me.faceEnrolled || me.voiceEnrolled);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled">
        {/* 진행 표시 */}
        <View style={styles.dots}>
          <View style={[styles.dot, styles.dotOn]} />
          <View style={[styles.dot, step === 2 && styles.dotOn]} />
        </View>

        {step === 1 ? (
          <>
            <Text style={styles.title}>반가워요!{'\n'}내 정보를 알려 주세요</Text>
            <Text style={styles.desc}>
              EYEAR가 집에 있는 사람이 누구인지 알아보고{'\n'}좋아하는 온도에 맞춰 집을 조절해요.
            </Text>

            <View style={styles.card}>
              <Text style={styles.label}>이름</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="이름"
                placeholderTextColor="#9CA3AF"
                maxLength={20}
                style={styles.input}
              />
              <Text style={styles.label}>좋아하는 온도</Text>
              <TempStepper value={temp} onChange={setTemp} />
            </View>

            <View style={styles.spacer} />
            <Pressable
              style={[styles.primary, (!name.trim() || saving) && styles.primaryOff]}
              disabled={!name.trim() || saving}
              onPress={saveProfile}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>다음</Text>}
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.title}>{me?.displayName}님을{'\n'}알아볼 수 있게 해 주세요</Text>
            <Text style={styles.desc}>
              얼굴과 목소리를 등록하면 방에 들어갈 때 누구인지 알아보고,{'\n'}"하이 엘지" 명령도 누가 했는지 구분해요.
            </Text>

            <View style={styles.card}>
              <StepRow
                icon="hardware-chip-outline"
                title="EYEAR 기기 연결"
                desc={node ? '연결됨' : '기기에 붙은 QR 코드 찍기'}
                done={!!node}
                onPress={() => router.push('/node')}
              />
              <View style={styles.divider} />
              <StepRow
                icon="happy-outline"
                title="얼굴 등록"
                desc="정면 사진 5장"
                done={!!me?.faceEnrolled}
                onPress={() => openEnroll('face')}
              />
              <View style={styles.divider} />
              <StepRow
                icon="mic-outline"
                title="목소리 등록"
                desc="짧은 문장 5개 읽기"
                done={!!me?.voiceEnrolled}
                onPress={() => openEnroll('voice')}
              />
            </View>

            <View style={styles.notice}>
              <Ionicons name="wifi-outline" size={18} color={C.muted} />
              <Text style={styles.noticeText}>
                EYEAR 기기와 같은 와이파이에 있어야 등록할 수 있어요. 사진과 목소리는 집 안의 EYEAR 기기에만 저장돼요.
              </Text>
            </View>

            <View style={styles.spacer} />
            {anyDone ? (
              <Pressable style={styles.primary} onPress={done}>
                <Text style={styles.primaryText}>완료</Text>
              </Pressable>
            ) : (
              <>
                <Pressable style={styles.secondary} onPress={done}>
                  <Text style={styles.secondaryText}>나중에 할게요</Text>
                </Pressable>
                <Text style={styles.later}>메뉴 → 가족 관리에서 언제든 등록할 수 있어요.</Text>
              </>
            )}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function StepRow({
  icon,
  title,
  desc,
  done,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
  done: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={[styles.rowIcon, done && { backgroundColor: C.okSoft }]}>
        <Ionicons name={done ? 'checkmark' : icon} size={24} color={done ? C.ok : C.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowDesc} numberOfLines={1}>
          {desc}
        </Text>
      </View>
      <Text style={[styles.rowState, { color: done ? C.ok : C.accent }]}>{done ? '완료' : '하기'}</Text>
      <Ionicons name="chevron-forward" size={20} color={C.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  content: { flexGrow: 1, paddingHorizontal: 24, gap: 16 },

  dots: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  dot: { width: 24, height: 5, borderRadius: 3, backgroundColor: C.line },
  dotOn: { backgroundColor: C.accent },

  title: { fontSize: 26, lineHeight: 35, fontWeight: '700', color: C.text },
  desc: { fontSize: 15, lineHeight: 22, color: C.muted },

  card: { backgroundColor: C.card, borderRadius: 22, padding: 20, gap: 10, marginTop: 8 },
  label: { fontSize: 14, fontWeight: '600', color: C.muted },
  input: {
    borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 17, color: C.text, marginBottom: 6,
  },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  rowIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 16, fontWeight: '600', color: C.text },
  rowDesc: { fontSize: 13, color: C.muted },
  rowState: { fontSize: 14, fontWeight: '600' },
  divider: { height: 1, backgroundColor: C.line },

  notice: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 19, color: C.muted },

  spacer: { flex: 1, minHeight: 24 },
  primary: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 17, alignItems: 'center' },
  primaryOff: { opacity: 0.4 },
  primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  secondary: { backgroundColor: C.card, borderRadius: 16, paddingVertical: 17, alignItems: 'center' },
  secondaryText: { color: C.text, fontSize: 17, fontWeight: '600' },
  later: { textAlign: 'center', fontSize: 13, color: C.muted },
});
