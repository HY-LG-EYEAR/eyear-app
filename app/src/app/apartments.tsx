import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, errorMessage } from '@/lib/api';
import { useToast } from '@/providers/toast';

type Region = { code: string; name: string };
type Apartment = { code: string; name: string; address: string };

const C = { bg: '#EFF1F5', card: '#FFFFFF', text: '#111827', muted: '#6B7280', line: '#E5E7EB', accent: '#4F5FE8' };

export default function ApartmentsScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();

  const [sidos, setSidos] = useState<Region[]>([]);
  const [sido, setSido] = useState<Region | null>(null);
  const [sigungus, setSigungus] = useState<Region[]>([]);
  const [sigungu, setSigungu] = useState<Region | null>(null);
  const [picker, setPicker] = useState<'sido' | 'sigungu' | null>(null);

  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Apartment[]>([]);
  const [loadingRegions, setLoadingRegions] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);

  // ① 시도 목록 (처음 한 번). 기본은 서울
  useEffect(() => {
    api<Region[]>('/apartments/sidos')
      .then((list) => {
        setSidos(list);
        setSido(list.find((s) => s.code === '11') ?? list[0] ?? null);
      })
      .catch((e) => toast(errorMessage(e)));
  }, [toast]);

  // ② 시도가 바뀌면 시군구 목록 (처음 고른 시도는 서버가 데이터를 받아오느라 몇 초 걸릴 수 있음)
  useEffect(() => {
    if (!sido) return;
    setSigungu(null);
    setSigungus([]);
    setItems([]);
    setLoadingRegions(true);
    api<Region[]>(`/apartments/sigungus?sidoCode=${sido.code}`)
      .then((list) => {
        setSigungus(list);
        setPicker('sigungu');                       // 바로 시군구 고르게 열어줌
      })
      .catch((e) => toast(errorMessage(e)))
      .finally(() => setLoadingRegions(false));
  }, [sido, toast]);

  // ③ 시군구나 검색어가 바뀌면 단지 검색
  useEffect(() => {
    if (!sido || !sigungu) return;
    const timer = setTimeout(async () => {
      setLoadingItems(true);
      try {
        const q = query.trim() ? `&q=${encodeURIComponent(query.trim())}` : '';
        setItems(await api<Apartment[]>(`/apartments?sidoCode=${sido.code}&sigunguCode=${sigungu.code}${q}`));
      } catch (e) {
        toast(errorMessage(e));
      } finally {
        setLoadingItems(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [sido, sigungu, query, toast]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <Pressable hitSlop={12} onPress={() => router.back()} style={styles.back}>
        <Ionicons name="arrow-back" size={26} color="#4B5563" />
      </Pressable>
      <Text style={styles.title}>우리 단지를 선택해주세요.</Text>

      {/* 시도 ⌄  시군구 ⌄ */}
      <View style={styles.selectors}>
        <Selector label={sido?.name ?? '시도 선택'} onPress={() => setPicker('sido')} />
        <Selector
          label={loadingRegions ? '불러오는 중…' : sigungu?.name ?? '시군구 선택'}
          disabled={!sido || loadingRegions}
          onPress={() => setPicker('sigungu')}
        />
      </View>

      {/* 검색창 */}
      <View style={[styles.search, !sigungu && { opacity: 0.5 }]}>
        <Ionicons name="search" size={20} color={C.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          editable={!!sigungu}
          placeholder="단지명 검색"
          placeholderTextColor="#9CA3AF"
          style={styles.searchInput}
          returnKeyType="search"
        />
      </View>

      {/* 목록 */}
      {!sigungu ? (
        <Text style={styles.empty}>시도와 시군구를 먼저 선택해주세요.</Text>
      ) : loadingItems ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(a) => a.code}
          contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
          ListEmptyComponent={<Text style={styles.empty}>검색 결과가 없어요.</Text>}
          renderItem={({ item, index }) => (
            <Pressable
              onPress={() => router.push({ pathname: '/floorplan', params: { name: item.name, address: item.address } })}
              style={[styles.row, index === 0 && styles.rowFirst, index === items.length - 1 && styles.rowLast]}>
              <Ionicons name="business" size={26} color={C.accent} />
              <View style={[styles.rowBody, index < items.length - 1 && styles.rowDivider]}>
                <Text style={styles.rowName}>{item.name}</Text>
                <Text style={styles.rowAddr}>{item.address}</Text>
              </View>
            </Pressable>
          )}
        />
      )}

      <RegionPicker
        title="시도 선택"
        open={picker === 'sido'}
        regions={sidos}
        selected={sido?.code}
        onClose={() => setPicker(null)}
        onSelect={(r) => {
          setPicker(null);
          if (r.code !== sido?.code) setSido(r);
        }}
      />
      <RegionPicker
        title="시군구 선택"
        open={picker === 'sigungu'}
        regions={sigungus}
        selected={sigungu?.code}
        onClose={() => setPicker(null)}
        onSelect={(r) => {
          setPicker(null);
          setQuery('');
          setSigungu(r);
        }}
      />
    </View>
  );
}

function Selector({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[styles.selector, disabled && { opacity: 0.5 }]}>
      <Text numberOfLines={1} style={styles.selectorText}>{label}</Text>
      <Ionicons name="chevron-down" size={18} color={C.text} />
    </Pressable>
  );
}

type PickerProps = {
  title: string;
  open: boolean;
  regions: Region[];
  selected?: string;
  onClose: () => void;
  onSelect: (r: Region) => void;
};

/** 아래에서 올라오는 지역 목록 */
function RegionPicker({ title, open, regions, selected, onClose, onSelect }: PickerProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Pressable onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>{title}</Text>
          <FlatList
            data={regions}
            keyExtractor={(r) => r.code}
            renderItem={({ item }) => {
              const on = item.code === selected;
              return (
                <Pressable onPress={() => onSelect(item)} style={styles.sheetRow}>
                  <Text style={[styles.sheetRowText, on && { color: C.accent, fontWeight: '600' }]}>{item.name}</Text>
                  {on ? <Ionicons name="checkmark" size={22} color={C.accent} /> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 20 },
  back: { alignSelf: 'flex-start', paddingVertical: 8 },
  title: { fontSize: 24, fontWeight: '800', color: C.text, marginTop: 16, marginBottom: 20 },

  selectors: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  selector: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 16, height: 52,
  },
  selectorText: { flex: 1, fontSize: 16, color: C.text },

  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 16, height: 52, marginBottom: 14 },
  searchInput: { flex: 1, fontSize: 16, color: C.text },
  empty: { textAlign: 'center', color: C.muted, marginTop: 40 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: C.card, paddingHorizontal: 20 },
  rowFirst: { borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  rowLast: { borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  rowBody: { flex: 1, paddingVertical: 16, gap: 3 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  rowName: { fontSize: 17, color: C.text },
  rowAddr: { fontSize: 13, color: C.muted },

  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { maxHeight: '70%', backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24 },
  handle: { alignSelf: 'center', width: 48, height: 5, borderRadius: 3, backgroundColor: '#CBD2DD', marginTop: 10, marginBottom: 16 },
  sheetTitle: { fontSize: 22, fontWeight: '800', color: C.text, marginBottom: 12 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52 },
  sheetRowText: { fontSize: 17, color: C.text },
});