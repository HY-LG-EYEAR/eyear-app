// HTML 템플릿, 아이콘, 공용 UI 조각
import { api } from './api.js';
import { deviceStatus, quickToggleKey } from './state.js';

class SafeHtml {
    constructor(value) { this.value = value; }
    toString() { return this.value; }
}

const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function encode(value) {
    if (value == null || value === false || value === true) return '';
    if (Array.isArray(value)) return value.map(encode).join('');
    if (value instanceof SafeHtml) return value.value;
    return escapeHtml(String(value));
}

/** 끼워 넣는 값을 자동으로 이스케이프해 기기 이름 등에 의한 XSS를 막는다. */
export const html = (strings, ...values) => new SafeHtml(
    strings.reduce((out, part, i) => out + part + (i < values.length ? encode(values[i]) : ''), ''),
);

const PATHS = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-6h4v6"/>',
    devices: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    routine: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
    chart: '<path d="M4 20h16"/><path d="M7 16v-5"/><path d="M12 16V6"/><path d="M17 16v-8"/>',
    menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    star: '<path d="m12 4 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/>',
    power: '<path d="M12 3v9"/><path d="M6.5 7a8 8 0 1 0 11 0"/>',
    play: '<path d="M7 5v14l12-7z"/>',
    stethoscope: '<path d="M6 3v6a5 5 0 0 0 10 0V3"/><path d="M11 14v2a4 4 0 0 0 8 0v-2"/><circle cx="19" cy="12" r="2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.2 1-1.2 1.8"/><path d="M12 17h.01"/>',
    logout: '<path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4"/><path d="M18 12H9"/>',
    AIR_CONDITIONER: '<rect x="3" y="5" width="18" height="8" rx="2"/><path d="M7 10h10"/><path d="M8 16c0 2-1 3-2 4"/><path d="M12 16v4"/><path d="M16 16c0 2 1 3 2 4"/>',
    AIR_PURIFIER: '<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="9" r="3"/><path d="M9 16h6"/><path d="M9 18.5h6"/>',
    WASHER: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4.5"/><path d="M7 6.5h3"/><path d="M16.5 6.5h.01"/>',
    DRYER: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4.5"/><path d="M10.5 11.5c1 1 -.5 2 .5 3"/><path d="M13 11.5c1 1 -.5 2 .5 3"/><path d="M7 6.5h3"/>',
    REFRIGERATOR: '<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M6 10h12"/><path d="M9 5.5v2"/><path d="M9 13v3"/>',
    DISHWASHER: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16"/><path d="M7 5.5h3"/><path d="M8 12.5h8"/><path d="M8 16.5h8"/>',
    ROBOT_VACUUM: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="9" r="2"/><path d="M6.5 15h11"/>',
    TV: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 20h8"/>',
    LIGHT: '<path d="M9 17h6"/><path d="M10 20.5h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1h6c0-.4.1-.8.5-1.1A6 6 0 0 0 12 3z"/>',
};

export const icon = (name) => new SafeHtml(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name] ?? ''}</svg>`);

export function topbar(title, { back, actions } = {}) {
    return html`<header class="topbar">
        ${back ? html`<a class="icon-btn" href="${back}" aria-label="뒤로">${icon('back')}</a>` : ''}
        <h1>${title}</h1>
        ${actions ?? ''}
    </header>`;
}

/** 내용이 바뀌었을 때만 다시 그려 입력 포커스와 스크롤을 지킨다. */
export function paint(el, content) {
    const next = String(content);
    if (el.dataset.painted === next) return;
    el.innerHTML = next;
    el.dataset.painted = next;
}

let toastTimer;
export function toast(message) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3000);
}

export function hideToast() {
    clearTimeout(toastTimer);
    document.getElementById('toast').hidden = true;
}

export function deviceCard(device) {
    const key = quickToggleKey(device);
    const on = Boolean(device.state[key]);
    return html`<article class="device-card ${device.active ? 'on' : ''} ${device.online ? '' : 'offline'}">
        <a class="device-link" href="#/devices/${device.id}">
            <span class="device-icon">${icon(device.type)}</span>
            <strong>${device.name}</strong>
            <span class="muted">${deviceStatus(device)}</span>
        </a>
        ${key && device.online ? html`<button class="power-btn" type="button" data-quick="${device.id}" data-key="${key}"
            data-next="${String(!on)}" aria-pressed="${String(on)}" aria-label="${device.name} ${on ? '끄기' : '켜기'}">${icon('power')}</button>` : ''}
    </article>`;
}

/** 기기 카드의 전원 버튼 클릭을 처리한다. */
export function bindQuickToggle(el, after) {
    el.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-quick]');
        if (!button) return;
        button.disabled = true;
        try {
            await api(`/devices/${button.dataset.quick}/control`, {
                method: 'POST',
                body: { [button.dataset.key]: button.dataset.next === 'true' },
            });
        } catch (e) {
            toast(e.message);
        }
        await after();
        button.disabled = false;
    });
}

export const DAY_LABELS = {
    MONDAY: '월', TUESDAY: '화', WEDNESDAY: '수', THURSDAY: '목', FRIDAY: '금', SATURDAY: '토', SUNDAY: '일',
};

export function routineTriggerText(routine) {
    if (routine.trigger !== 'TIME') return '직접 실행';
    const days = routine.days;
    const weekdays = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
    let label;
    if (days.length === 7) label = '매일';
    else if (days.length === 5 && weekdays.every((d) => days.includes(d))) label = '평일';
    else if (days.length === 2 && days.includes('SATURDAY') && days.includes('SUNDAY')) label = '주말';
    else label = Object.keys(DAY_LABELS).filter((d) => days.includes(d)).map((d) => DAY_LABELS[d]).join('·');
    return `${label} ${routine.time}`;
}

/** 루틴을 실행하고 결과를 토스트로 알린다. */
export async function runRoutine(id) {
    try {
        const result = await api(`/routines/${id}/run`, { method: 'POST' });
        toast(result.failures.length
            ? `${result.succeeded}개 성공, ${result.failures.length}개 실패: ${result.failures[0]}`
            : `${result.succeeded}개 기기에 적용했습니다.`);
    } catch (e) {
        toast(e.message);
    }
}
