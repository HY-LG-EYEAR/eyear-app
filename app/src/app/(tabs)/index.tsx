import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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

import { DeviceGrid } from '@/components/device-card';
import { Gate } from '@/components/ui';
import { useResource } from '@/hooks/use-resource';
import { api, errorMessage } from '@/lib/api';
import type { Device, EnergyReport, Routine, RoutineRunResult } from '@/lib/types';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

/** ThinQ 스타일 색 */
const C = {
  card: '#FFFFFF',
  text: '#111827',
  muted: '#6B7280',
  line: '#E5E7EB',
  accent: '#4F5FE8',
  accentSoft: '#DCDFFB',
};

type IconName = keyof typeof Ionicons.glyphMap;
type SheetAction = { label: string; icon: IconName; onPress: () => void };

type HomeData = {
  devices: Device[];
  routines: Routine[];
  energy: EnergyReport;
  unread: number;
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { homeId, homes, currentHome, selectHome, reloadHomes } = useSession();
  const [sheet, setSheet] = useState<'home' | 'add' | 'more' | null>(null);
  const [runningId, setRunningId] = useState<number | null>(null);
  const soon = () => toast('준비 중인 기능이에요.');

  // ── 데이터 불러오기 (기존 그대로) ──
  const load = useCallback(async (): Promise<HomeData> => {
    const [devices, routines, energy, count] = await Promise.all([
      api<Device[]>(`/homes/${homeId}/devices`),
      api<Routine[]>(`/homes/${homeId}/routines`),
      api<EnergyReport>(`/homes/${homeId}/energy?days=1`),
      api<{ count: number }>('/notifications/unread-count'),
    ]);
    return { devices, routines, energy, unread: count.count };
  }, [homeId]);
  const { data, error, refresh, refreshing, pullToRefresh } = useResource(load);

  // ── 루틴 실행 (기존 그대로) ──
  async function run(routine: Routine) {
    setRunningId(routine.id);
    try {
      const result = await api<RoutineRunResult>(`/routines/${routine.id}/run`, { method: 'POST' });
      toast(
        result.failures.length
          ? `${result.succeeded}개 성공, ${result.failures.length}개 실패: ${result.failures[0]}`
          : `${result.succeeded}개 기기에 적용했습니다.`,
      );
    } catch (e) {
      toast(errorMessage(e));
    }
    await refresh();
    setRunningId(null);
  }

  // ── 집 이름 바꾸기 ──
  async function renameHome(name: string) {
    if (!homeId) return;
    await api(`/homes/${homeId}`, { method: 'PUT', body: { name } });
    await reloadHomes();
    toast('집 이름을 바꿨어요.');
  }

  // ── + 팝업, ⋮ 팝업 항목 ──
  const addActions: SheetAction[] = [
    { label: '제품 추가', icon: 'add-circle-outline', onPress: () => router.push('/devices/new') },
    { label: '우리 단지 연결', icon: 'business-outline', onPress: () => router.push('/apartments') },
    { label: '방 만들기', icon: 'cube-outline', onPress: () => router.push('/homes') },
  ];
  const moreActions: SheetAction[] = [
    { label: '방 설정', icon: 'settings-outline', onPress: () => router.push('/homes') },
    { label: '루틴 관리', icon: 'sync-outline', onPress: () => router.push('/routines') },
  ];

  return (
    <View style={styles.root}>
      {/* 배경 그라데이션 (스크롤해도 고정) */}
            {/* ① 바탕: 위 밝은 하늘 → 선명한 하늘 → 연한 하늘 → 청록 */}
      <LinearGradient
        colors={['#D0E0F1', '#C9DEF2', '#D5E8F0', '#C8E7E2']}
        locations={[0, 0.35, 0.7, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.3, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* ② 오른쪽 위에서 비스듬히 들어오는 하얀 빛 */}
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']}
        locations={[0.15, 0.5, 0.85]}
        start={{ x: 0, y: 0.15 }}
        end={{ x: 1, y: 0.6 }}
        style={StyleSheet.absoluteFill}
      />{/* ③ 오른쪽 위 모서리의 하얀 빛 */}

      <LinearGradient
        colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.4)', 'rgba(255,255,255,0)']}
        locations={[0, 0.35, 1]}
        start={{ x: 1, y: 0 }}        // 오른쪽 위 모서리에서
        end={{ x: 0.2, y: 0.55 }}     // 왼쪽 아래 방향으로 퍼지다 사라짐
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pullToRefresh} />}>
        {/* ── 상단바: 집 이름 ⌄ / + / 🔔 / ⋮ ── */}
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`집 선택, 현재 ${currentHome?.name ?? ''}`}
            onPress={() => setSheet('home')}
            style={styles.homePicker}>
            <Text numberOfLines={1} style={styles.homeName}>
              {currentHome?.name ?? '홈'}
            </Text>
            <Ionicons name="chevron-down" size={24} color={C.text} />
          </Pressable>
          <View style={styles.headerIcons}>
            <Pressable hitSlop={8} accessibilityLabel="추가" onPress={() => setSheet('add')}>
              <Ionicons name="add" size={34} color="#4B5563" />
            </Pressable>
            <Pressable hitSlop={8} accessibilityLabel="알림" onPress={() => router.push('/notifications')}>
              <Ionicons name="notifications" size={26} color="#4B5563" />
              {data?.unread ? <View style={styles.badge} /> : null}
            </Pressable>
            <Pressable hitSlop={8} accessibilityLabel="더보기" onPress={() => setSheet('more')}>
              <Ionicons name="ellipsis-vertical" size={24} color="#4B5563" />
            </Pressable>
          </View>
        </View>

        <Gate data={data} error={error} onRetry={refresh}>
          {({ devices, routines, energy }) => {
            const favorites = devices.filter((d) => d.favorite);
            const activeCount = devices.filter((d) => d.active).length;
            return (
              <>
                {/* ── 안내 카드 ── */}
                <View style={styles.infoCard}>
                  <View style={styles.infoIcon}>
                    <Ionicons name="radio-outline" size={34} color={C.accent} />
                  </View>
                  <View style={styles.infoBody}>
                    <Text style={styles.infoText}>
                      {devices.length
                        ? `작동 중인 기기 ${activeCount}/${devices.length}대,\n오늘 ${energy.todayKwh.toFixed(2)}kWh를 사용했어요.`
                        : 'EYEAR와 함께하는 스마트 홈,\n제품을 연결해 새로운 일상을 만나보세요.'}
                    </Text>
                    <Pressable
                      style={styles.pill}
                      onPress={() => (devices.length ? router.navigate('/care') : router.push('/devices/new'))}>
                      <Text style={styles.pillText}>{devices.length ? '리포트 보기' : '더 알아보기'}</Text>
                    </Pressable>
                  </View>
                </View>

                {/* ── 즐겨 찾는 제품 ── */}
                <SectionHeader title="즐겨 찾는 제품" />
                {favorites.length ? (
                  <DeviceGrid devices={favorites} onChanged={refresh} />
                ) : (
                  <View style={styles.dashedBox}>
                    <Text style={styles.dashedText}>
                      {devices.length
                        ? '디바이스 화면에서 별표를 눌러\n즐겨 찾는 제품으로 배치해 보세요.'
                        : '제품을 추가하고 즐겨 찾는 제품으로 배치하면\n홈 화면에서 바로 사용할 수 있어요.'}
                    </Text>
                    <Pressable
                      style={styles.addPill}
                      onPress={() => (devices.length ? router.navigate('/devices') : router.push('/devices/new'))}>
                      <Ionicons name="add-circle" size={26} color={C.accent} />
                      <Text style={styles.addPillText}>{devices.length ? '디바이스 보기' : '제품 추가'}</Text>
                    </Pressable>
                  </View>
                )}

                {/* ── 스마트 루틴 (가로 스크롤 칩) ── */}
                <SectionHeader title="스마트 루틴" onPress={() => router.push('/routines')} />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.chipStrip}
                  contentContainerStyle={styles.chipStripContent}>
                  {routines.length ? (
                    routines.map((r) => {
                      const disabled = runningId === r.id || r.actions.length === 0;
                      return (
                        <Pressable
                          key={r.id}
                          disabled={disabled}
                          onPress={() => run(r)}
                          style={[styles.chip, disabled && styles.chipDisabled]}>
                          <Ionicons name="time" size={26} color="#F59E0B" />
                          <Text numberOfLines={1} style={styles.chipText}>{r.name}</Text>
                        </Pressable>
                      );
                    })
                  ) : (
                    <Pressable style={styles.chip} onPress={() => router.push('/routines/new')}>
                      <Ionicons name="time" size={26} color="#F59E0B" />
                      <Text style={styles.chipText}>루틴 만들기</Text>
                    </Pressable>
                  )}
                </ScrollView>

                {/* ── EYEAR 활용하기 ── */}
                <SectionHeader title="EYEAR 활용하기" onPress={soon} />
                <Pressable style={styles.useCard} onPress={soon}>
                  <Ionicons name="radio" size={56} color={C.accent} />
                  <Text style={styles.useTitle}>레이더 센서로 더 똑똑하게</Text>
                  <Text style={styles.useText}>
                    방 안의 움직임을 감지해서{'\n'}가전을 알아서 켜고 꺼요.
                  </Text>
                </Pressable>
              </>
            );
          }}
        </Gate>
      </ScrollView>

      <HomePicker
        open={sheet === 'home'}
        onClose={() => setSheet(null)}
        homes={homes}
        selectedId={homeId}
        onSelect={(id) => {
          selectHome(id);
          setSheet(null);
        }}
        onRename={renameHome}
      />
      <ActionSheet visible={sheet === 'add'} onClose={() => setSheet(null)} actions={addActions} />
      <ActionSheet visible={sheet === 'more'} onClose={() => setSheet(null)} actions={moreActions} />
    </View>
  );
}

