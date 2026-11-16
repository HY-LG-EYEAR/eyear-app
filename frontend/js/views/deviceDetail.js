// 기기 상세: 서버가 준 기능 명세(capabilities)로 제어 화면을 그린다.
import { api } from '../api.js';
import { deviceStatus, formatValue, state, typeOf } from '../state.js';
import { html, icon, paint, toast, topbar } from '../ui.js';

function controlFor(cap, device) {
    const value = device.state[cap.key];
    const needsPower = cap.key !== 'power' && typeOf(device.type).capabilities.some((c) => c.key === 'power');
    const disabled = !device.online || (needsPower && !device.state.power);

    switch (cap.kind) {
        case 'TOGGLE':
            return html`<div class="card control-row">
                <span class="control-label">${cap.label}</span>
                <label class="switch"><input type="checkbox" data-toggle="${cap.key}" aria-label="${cap.label}"
                    ${value ? 'checked' : ''} ${disabled ? 'disabled' : ''}><span></span></label>
            </div>`;
        case 'RANGE':
            return html`<div class="card">
                <div class="control-head"><span class="control-label">${cap.label}</span>
                    <output class="control-value" data-output="${cap.key}">${formatValue(cap, value)}</output></div>
                <input type="range" data-range="${cap.key}" data-unit="${cap.unit ?? ''}" aria-label="${cap.label}"
                    min="${cap.min}" max="${cap.max}" step="${cap.step}" value="${value}" ${disabled ? 'disabled' : ''}>
            </div>`;
        case 'SELECT':
            return html`<div class="card">
                <div class="control-label" style="margin-bottom:8px">${cap.label}</div>
                <div class="chips wrap" role="group" aria-label="${cap.label}">
                    ${cap.options.map((o) => html`<button class="chip" type="button" data-select="${cap.key}" data-value="${o.value}"
                        aria-pressed="${String(o.value === value)}" ${disabled ? 'disabled' : ''}>${o.label}</button>`)}
                </div>
            </div>`;
        default:
            return html`<div class="card control-row">
                <span class="control-label">${cap.label}</span>
                <span class="control-value">${formatValue(cap, value)}</span>
            </div>`;
    }
}

export default async function deviceDetailView(el, [id]) {
    const [initial, energy] = await Promise.all([api(`/devices/${id}`), api(`/devices/${id}/energy?days=7`)]);
    const rooms = await api(`/homes/${initial.homeId}/rooms`);
    let device = initial;
    let dragging = false;
    let sending = false;

    el.innerHTML = String(html`<div id="head"></div><div id="controls" class="stack"></div>
        <h2>사용량</h2>
        <div class="card control-row"><span>최근 7일</span><span class="control-value">${energy.totalKwh.toFixed(2)} kWh</span></div>
        <h2>관리</h2>
        <div class="list">
            <a class="list-item" href="#/diagnosis/${id}">${icon('stethoscope')}<span class="grow">스마트 진단</span>${icon('chevron')}</a>
        </div>
        <form class="card" id="edit-form" style="margin-top:10px">
            <label class="field">기기 이름<input class="input" name="name" value="${device.name}" maxlength="30" required></label>
            <label class="field">공간
                <select class="input" name="roomId">
                    <option value="">미지정</option>
                    ${rooms.map((r) => html`<option value="${r.id}" ${r.id === device.roomId ? 'selected' : ''}>${r.name}</option>`)}
                </select>
            </label>
            <button class="btn block" type="submit">변경 저장</button>
        </form>
        <button class="btn danger block" type="button" id="delete" style="margin-top:10px">기기 삭제</button>`);
    const head = el.querySelector('#head');
    const controls = el.querySelector('#controls');

    function render() {
        const type = typeOf(device.type);
        const needsPower = type.capabilities.some((c) => c.key === 'power') && !device.state.power;
        paint(head, html`${topbar(device.name, {
            back: '#/devices',
            actions: html`<button class="icon-btn ${device.favorite ? 'active' : ''}" type="button" id="favorite"
                aria-pressed="${String(device.favorite)}" aria-label="즐겨찾기">${icon('star')}</button>`,
        })}
        <div class="hero ${device.active ? 'on' : ''}">
            <span class="device-icon">${icon(device.type)}</span>
            <strong>${deviceStatus(device)}</strong>
            <span class="muted">${type.label}${device.roomName ? html` · ${device.roomName}` : ''}</span>
        </div>
        ${device.online ? '' : html`<p class="notice" style="margin-bottom:10px">기기가 연결되어 있지 않아 제어할 수 없습니다.</p>`}
        ${device.online && needsPower ? html`<p class="muted" style="margin-bottom:10px">다른 설정을 바꾸려면 전원을 켜 주세요.</p>` : ''}`);
        paint(controls, type.capabilities.map((cap) => controlFor(cap, device)).join(''));
    }

    async function send(command) {
        sending = true;
        try {
            device = await api(`/devices/${id}/control`, { method: 'POST', body: command });
        } catch (e) {
            toast(e.message);
            // 슬라이더와 스위치가 실패한 값에 머물지 않도록 다시 그리게 한다.
            delete controls.dataset.painted;
        } finally {
            sending = false;
        }
        render();
    }

    async function refresh() {
        if (dragging || sending) return;
        const latest = await api(`/devices/${id}`);
        if (dragging || sending) return;
        device = latest;
        render();
    }

    controls.addEventListener('change', (event) => {
        const { toggle, range } = event.target.dataset;
        if (toggle) send({ [toggle]: event.target.checked });
        if (range) {
            dragging = false;
            send({ [range]: Number(event.target.value) });
        }
    });
    controls.addEventListener('input', (event) => {
        const { range, unit } = event.target.dataset;
        if (!range) return;
        dragging = true;
        controls.querySelector(`[data-output="${range}"]`).textContent = `${event.target.value}${unit}`;
    });
    controls.addEventListener('click', (event) => {
        const chip = event.target.closest('[data-select]');
        if (chip && chip.getAttribute('aria-pressed') !== 'true') {
            send({ [chip.dataset.select]: chip.dataset.value });
        }
    });
    head.addEventListener('click', async (event) => {
        if (!event.target.closest('#favorite')) return;
        try {
            device = await api(`/devices/${id}`, { method: 'PATCH', body: { favorite: !device.favorite } });
            render();
        } catch (e) {
            toast(e.message);
        }
    });
    el.querySelector('#edit-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = new FormData(event.target);
        const roomId = form.get('roomId');
        try {
            device = await api(`/devices/${id}`, {
                method: 'PATCH',
                body: { name: form.get('name'), roomId: roomId ? Number(roomId) : null, clearRoom: !roomId },
            });
            toast('변경 내용을 저장했습니다.');
            render();
        } catch (e) {
            toast(e.message);
        }
    });
    el.querySelector('#delete').addEventListener('click', async () => {
        if (!confirm(`${device.name}을(를) 삭제할까요? 사용 기록도 함께 삭제되고, 루틴에서도 빠집니다.`)) return;
        try {
            await api(`/devices/${id}`, { method: 'DELETE' });
            toast('기기를 삭제했습니다.');
            location.hash = '#/devices';
        } catch (e) {
            toast(e.message);
        }
    });

    render();
    return { refresh };
}
