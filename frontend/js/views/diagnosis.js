// 스마트 진단: 기기 선택과 진단 결과
import { api } from '../api.js';
import { state } from '../state.js';
import { html, icon, paint, topbar } from '../ui.js';

export default async function diagnosisView(el, [id]) {
    if (!id) {
        const devices = await api(`/homes/${state.homeId}/devices`);
        paint(el, html`${topbar('스마트 진단', { back: '#/menu' })}
            <p class="muted" style="margin-bottom:10px">진단할 기기를 선택하세요.</p>
            ${devices.length ? html`<div class="list">${devices.map((d) => html`
                <a class="list-item" href="#/diagnosis/${d.id}">${icon(d.type)}<span class="grow">${d.name}</span>${icon('chevron')}</a>`)}
            </div>` : html`<div class="card empty"><p>등록된 기기가 없습니다.</p></div>`}`);
        return;
    }

    const result = await api(`/devices/${id}/diagnosis`, { method: 'POST' });
    const ok = result.overall === 'OK';
    const statusText = (status) => (status === 'OK' ? '정상' : '확인 필요');
    paint(el, html`${topbar('스마트 진단', { back: `#/devices/${id}` })}
        <div class="hero"><strong>${result.deviceName}</strong>
            <span class="${ok ? 'status-ok' : 'status-warn'}">${ok ? '모든 항목이 정상입니다' : '확인이 필요한 항목이 있습니다'}</span></div>
        <div class="list">${result.checks.map((c) => html`<div class="list-item"><span class="grow">
            <strong>${c.name}</strong> <span class="${c.status === 'OK' ? 'status-ok' : 'status-warn'}">${statusText(c.status)}</span><br>
            <span class="muted">${c.message}</span></span></div>`)}</div>
        <a class="btn block" href="#/support" style="margin-top:12px">고객지원 보기</a>`);
}
