import type { MaterialCommunityIcons } from '@expo/vector-icons';

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * 배치도 이미지(assets/images/floorplan.png)의 크기와 격자 정보.
 * 이미지 전체는 1720 × 2040px이고, 집 안쪽은 (60, 60)부터 1600 × 1920px이다.
 * 한 칸 = 80px 정사각형, 가로 20칸 × 세로 24칸. 모든 벽이 격자선 위에 있다.
 */
export const PLAN = {
  imageWidth: 1720,
  imageHeight: 2040,
  left: 60,
  top: 60,
  width: 1600,
  height: 1920,
  cols: 20,
  rows: 24,
} as const;

export type FurnitureKind =
  | 'bed'
  | 'sofa'
  | 'tv'
  | 'wallAircon'
  | 'standAircon'
  | 'washer'
  | 'fridge'
  | 'light'
  | 'table'
  | 'robotVacuum'
  | 'radar';

/** 배치도에 놓인 가구 하나. col/row는 왼쪽 위 칸, w/h는 차지하는 칸 수 */
export type PlacedItem = {
  id: string;
  kind: FurnitureKind;
  col: number;
  row: number;
  w: number;
  h: number;
};

type FurnitureInfo = {
  label: string;
  icon: IconName;
  w: number; // 새로 놓을 때 기본 칸 수
  h: number;
  color: string;
  border: string;
  iconColor: string;
};

/** 가구 서랍에 나오는 종류 (순서대로 표시) */
export const FURNITURE: Record<FurnitureKind, FurnitureInfo> = {
  bed: { label: '침대', icon: 'bed', w: 3, h: 2, color: '#E8ECFB', border: '#B8C1F2', iconColor: '#4F5FE8' },
  sofa: { label: '소파', icon: 'sofa', w: 2, h: 5, color: '#EFE8DA', border: '#CDBFA6', iconColor: '#8B7355' },
  tv: { label: 'TV', icon: 'television', w: 1, h: 4, color: '#E5E7EB', border: '#9CA3AF', iconColor: '#1F2937' },
  wallAircon: { label: '벽걸이 에어컨', icon: 'air-conditioner', w: 3, h: 1, color: '#E6F2FB', border: '#9CC7E8', iconColor: '#2B7BB9' },
  standAircon: { label: '스탠드 에어컨', icon: 'air-conditioner', w: 2, h: 2, color: '#E6F2FB', border: '#9CC7E8', iconColor: '#2B7BB9' },
  washer: { label: '세탁기', icon: 'washing-machine', w: 2, h: 2, color: '#EEF1F6', border: '#A9B4C4', iconColor: '#475569' },
  fridge: { label: '냉장고', icon: 'fridge-outline', w: 2, h: 2, color: '#EEF1F6', border: '#A9B4C4', iconColor: '#475569' },
  light: { label: '조명', icon: 'lightbulb-outline', w: 1, h: 1, color: '#FFF6D9', border: '#F2D27A', iconColor: '#B7791F' },
  table: { label: '테이블', icon: 'table-furniture', w: 2, h: 2, color: '#F1ECE4', border: '#CDBFA6', iconColor: '#8B7355' },
  robotVacuum: { label: '로봇청소기', icon: 'robot-vacuum', w: 1, h: 1, color: '#F1F5F9', border: '#94A3B8', iconColor: '#334155' },
  radar: { label: 'EYEAR 센서', icon: 'radar', w: 1, h: 1, color: '#E8ECFB', border: '#4F5FE8', iconColor: '#4F5FE8' },
};

/** 처음 열었을 때 깔려 있는 가구 (손그림 배치 기준) */
export const DEFAULT_ITEMS: PlacedItem[] = [
  { id: 'default-bed', kind: 'bed', col: 17, row: 2, w: 3, h: 2 },
  { id: 'default-washer', kind: 'washer', col: 18, row: 0, w: 2, h: 2 },
  { id: 'default-wall-aircon', kind: 'wallAircon', col: 16, row: 6, w: 3, h: 1 },
  { id: 'default-sofa', kind: 'sofa', col: 0, row: 13, w: 2, h: 5 },
  { id: 'default-tv', kind: 'tv', col: 10, row: 13, w: 1, h: 5 },
  { id: 'default-stand-aircon', kind: 'standAircon', col: 9, row: 19, w: 2, h: 2 },
];
