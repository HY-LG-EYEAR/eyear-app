// 기기 추가: 종류 선택 후 이름과 공간 입력
import { api } from '../api.js';
import { state, typeOf } from '../state.js';
import { html, icon, paint, toast, topbar } from '../ui.js';

export default async function addDeviceView(el) {
    const rooms = await api(`/homes/${state.homeId}/rooms`);
    let selected = null;

    function render() {
        if (!selected) {
            const categories = [...new Set(state.catalog.map((t) => t.category))];
            paint(el, html`${topbar('기기 추가', { back: '#/devices' })}
                <p class="muted">추가할 기기 종류를 선택하세요. 시뮬레이션 기기로 등록됩니다.</p>
                ${categories.map((category) => html`<h2>${category}</h2>
                    <div class="list">${state.catalog.filter((t) => t.category === category).map((t) => html`
                        <button class="list-item" type="button" data-type="${t.type}">
                            ${icon(t.type)}<span class="grow">${t.label}</span>${icon('chevron')}
                        </button>`)}
                    </div>`)}`);
            return;
        }
        const type = typeOf(selected);
        paint(el, html`${topbar(`${type.label} 추가`, { actions: html`<button class="btn small" type="button" id="change">종류 변경</button>` })}
            <form class="card" id="device-form">
                <label class="field">기기 이름
                    <input class="input" name="name" value="${type.label}" maxlength="30" required>
                </label>
                <label class="field">공간
                    <select class="input" name="roomId">
                        <option value="">미지정</option>
                        ${rooms.map((r) => html`<option value="${r.id}">${r.name}</option>`)}
                    </select>
                </label>
                <button class="btn primary block" type="submit">등록</button>
            </form>`);
    }

    el.addEventListener('click', (event) => {
        const typeButton = event.target.closest('[data-type]');
        if (typeButton) {
            selected = typeButton.dataset.type;
            render();
        } else if (event.target.closest('#change')) {
            selected = null;
            render();
        }
    });

    el.addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = new FormData(event.target);
        const button = event.target.querySelector('button[type="submit"]');
        button.disabled = true;
        try {
            const device = await api(`/homes/${state.homeId}/devices`, {
                method: 'POST',
                body: { type: selected, name: form.get('name'), roomId: form.get('roomId') ? Number(form.get('roomId')) : null },
            });
            toast('기기를 등록했습니다.');
            location.hash = `#/devices/${device.id}`;
        } catch (e) {
            button.disabled = false;
            toast(e.message);
        }
    });

    render();
}
