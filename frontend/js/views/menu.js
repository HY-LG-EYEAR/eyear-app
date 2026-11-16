// 메뉴 탭
import { api, setToken } from '../api.js';
import { clearSession, state } from '../state.js';
import { html, icon, paint, toast, topbar } from '../ui.js';

const item = (href, iconName, label) => html`<a class="list-item" href="${href}">${icon(iconName)}<span class="grow">${label}</span>${icon('chevron')}</a>`;

export default function menuView(el) {
    paint(el, html`${topbar('메뉴')}
        <div class="card"><strong>${state.user.name}</strong><div class="muted">${state.user.email}</div></div>
        <h2>관리</h2>
        <div class="list">
            ${item('#/homes', 'home', '집과 공간 관리')}
            ${item('#/notifications', 'bell', '알림')}
        </div>
        <h2>지원</h2>
        <div class="list">
            ${item('#/diagnosis', 'stethoscope', '스마트 진단')}
            ${item('#/support', 'help', '고객지원')}
        </div>
        <button class="btn block" type="button" id="logout" style="margin-top:24px">${icon('logout')}로그아웃</button>`);

    el.querySelector('#logout').addEventListener('click', async () => {
        try {
            await api('/auth/logout', { method: 'POST' });
        } catch (e) {
            if (e.status !== 401) {
                toast(e.message);
                return;
            }
        }
        setToken(null);
        clearSession();
        location.hash = '#/login';
    });
}
