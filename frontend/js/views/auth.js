// 로그인과 회원가입
import { api, setToken } from '../api.js';
import { hideToast, html, icon, paint, toast } from '../ui.js';

export default function authView(el) {
    let signup = false;

    const render = () => paint(el, html`<div class="auth">
        <div class="brand">${icon('home')}<span>EYEAR</span></div>
        <p class="muted">집 안의 가전을 한곳에서 제어하세요.</p>
        <form class="card" id="auth-form">
            <label class="field">이메일
                <input class="input" name="email" type="email" autocomplete="username" required>
            </label>
            ${signup ? html`<label class="field">이름
                <input class="input" name="name" autocomplete="name" maxlength="30" required>
            </label>` : ''}
            <label class="field">비밀번호
                <input class="input" name="password" type="password" minlength="${signup ? 8 : 1}"
                    autocomplete="${signup ? 'new-password' : 'current-password'}" required>
            </label>
            <button class="btn primary block" type="submit">${signup ? '가입하기' : '로그인'}</button>
        </form>
        <p style="text-align:center">
            <button class="link-btn" type="button" id="switch">${signup ? '이미 계정이 있어요' : '새 계정 만들기'}</button>
        </p>
        ${signup ? '' : html`<button class="btn block" type="button" id="demo">데모 계정으로 둘러보기</button>`}
    </div>`);

    async function submit(path, body) {
        try {
            const { token } = await api(path, { method: 'POST', body });
            setToken(token);
            hideToast();
            location.hash = '#/home';
        } catch (e) {
            toast(e.message);
        }
    }

    el.addEventListener('submit', (event) => {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.target));
        submit(signup ? '/auth/signup' : '/auth/login', body);
    });
    el.addEventListener('click', (event) => {
        if (event.target.closest('#switch')) {
            signup = !signup;
            render();
        } else if (event.target.closest('#demo')) {
            submit('/auth/login', { email: 'demo@example.com', password: 'demo1234' });
        }
    });

    render();
}
