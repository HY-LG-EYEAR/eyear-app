// 알림 목록
import { api } from '../api.js';
import { html, paint, toast, topbar } from '../ui.js';

const formatTime = (iso) => new Date(iso).toLocaleString('ko-KR', {
    month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit',
});

export default async function notificationsView(el) {
    el.innerHTML = String(html`${topbar('알림', {
        back: '#/home',
        actions: html`<button class="btn small" type="button" id="read-all">모두 읽음</button>`,
    })}<div id="body"></div>`);
    const body = el.querySelector('#body');

    async function refresh() {
        const items = await api('/notifications');
        paint(body, items.length ? html`<div class="list">${items.map((n) => html`
            <button class="list-item ${n.read ? '' : 'unread'}" type="button" data-id="${n.id}" data-device="${n.deviceId ?? ''}">
                <span class="grow"><strong>${n.title}</strong><br>
                    <span>${n.body}</span><br><span class="muted">${formatTime(n.createdAt)}</span></span>
            </button>`)}</div>` : html`<div class="card empty"><p>새 알림이 없습니다.</p></div>`);
    }

    el.querySelector('#read-all').addEventListener('click', async () => {
        try {
            await api('/notifications/read-all', { method: 'POST' });
            await refresh();
        } catch (e) {
            toast(e.message);
        }
    });
    body.addEventListener('click', async (event) => {
        const row = event.target.closest('[data-id]');
        if (!row) return;
        try {
            await api(`/notifications/${row.dataset.id}/read`, { method: 'POST' });
        } catch (e) {
            toast(e.message);
            return;
        }
        if (row.dataset.device) location.hash = `#/devices/${row.dataset.device}`;
        else await refresh();
    });

    await refresh();
    return { refresh };
}
