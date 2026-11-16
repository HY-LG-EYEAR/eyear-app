// 홈 탭: 집 선택, 요약, 즐겨찾는 기기, 스마트 루틴
import { api } from '../api.js';
import { selectHome, state } from '../state.js';
import { bindQuickToggle, deviceCard, html, icon, paint, runRoutine } from '../ui.js';

export default async function homeView(el) {
    el.innerHTML = String(html`<header class="topbar">
        <select class="home-select" id="home-select" aria-label="집 선택">
            ${state.homes.map((h) => html`<option value="${h.id}" ${h.id === state.homeId ? 'selected' : ''}>${h.name}</option>`)}
        </select>
        <a class="icon-btn" href="#/notifications" aria-label="알림">${icon('bell')}<span id="unread"></span></a>
    </header>
    <div id="body"></div>`);
    const body = el.querySelector('#body');
    const unread = el.querySelector('#unread');

    async function refresh() {
        const homeId = state.homeId;
        const [devices, routines, energy, count] = await Promise.all([
            api(`/homes/${homeId}/devices`),
            api(`/homes/${homeId}/routines`),
            api(`/homes/${homeId}/energy?days=1`),
            api('/notifications/unread-count'),
        ]);
        paint(unread, count.count ? html`<span class="badge">${count.count > 99 ? '99+' : count.count}</span>` : '');
        const favorites = devices.filter((d) => d.favorite);
        const activeCount = devices.filter((d) => d.active).length;
        paint(body, html`
            <section class="summary" aria-label="요약">
                <div class="card stat"><strong>${activeCount}<small class="muted"> / ${devices.length}대</small></strong><span class="muted">작동 중인 기기</span></div>
                <a class="card stat" href="#/report"><strong>${energy.todayKwh.toFixed(2)}<small class="muted"> kWh</small></strong><span class="muted">오늘 사용 전력</span></a>
            </section>
            <h2>스마트 루틴</h2>
            ${routines.length ? html`<div class="routine-strip">
                ${routines.map((r) => html`<button class="btn" type="button" data-run="${r.id}">${icon('play')}${r.name}</button>`)}
            </div>` : html`<a class="btn block" href="#/routines/new">${icon('plus')}루틴 만들기</a>`}
            <h2>즐겨찾는 기기</h2>
            ${favorites.length ? html`<div class="device-grid">${favorites.map(deviceCard)}</div>`
                : html`<div class="card empty">
                    <p>${devices.length ? '기기 화면에서 별표를 눌러 즐겨찾기에 추가하세요.' : '아직 등록된 기기가 없습니다.'}</p>
                    <a class="btn" href="#/devices${devices.length ? '' : '/new'}">${devices.length ? '기기 보기' : '기기 추가'}</a>
                </div>`}
        `);
    }

    el.querySelector('#home-select').addEventListener('change', async (event) => {
        selectHome(Number(event.target.value));
        await refresh();
    });
    bindQuickToggle(body, refresh);
    body.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-run]');
        if (!button) return;
        button.disabled = true;
        await runRoutine(button.dataset.run);
        await refresh();
        button.disabled = false;
    });

    await refresh();
    return { refresh };
}
