// World Model(이효창, eyear-worldmodel/sim/js/home.js) 방 크기와 우리 배치도 칸을 연결하는 파일.
// 사람 위치는 "그 방 안에서 몇 % 지점인지"로 바꿔서 우리 배치도의 같은 방에 찍는다.
// 그래서 반올림 차이가 있어도 항상 맞는 방 안에 찍힌다.

export type RoomId = 'room1' | 'room2' | 'living' | 'laundry';

// World Model 방 크기 (미터). home.js의 rect를 가로·세로 길이로 바꾼 값
const WM_ROOM_SIZE: Record<RoomId, { w: number; h: number }> = {
  room1: { w: 4.2, h: 3.4 },    // rect [9.1, 1.5, 13.3, 4.9]
  room2: { w: 6.2, h: 4.95 },   // rect [0, 0, 6.2, 4.95]
  living: { w: 7.1, h: 9.1 },   // rect [0, 4.95, 7.1, 14.05]
  laundry: { w: 4.2, h: 1.5 },  // rect [9.1, 0, 13.3, 1.5]
};

// 우리 배치도(20 × 24칸)에서 각 방이 차지하는 칸
export const ROOM_CELLS: Record<RoomId, { col: number; row: number; cols: number; rows: number; name: string }> = {
  room1: { col: 14, row: 2, cols: 6, rows: 5, name: '방1' },
  room2: { col: 0, row: 0, cols: 9, rows: 8, name: '방2' },
  living: { col: 0, row: 8, cols: 11, rows: 13, name: '거실' },
  laundry: { col: 14, row: 0, cols: 6, rows: 2, name: '세탁실' },
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function isRoomId(id: string | null | undefined): id is RoomId {
  return !!id && id in ROOM_CELLS;
}

/** room1 → 방1. 모르는 방이면 그대로 */
export function roomName(id: string | null | undefined) {
  if (!id) return '';
  return isRoomId(id) ? ROOM_CELLS[id].name : id;
}

// 방 좌표(미터, 방 왼쪽 아래가 원점, y는 위쪽) → 우리 배치도 칸 위치(소수점 있음)
// position이 없으면(레이더 위치 모름) 방 가운데를 돌려주고 exact: false
export function roomPosToCell(roomId: RoomId, pos: { x: number; y: number } | null) {
  const cells = ROOM_CELLS[roomId];
  if (!pos) {
    return { col: cells.col + cells.cols / 2, row: cells.row + cells.rows / 2, exact: false };
  }
  const size = WM_ROOM_SIZE[roomId];
  const fx = clamp(pos.x / size.w, 0.05, 0.95);       // 왼쪽에서 몇 %
  const fy = clamp(1 - pos.y / size.h, 0.05, 0.95);   // 위에서 몇 % (y가 위쪽이라 뒤집음)
  return { col: cells.col + fx * cells.cols, row: cells.row + fy * cells.rows, exact: true };
}

export const POSTURE_LABEL: Record<string, string> = {
  STANDING: '서 있음',
  SITTING: '앉아 있음',
  LYING: '누워 있음',
  WALKING: '걷는 중',
  UNKNOWN: '자세 모름',
};
