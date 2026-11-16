// 앱 전역 상태: 로그인 사용자, 집 목록, 현재 집, 기기 카탈로그
import { api, storage } from './api.js';

const HOME_KEY = 'eyear.homeId';

export const state = { user: null, homes: [], homeId: null, catalog: [] };

export async function loadSession() {
    const [user, homes, catalog] = await Promise.all([api('/me'), api('/homes'), api('/device-types')]);
    state.user = user;
    state.catalog = catalog;
    setHomes(homes);
}

export function setHomes(homes) {
    state.homes = homes;
    const saved = Number(storage.read(HOME_KEY));
    state.homeId = homes.some((h) => h.id === saved) ? saved : homes[0]?.id ?? null;
}

export function selectHome(id) {
    state.homeId = id;
    storage.write(HOME_KEY, String(id));
}

export function clearSession() {
    state.user = null;
    state.homes = [];
    state.homeId = null;
}

export const typeOf = (type) => state.catalog.find((t) => t.type === type);

const capOf = (device, key) => typeOf(device.type)?.capabilities.find((c) => c.key === key);

/** 카드의 빠른 켜기/끄기에 쓸 항목. 냉장고처럼 켜고 끄는 기능이 없으면 null이다. */
export const quickToggleKey = (device) => ['power', 'running'].find((key) => capOf(device, key)) ?? null;

export function formatValue(cap, value) {
    if (cap.kind === 'SELECT') return cap.options.find((o) => o.value === value)?.label ?? value;
    return `${value}${cap.unit ?? ''}`;
}

/** 기기 상태를 한 줄로 요약한다. */
export function deviceStatus(device) {
    const s = device.state;
    if (!device.online) return '연결 끊김';
    if (capOf(device, 'power') && !s.power) return '꺼짐';
    if (capOf(device, 'remainingMinutes')) {
        return s.running ? `작동 중 · ${s.remainingMinutes}분 남음` : '대기 중';
    }
    if (capOf(device, 'battery')) return `${s.running ? '청소 중' : '대기 중'} · 배터리 ${s.battery}%`;
    const caps = typeOf(device.type)?.capabilities ?? [];
    const select = caps.find((c) => c.kind === 'SELECT');
    const range = caps.find((c) => c.kind === 'RANGE');
    const parts = [];
    if (select) parts.push(formatValue(select, s[select.key]));
    if (range) parts.push(select ? formatValue(range, s[range.key]) : `${range.label} ${formatValue(range, s[range.key])}`);
    return parts.join(' · ') || '켜짐';
}
