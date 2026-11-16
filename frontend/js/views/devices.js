// 디바이스 탭: 공간별 필터와 카테고리별 기기 목록
import { api } from '../api.js';
import { state } from '../state.js';
import { bindQuickToggle, deviceCard, html, icon, paint, topbar } from '../ui.js';

const ALL = 'all';
const NONE = 'none';

export default async function devicesView(el) {
    let filter = ALL;
    el.innerHTML = String(html`${topbar('디바이스', {
        actions: html`<a class="icon-btn" href="#/devices/new" aria-label="기기 추가">${icon('plus')}</a>`,
    })}<div id="body"></div>`);
    const body = el.querySelector('#body');

    async function refresh() {
        const [devices, rooms] = await Promise.all([
            api(`/homes/${state.homeId}/devices`),
            api(`/homes/${state.homeId}/rooms`),
        ]);
        const hasUnassigned = devices.some((d) => d.roomId == null);
        const shown = devices.filter((d) => {
            if (filter === ALL) return true;
            if (filter === NONE) return d.roomId == null;
            return String(d.roomId) === filter;
        });
        const categories = [...new Set(state.catalog.map((t) => t.category))];
        const chip = (value, label) => html`<button class="chip" type="button" data-filter="${value}" aria-pressed="${String(filter === value)}">${label}</button>`;

        paint(body, html`
            <div class="chips" role="group" aria-label="공간 선택">
                ${chip(ALL, '전체')}
                ${rooms.map((r) => chip(String(r.id), r.name))}
                ${hasUnassigned ? chip(NONE, '미지정') : ''}
            </div>
            ${categories.map((category) => {
                const items = shown.filter((d) => d.category === category);
                return items.length ? html`<h2>${category}</h2><div class="device-grid">${items.map(deviceCard)}</div>` : '';
            })}
            ${shown.length ? '' : html`<div class="card empty" style="margin-top:16px"><p>이 공간에 기기가 없습니다.</p>
                <a class="btn" href="#/devices/new">기기 추가</a></div>`}
        `);
    }

    bindQuickToggle(body, refresh);
    body.addEventListener('click', (event) => {
        const chip = event.target.closest('[data-filter]');
        if (!chip) return;
        filter = chip.dataset.filter;
        refresh();
    });

    await refresh();
    return { refresh };
}
