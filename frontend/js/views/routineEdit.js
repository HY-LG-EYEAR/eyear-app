// 루틴 만들기와 편집
import { api } from '../api.js';
import { state, typeOf } from '../state.js';
import { DAY_LABELS, html, paint, toast, topbar } from '../ui.js';

function commandField(device, cap, current) {
    const name = `${device.id}:${cap.key}`;
    const label = html`<span class="muted">${cap.label}</span>`;
    if (cap.kind === 'RANGE') {
        return html`<div class="cmd-row">${label}
            <input class="input" type="number" data-cmd="${name}" data-kind="RANGE" aria-label="${device.name} ${cap.label}"
                min="${cap.min}" max="${cap.max}" step="${cap.step}" placeholder="변경 안 함" value="${current ?? ''}"></div>`;
    }
    const options = cap.kind === 'TOGGLE'
        ? [{ value: 'true', label: '켜기' }, { value: 'false', label: '끄기' }]
        : cap.options;
    return html`<div class="cmd-row">${label}
        <select class="input" data-cmd="${name}" data-kind="${cap.kind}" aria-label="${device.name} ${cap.label}">
            <option value="">변경 안 함</option>
            ${options.map((o) => html`<option value="${o.value}" ${String(current) === o.value ? 'selected' : ''}>${o.label}</option>`)}
        </select></div>`;
}

export default async function routineEditView(el, [id]) {
    const [devices, routine] = await Promise.all([
        api(`/homes/${state.homeId}/devices`),
        id ? api(`/routines/${id}`) : null,
    ]);
    const actions = new Map((routine?.actions ?? []).map((a) => [a.deviceId, a.command]));
    let trigger = routine?.trigger ?? 'MANUAL';
    const days = new Set(routine?.days ?? Object.keys(DAY_LABELS));

    paint(el, html`${topbar(id ? '루틴 편집' : '루틴 만들기', { back: '#/routines' })}
        <form id="routine-form" novalidate>
            <div class="card">
                <label class="field">루틴 이름<input class="input" name="name" value="${routine?.name ?? ''}" maxlength="30" required></label>
                <div class="muted" style="font-weight:600;margin-bottom:6px">실행 조건</div>
                <div class="chips" role="group" aria-label="실행 조건">
                    <button class="chip" type="button" data-trigger="MANUAL">직접 실행</button>
                    <button class="chip" type="button" data-trigger="TIME">시간 예약</button>
                </div>
                <div id="time-fields" style="margin-top:14px">
                    <label class="field">시간<input class="input" name="time" type="time" value="${routine?.time ?? '07:00'}"></label>
                    <div class="chips wrap" role="group" aria-label="반복 요일">
                        ${Object.entries(DAY_LABELS).map(([day, label]) => html`<button class="chip" type="button" data-day="${day}">${label}</button>`)}
                    </div>
                </div>
            </div>
            <h2>실행할 기기</h2>
            <p class="muted" style="margin-bottom:10px">꺼진 기기의 설정을 바꾸려면 전원도 함께 '켜기'로 선택하세요.</p>
            ${devices.length ? html`<div class="stack">${devices.map((device) => {
                const command = actions.get(device.id);
                return html`<div class="card">
                    <label class="check"><input type="checkbox" data-device="${device.id}" ${command ? 'checked' : ''}>${device.name}</label>
                    <div class="cmd-block" data-block="${device.id}" ${command ? '' : 'hidden'}>
                        ${typeOf(device.type).capabilities.filter((c) => c.writable).map((c) => commandField(device, c, command?.[c.key]))}
                    </div>
                </div>`;
            })}</div>` : html`<div class="card empty"><p>먼저 기기를 등록해 주세요.</p></div>`}
            <div class="form-actions">
                ${id ? html`<button class="btn danger" type="button" id="delete">삭제</button>` : ''}
                <button class="btn primary" type="submit">저장</button>
            </div>
        </form>`);

    const syncChips = () => {
        el.querySelectorAll('[data-trigger]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.trigger === trigger)));
        el.querySelectorAll('[data-day]').forEach((b) => b.setAttribute('aria-pressed', String(days.has(b.dataset.day))));
        el.querySelector('#time-fields').hidden = trigger !== 'TIME';
    };

    el.addEventListener('click', async (event) => {
        const triggerChip = event.target.closest('[data-trigger]');
        const dayChip = event.target.closest('[data-day]');
        if (triggerChip) {
            trigger = triggerChip.dataset.trigger;
            syncChips();
        } else if (dayChip) {
            if (days.has(dayChip.dataset.day)) days.delete(dayChip.dataset.day);
            else days.add(dayChip.dataset.day);
            syncChips();
        } else if (event.target.closest('#delete')) {
            if (!confirm('이 루틴을 삭제할까요?')) return;
            try {
                await api(`/routines/${id}`, { method: 'DELETE' });
                location.hash = '#/routines';
            } catch (e) {
                toast(e.message);
            }
        }
    });

    el.addEventListener('change', (event) => {
        const deviceId = event.target.dataset.device;
        if (deviceId) el.querySelector(`[data-block="${deviceId}"]`).hidden = !event.target.checked;
    });

    function collectActions() {
        const selected = [...el.querySelectorAll('[data-device]:checked')];
        return selected.map((box) => {
            const command = {};
            el.querySelectorAll(`[data-block="${box.dataset.device}"] [data-cmd]`).forEach((field) => {
                if (field.value === '') return;
                const key = field.dataset.cmd.split(':')[1];
                if (field.dataset.kind === 'RANGE') command[key] = Number(field.value);
                else if (field.dataset.kind === 'TOGGLE') command[key] = field.value === 'true';
                else command[key] = field.value;
            });
            return { deviceId: Number(box.dataset.device), command, name: box.parentElement.textContent.trim() };
        });
    }

    el.querySelector('#routine-form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = new FormData(event.target);
        const selected = collectActions();
        const blank = selected.find((a) => Object.keys(a.command).length === 0);
        if (blank) {
            toast(`${blank.name}: 동작을 하나 이상 선택해 주세요.`);
            return;
        }
        const body = {
            name: form.get('name'),
            trigger,
            time: trigger === 'TIME' ? form.get('time') : null,
            days: trigger === 'TIME' ? [...days] : [],
            actions: selected.map(({ deviceId, command }) => ({ deviceId, command })),
        };
        try {
            if (id) await api(`/routines/${id}`, { method: 'PUT', body });
            else await api(`/homes/${state.homeId}/routines`, { method: 'POST', body });
            toast('루틴을 저장했습니다.');
            location.hash = '#/routines';
        } catch (e) {
            toast(e.message);
        }
    });

    syncChips();
}
