// 집과 공간 관리
import { api } from '../api.js';
import { selectHome, setHomes, state } from '../state.js';
import { html, paint, toast, topbar } from '../ui.js';

export default async function homesView(el) {
    async function render() {
        const rooms = await api(`/homes/${state.homeId}/rooms`);
        paint(el, html`${topbar('집과 공간 관리', { back: '#/menu' })}
            <h2>집</h2>
            <div class="list">${state.homes.map((h) => html`
                <button class="list-item" type="button" data-home="${h.id}" aria-pressed="${String(h.id === state.homeId)}">
                    <span class="grow">${h.name}</span>
                    ${h.id === state.homeId ? html`<span class="muted">현재 집</span>` : ''}
                </button>`)}</div>
            <form class="card" data-form="home" style="margin-top:10px">
                <label class="field">새 집 이름<input class="input" name="name" maxlength="30" required></label>
                <button class="btn block" type="submit">집 추가</button>
            </form>
            <h2>공간</h2>
            ${rooms.length ? html`<div class="list">${rooms.map((r) => html`<div class="list-item">
                <span class="grow">${r.name}</span>
                <button class="btn small danger" type="button" data-room="${r.id}" data-name="${r.name}">삭제</button>
            </div>`)}</div>` : html`<div class="card empty"><p>공간이 없습니다.</p></div>`}
            <form class="card" data-form="room" style="margin-top:10px">
                <label class="field">새 공간 이름<input class="input" name="name" maxlength="30" required></label>
                <button class="btn block" type="submit">공간 추가</button>
            </form>`);
    }

    async function guarded(action) {
        try {
            await action();
            await render();
        } catch (e) {
            toast(e.message);
        }
    }

    el.addEventListener('click', (event) => {
        const home = event.target.closest('[data-home]');
        const room = event.target.closest('[data-room]');
        if (home) {
            guarded(async () => selectHome(Number(home.dataset.home)));
        } else if (room && confirm(`${room.dataset.name}을(를) 삭제할까요? 안에 있던 기기는 공간 미지정으로 남습니다.`)) {
            guarded(() => api(`/rooms/${room.dataset.room}`, { method: 'DELETE' }));
        }
    });

    el.addEventListener('submit', (event) => {
        event.preventDefault();
        const form = event.target;
        const name = new FormData(form).get('name');
        guarded(async () => {
            if (form.dataset.form === 'home') {
                const created = await api('/homes', { method: 'POST', body: { name } });
                setHomes(await api('/homes'));
                selectHome(created.id);
            } else {
                await api(`/homes/${state.homeId}/rooms`, { method: 'POST', body: { name } });
            }
        });
    });

    await render();
}
