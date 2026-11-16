// 백엔드 REST API 호출 래퍼
const TOKEN_KEY = 'eyear.token';

function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}

function write(key, value) {
    try {
        if (value == null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    } catch { /* 저장소를 쓸 수 없는 환경이면 이번 세션 동안만 유지된다. */ }
}

let token = read(TOKEN_KEY);

export const storage = { read, write };
export const hasToken = () => Boolean(token);

export function setToken(value) {
    token = value;
    write(TOKEN_KEY, value);
}

export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export async function api(path, { method = 'GET', body } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response;
    try {
        response = await fetch(`/api${path}`, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        throw new ApiError(0, '서버에 연결할 수 없습니다.');
    }

    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* JSON이 아닌 오류 응답 */ }

    if (!response.ok) {
        if (response.status === 401 && token) {
            setToken(null);
            location.hash = '#/login';
        }
        throw new ApiError(response.status, data?.message ?? '요청을 처리하지 못했습니다.');
    }
    return data;
}
