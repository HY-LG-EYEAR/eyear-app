// 리포트 탭: 일별 전력 사용량 막대 차트와 기기별 사용량
import { api } from '../api.js';
import { state } from '../state.js';
import { html, icon, paint, topbar } from '../ui.js';

const shortDate = (iso) => {
    const [, m, d] = iso.split('-');
    return `${Number(m)}/${Number(d)}`;
};

/** 축 최댓값을 1, 2, 5 × 10ⁿ 단위로 올린다. */
function niceMax(value) {
    if (value <= 0) return 1;
    const base = 10 ** Math.floor(Math.log10(value));
    return [1, 2, 5, 10].find((n) => n * base >= value) * base;
}

function chart(daily) {
    const max = niceMax(Math.max(...daily.map((d) => d.kwh)));
    const labelEvery = daily.length <= 7 ? 1 : 7;
    return html`<div class="chart" id="chart">
        <div class="plot">
            ${[1, 0.5, 0].map((f) => html`<div class="grid-line" style="top:${(1 - f) * 100}%"><span>${+(max * f).toFixed(1)}</span></div>`)}
            <div class="bars">
                ${daily.map((d, i) => html`<button class="bar-col" type="button" data-i="${i}"
                    aria-label="${shortDate(d.date)} ${d.kwh.toFixed(2)} kWh">
                    <span class="bar" style="height:${(d.kwh / max) * 100}%"></span></button>`)}
            </div>
            <div class="tooltip" id="tooltip" hidden></div>
        </div>
        <div class="x-axis" aria-hidden="true">
            ${daily.map((d, i) => html`<span>${(daily.length - 1 - i) % labelEvery === 0 ? shortDate(d.date) : ''}</span>`)}
        </div>
    </div>`;
}

export default async function reportView(el) {
    let days = 7;
    let report = null;
    el.innerHTML = String(html`${topbar('에너지 리포트')}<div id="body"></div>`);
    const body = el.querySelector('#body');

    async function load() {
        report = await api(`/homes/${state.homeId}/energy?days=${days}`);
        const top = Math.max(...report.byDevice.map((d) => d.kwh), 0);
        paint(body, html`
            <div class="chips" role="group" aria-label="조회 기간">
                ${[7, 30].map((n) => html`<button class="chip" type="button" data-days="${n}" aria-pressed="${String(days === n)}">최근 ${n}일</button>`)}
            </div>
            <section class="card" style="margin-top:12px">
                <div class="muted">일별 사용 전력 (kWh)</div>
                <div class="hero-number">${report.totalKwh.toFixed(1)}<small>kWh</small></div>
                ${chart(report.daily)}
                <details>
                    <summary>표로 보기</summary>
                    <div class="table-wrap"><table>
                        <thead><tr><th scope="col">날짜</th><th scope="col">사용량(kWh)</th></tr></thead>
                        <tbody>${report.daily.map((d) => html`<tr><td>${shortDate(d.date)}</td><td>${d.kwh.toFixed(2)}</td></tr>`)}</tbody>
                    </table></div>
                </details>
            </section>
            <h2>기기별 사용량</h2>
            ${report.byDevice.length ? html`<div class="list">${report.byDevice.map((d) => html`
                <a class="list-item" href="#/devices/${d.deviceId}">
                    ${icon(d.type)}
                    <div class="share">
                        <div class="share-row"><span>${d.name}</span><span class="muted">${d.kwh.toFixed(2)} kWh</span></div>
                        <div class="share-track"><span class="share-fill" style="width:${top ? (d.kwh / top) * 100 : 0}%"></span></div>
                    </div>
                </a>`)}</div>` : html`<div class="card empty"><p>등록된 기기가 없습니다.</p></div>`}
            <p class="muted" style="margin-top:12px">데모 값입니다. 실제 전력 계량 데이터가 아니라 시뮬레이터가 계산한 값입니다.</p>
        `);
    }

    /** 마우스, 터치, 키보드 모두에서 막대의 값을 보여 준다. */
    function showTooltip(col) {
        const tooltip = body.querySelector('#tooltip');
        if (!tooltip) return;
        body.querySelectorAll('.bar-col.selected').forEach((c) => c.classList.remove('selected'));
        if (!col) {
            tooltip.hidden = true;
            return;
        }
        const d = report.daily[Number(col.dataset.i)];
        col.classList.add('selected');
        tooltip.textContent = `${shortDate(d.date)} · ${d.kwh.toFixed(2)} kWh`;
        tooltip.hidden = false;
        const plot = col.parentElement.getBoundingClientRect();
        const box = col.getBoundingClientRect();
        const half = tooltip.offsetWidth / 2;
        const center = box.left - plot.left + box.width / 2;
        tooltip.style.left = `${Math.min(Math.max(center, half), plot.width - half)}px`;
    }

    body.addEventListener('click', async (event) => {
        const chip = event.target.closest('[data-days]');
        if (chip) {
            days = Number(chip.dataset.days);
            await load();
            return;
        }
        const col = event.target.closest('.bar-col');
        if (col) showTooltip(col);
    });
    body.addEventListener('pointerover', (event) => {
        const col = event.target.closest('.bar-col');
        if (col) showTooltip(col);
    });
    body.addEventListener('pointerout', (event) => {
        if (event.pointerType === 'mouse' && event.target.closest('.bars') && !event.relatedTarget?.closest?.('.bars')) showTooltip(null);
    });
    body.addEventListener('focusin', (event) => {
        const col = event.target.closest('.bar-col');
        if (col) showTooltip(col);
    });

    await load();
}
