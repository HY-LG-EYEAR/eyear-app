// 고객지원: 자주 묻는 질문
import { html, paint, topbar } from '../ui.js';

const FAQ = [
    ['기기가 연결 끊김으로 표시돼요.', '기기 전원과 Wi-Fi 상태를 확인한 뒤, 기기 화면의 스마트 진단을 실행해 보세요.'],
    ['예약 루틴은 언제 실행되나요?', '서버 시간 기준으로 지정한 요일과 시각에 실행되며, 결과는 알림으로 남습니다.'],
    ['루틴 일부가 실패했다고 나와요.', '꺼져 있거나 연결이 끊긴 기기는 제어할 수 없습니다. 설정을 바꾸는 루틴에는 전원 켜기를 함께 넣어 주세요.'],
    ['전력 사용량은 정확한가요?', '현재 버전의 사용량은 시뮬레이터가 계산한 데모 값입니다.'],
];

export default function supportView(el) {
    paint(el, html`${topbar('고객지원', { back: '#/menu' })}
        <h2>자주 묻는 질문</h2>
        <div class="stack">${FAQ.map(([q, a]) => html`<details class="card" style="margin-top:0">
            <summary style="color:var(--ink);font-size:15px;font-weight:600">${q}</summary>
            <p class="muted">${a}</p>
        </details>`)}</div>`);
}
