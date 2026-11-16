// 루틴 탭: 목록, 실행, 사용 설정
import { api } from '../api.js';
import { state } from '../state.js';
import { html, icon, paint, routineTriggerText, runRoutine, toast, topbar } from '../ui.js';

export default async function routinesView(el) {
    el.innerHTML = String(html`${topbar('스마트 루틴', {
        actions: html`<a class="icon-btn" href="#/routines/new" aria-label="루틴 추가">${icon('plus')}</a>`,
    })}<div id="body" class="stack"></div>`);
    const body = el.querySelector('#body');

    async function refresh() {
        const routines = await api(`/homes/${state.homeId}/routines`);
        paint(body, routines.length ? routines.map((r) => html`<article class="card">
            <div class="routine-head">
                <div>
                    <div class="routine-name">${r.name}</div>
                    <div class="muted">${routineTriggerText(r)} · 기기 ${r.actions.length}대</div>
                </div>
                ${r.trigger === 'TIME' ? html`<label class="switch"><input type="checkbox" data-enable="${r.id}"
                    aria-label="${r.name} 예약 사용" ${r.enabled ? 'checked' : ''}><span></span></label>` : ''}
            </div>
            <div class="routine-actions">
                <button class="btn small primary" type="button" data-run="${r.id}" ${r.actions.length ? '' : 'disabled'}>${icon('play')}실행</button>
                <a class="btn small" href="#/routines/${r.id}">편집</a>
            </div>
        </article>`).join('') : html`<div class="card empty"><p>자주 쓰는 동작을 루틴으로 묶어 보세요.</p>
            <a class="btn" href="#/routines/new">루틴 만들기</a></div>`);
    }

    body.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-run]');
        if (!button) return;
        button.disabled = true;
        await runRoutine(button.dataset.run);
        button.disabled = false;
    });
    body.addEventListener('change', async (event) => {
        const id = event.target.dataset.enable;
        if (!id) return;
        try {
            await api(`/routines/${id}/enabled`, { method: 'PATCH', body: { enabled: event.target.checked } });
        } catch (e) {
            toast(e.message);
        }
        await refresh();
    });

    await refresh();
    return { refresh };
}