/** 굵은 섹션 제목 (+ 오른쪽 화살표) */
function SectionHeader({ title, onPress }: { title: string; onPress?: () => void }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onPress ? <Ionicons name="chevron-forward" size={26} color={C.text} /> : null}
    </Pressable>
  );
}

/** 아래에서 올라오는 선택 팝업 (+, ⋮ 공용) */
function ActionSheet({ visible, onClose, actions }: { visible: boolean; onClose: () => void; actions: SheetAction[] }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Pressable onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          {actions.map((a) => (
            <Pressable
              key={a.label}
              style={styles.sheetRow}
              onPress={() => {
                onClose();
                a.onPress();
              }}>
              <Ionicons name={a.icon} size={26} color={C.text} />
              <Text style={styles.sheetRowText}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

type HomePickerProps = {
  open: boolean;
  onClose: () => void;
  homes: { id: number; name: string }[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  /** 선택된 집 이름 바꾸기. 실패하면 에러를 던진다 */
  onRename: (name: string) => Promise<void>;
};

/** 집 선택 팝업 + 집 이름 바꾸기 (같은 팝업 안에서 화면만 바꿈: 아이폰은 팝업 두 개를 겹쳐 띄우지 못함) */
function HomePicker({ open, onClose, homes, selectedId, onSelect, onRename }: HomePickerProps) {
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = homes.find((h) => h.id === selectedId);

  // 팝업이 닫히면 이름 바꾸기 화면도 처음 상태로
  useEffect(() => {
    if (!open) {
      setEditing(false);
      setError(null);
    }
  }, [open]);

  function startEdit() {
    setDraft(current?.name ?? '');
    setError(null);
    setEditing(true);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await onRename(draft.trim());
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const canSave = !!draft.trim() && draft.trim() !== current?.name && !saving;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetRoot}>
        <Pressable accessibilityLabel="닫기" onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          {editing ? (
            <>
              <Text style={styles.sheetTitle}>집 이름 바꾸기</Text>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                autoFocus
                maxLength={20}
                placeholder="예: 우리 집"
                returnKeyType="done"
                onSubmitEditing={() => canSave && save()}
                style={styles.nameInput}
              />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              <View style={styles.editButtons}>
                <Pressable style={[styles.sheetButton, { flex: 1 }]} onPress={() => setEditing(false)}>
                  <Text style={styles.sheetButtonText}>취소</Text>
                </Pressable>
                <Pressable
                  disabled={!canSave}
                  style={[styles.sheetButton, styles.saveButton, { flex: 1 }, !canSave && { opacity: 0.35 }]}
                  onPress={save}>
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.sheetButtonText, { color: '#FFFFFF' }]}>저장</Text>
                  )}
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.sheetTitle}>집 선택</Text>
              {homes.map((home) => {
                const selected = home.id === selectedId;
                return (
                  <Pressable key={home.id} onPress={() => onSelect(home.id)} style={styles.sheetRow}>
                    <Text style={[styles.sheetRowText, { flex: 1, color: selected ? C.accent : C.text }]}>
                      {home.name}
                    </Text>
                    {selected ? (
                      <>
                        <Pressable
                          hitSlop={10}
                          accessibilityLabel="집 이름 바꾸기"
                          onPress={startEdit}
                          style={styles.editIcon}>
                          <Ionicons name="pencil" size={20} color={C.muted} />
                        </Pressable>
                        <Ionicons name="checkmark" size={24} color={C.accent} />
                      </>
                    ) : null}
                  </Pressable>
                );
              })}
              <Pressable
                style={styles.sheetButton}
                onPress={() => {
                  onClose();
                  router.push('/homes');
                }}>
                <Text style={styles.sheetButtonText}>집과 공간 관리</Text>
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { backgroundColor: 'transparent' },
  content: { paddingHorizontal: 20, paddingBottom: 140 },

  // 상단바
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginBottom: 16 },
  homePicker: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  homeName: { fontSize: 22, fontWeight: '700', color: C.text, flexShrink: 1 },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  badge: { position: 'absolute', top: 0, right: 0, width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444' },

  // 안내 카드
  infoCard: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: C.card, borderRadius: 26, padding: 22 },
  infoIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#EEF0FD', alignItems: 'center', justifyContent: 'center' },
  infoBody: { flex: 1, gap: 14 },
  infoText: { fontSize: 16, lineHeight: 23, color: C.text },
  pill: { alignSelf: 'flex-start', backgroundColor: C.accentSoft, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18 },
  pillText: { fontSize: 15, color: C.accent, fontWeight: '500' },

  // 섹션 제목
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, marginBottom: 12 },
  sectionTitle: { fontSize: 19, fontWeight: '700', color: C.text },

  // 즐겨 찾는 제품 (빈 상태)
  dashedBox: {
    borderWidth: 1.2, borderStyle: 'dashed', borderColor: '#B8C0CC', borderRadius: 26,
    paddingVertical: 20, paddingHorizontal: 16, alignItems: 'center', gap: 12,
  },
  dashedText: { fontSize: 14, lineHeight: 21, color: C.muted, textAlign: 'center' },
  addPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card,
    borderRadius: 999, paddingVertical: 8, paddingHorizontal: 20,
  },
  addPillText: { fontSize: 16, color: C.accent },

  // 루틴 칩
  chipStrip: { marginHorizontal: -20, flexGrow: 0 },
  chipStripContent: { paddingHorizontal: 20, gap: 12 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card,
    borderRadius: 26, paddingVertical: 16, paddingHorizontal: 20, maxWidth: 240,
  },
  chipDisabled: { opacity: 0.5 },
  chipText: { fontSize: 17, color: C.text, flexShrink: 1 },

  // 활용하기
  useCard: { backgroundColor: C.card, borderRadius: 26, paddingVertical: 28, alignItems: 'center', gap: 8 },
  useTitle: { fontSize: 17, fontWeight: '700', color: C.text, marginTop: 6 },
  useText: { fontSize: 14, lineHeight: 21, color: C.muted, textAlign: 'center' },

  // 팝업
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 20, paddingHorizontal: 24, gap: 4 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: C.text, marginBottom: 8 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56 },
  sheetRowText: { fontSize: 17, color: C.text },
  sheetButton: { marginTop: 8, backgroundColor: '#F3F4F6', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  sheetButtonText: { fontSize: 16, fontWeight: '600', color: C.text },
  editIcon: { padding: 6 },
  nameInput: {
    borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14,
    fontSize: 17, color: C.text,
  },
  errorText: { fontSize: 14, color: '#DC2626', marginTop: 4 },
  editButtons: { flexDirection: 'row', gap: 10 },
  saveButton: { backgroundColor: C.accent },
});