import type { Capability, Device, DeviceType, Routine, StateValue } from '@/lib/types';

export const DAY_LABELS: Record<string, string> = {
  MONDAY: '월',
  TUESDAY: '화',
  WEDNESDAY: '수',
  THURSDAY: '목',
  FRIDAY: '금',
  SATURDAY: '토',
  SUNDAY: '일',
};
export const ALL_DAYS = Object.keys(DAY_LABELS);

export function formatValue(cap: Capability, value: StateValue | undefined) {
  if (cap.kind === 'SELECT') {
    return cap.options?.find((o) => o.value === value)?.label ?? String(value ?? '');
  }
  return `${value ?? ''}${cap.unit ?? ''}`;
}

/** 카드의 빠른 켜기/끄기에 쓸 항목. 냉장고처럼 켜고 끄는 기능이 없으면 null이다. */
export function quickToggleKey(device: Device, type: DeviceType | undefined) {
  return ['power', 'running'].find((key) => type?.capabilities.some((c) => c.key === key)) ?? null;
}

/** 기기 상태를 한 줄로 요약한다. */
export function deviceStatus(device: Device, type: DeviceType | undefined) {
  const s = device.state;
  const caps = type?.capabilities ?? [];
  const has = (key: string) => caps.some((c) => c.key === key);
  if (!device.online) return '연결 끊김';
  if (has('power') && !s.power) return '꺼짐';
  if (has('remainingMinutes')) {
    return s.running ? `작동 중 · ${s.remainingMinutes}분 남음` : '대기 중';
  }
  if (has('battery')) return `${s.running ? '청소 중' : '대기 중'} · 배터리 ${s.battery}%`;
  const select = caps.find((c) => c.kind === 'SELECT');
  const range = caps.find((c) => c.kind === 'RANGE');
  const parts: string[] = [];
  if (select) parts.push(formatValue(select, s[select.key]));
  if (range) {
    const value = formatValue(range, s[range.key]);
    parts.push(select ? value : `${range.label} ${value}`);
  }
  return parts.join(' · ') || '켜짐';
}

export function routineTriggerText(routine: Routine) {
  if (routine.trigger !== 'TIME') return '직접 실행';
  const { days } = routine;
  const weekdays = ALL_DAYS.slice(0, 5);
  let label: string;
  if (days.length === 7) label = '매일';
  else if (days.length === 5 && weekdays.every((d) => days.includes(d))) label = '평일';
  else if (days.length === 2 && days.includes('SATURDAY') && days.includes('SUNDAY')) label = '주말';
  else label = ALL_DAYS.filter((d) => days.includes(d)).map((d) => DAY_LABELS[d]).join('·');
  return `${label} ${routine.time}`;
}

export function shortDate(iso: string) {
  const [, month, day] = iso.split('-');
  return `${Number(month)}/${Number(day)}`;
}

/** 축 최댓값을 1, 2, 5 × 10ⁿ 단위로 올린다. */
export function niceMax(value: number) {
  if (value <= 0) return 1;
  const base = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 5, 10].find((n) => n * base >= value) ?? 10) * base;
}

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${minutes}`;
}
