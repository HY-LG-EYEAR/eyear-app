/**
 * 웹 전용 프록시. 백엔드에 CORS 설정이 없어 브라우저가 직접 호출할 수 없으므로
 * 개발 서버를 거쳐 전달한다. 네이티브 앱은 이 경로를 쓰지 않는다.
 */
const BACKEND = process.env.API_PROXY_TARGET ?? 'http://localhost:8081';
const NO_BODY_STATUSES = [204, 205, 304];

async function proxy(request: Request) {
  const { pathname, search } = new URL(request.url);
  const headers = new Headers();
  for (const name of ['authorization', 'content-type']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const body = request.method === 'GET' ? undefined : await request.text();

  let response: Response;
  try {
    response = await fetch(`${BACKEND}${pathname}${search}`, { method: request.method, headers, body });
  } catch {
    return Response.json({ message: '서버에 연결할 수 없습니다.' }, { status: 502 });
  }

  // 204 같은 상태에 빈 문자열이라도 본문을 넣으면 Response 생성이 실패한다.
  const hasBody = !NO_BODY_STATUSES.includes(response.status);
  return new Response(hasBody ? await response.text() : null, {
    status: response.status,
    headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' },
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
