// 해시 라우터와 앱 셸(하단 탭, 주기적 새로고침)
import { ApiError, hasToken } from './api.js';
import { loadSession, state } from './state.js';
import { html, icon, paint, topbar } from './ui.js';
import authView from './views/auth.js';
import homeView from './views/home.js';
import devicesView from './views/devices.js';
import addDeviceView from './views/addDevice.js';
import deviceDetailView from './views/deviceDetail.js';
import routinesView from './views/routines.js';
import routineEditView from './views/routineEdit.js';
import reportView from './views/report.js';
import menuView from './views/menu.js';
import notificationsView from './views/notifications.js';
import homesView from './views/homes.js';
import diagnosisView from './views/diagnosis.js';
import supportView from './views/support.js';

const POLL_MS = 4000;

const TABS = [
    { id: 'home', label: '홈', icon: 'home' },
    { id: 'devices', label: '디바이스', icon: 'devices' },
    { id: 'routines', label: '루틴', icon: 'routine' },
    { id: 'report', label: '리포트', icon: 'chart' },
    { id: 'menu', label: '메뉴', icon: 'menu' },
];

const ROUTES = [
    { re: /^\/home$/, view: homeView, tab: 'home' },
    { re: /^\/devices$/, view: devicesView, tab: 'devices' },
    { re: /^\/devices\/new$/, view: addDeviceView },
    { re: /^\/devices\/(\d+)$/, view: deviceDetailView },
    { re: /^\/routines$/, view: routinesView, tab: 'routines' },
    { re: /^\/routines\/new$/, view: routineEditView },
    { re: /^\/routines\/(\d+)$/, view: routineEditView },
    { re: /^\/report$/, view: reportView, tab: 'report' },
    { re: /^\/menu$/, view: menuView, tab: 'menu' },
    { re: /^\/notifications$/, view: notificationsView },
    { re: /^\/homes$/, view: homesView },
    { re: /^\/diagnosis$/, view: diagnosisView },
    { re: /^\/diagnosis\/(\d+)$/, view: diagnosisView },
    { re: /^\/support$/, view: supportView },
];

const viewRoot = document.getElementById('view');
const tabs = document.getElementById('tabs');

let navigation = 0;
let pollTimer = null;

function renderTabs(active) {
    tabs.hidden = !active;
    if (!active) return;
    paint(tabs, TABS.map((t) => html`<a href="#/${t.id}" ${t.id === active ? html`aria-current="page"` : ''}>
        ${icon(t.icon)}<span>${t.label}</span></a>`).join(''));
}

async function route() {
    const current = ++navigation;
    clearInterval(pollTimer);
    const path = location.hash.replace(/^#/, '') || '/home';

    if (path === '/login') {
        renderTabs(null);
        if (hasToken()) {
            location.hash = '#/home';
            return;
        }
        const el = document.createElement('div');
        viewRoot.replaceChildren(el);
        authView(el);
        return;
    }
    if (!hasToken()) {
        location.hash = '#/login';
        return;
    }

    const matched = ROUTES.map((r) => ({ r, m: path.match(r.re) })).find((x) => x.m);
    if (!matched) {
        location.hash = '#/home';
        return;
    }

    const el = document.createElement('div');
    viewRoot.replaceChildren(el);
    window.scrollTo(0, 0);
    renderTabs(matched.r.tab);

    try {
        if (!state.user) await loadSession();
        if (current !== navigation) return;
        const controller = await matched.r.view(el, matched.m.slice(1));
        if (current !== navigation || !controller?.refresh) return;
        pollTimer = setInterval(() => {
            if (!document.hidden) controller.refresh().catch(() => { /* 다음 주기에 다시 시도한다. */ });
        }, POLL_MS);
    } catch (e) {
        if (current !== navigation) return;
        if (e instanceof ApiError && e.status === 401) return;
        paint(el, html`${topbar('문제가 발생했습니다', { back: matched.r.tab ? undefined : '#/home' })}
            <div class="empty"><p>${e.message}</p><button class="btn" type="button" id="retry">다시 시도</button></div>`);
        el.querySelector('#retry').addEventListener('click', route);
    }
}

window.addEventListener('hashchange', route);
route();
