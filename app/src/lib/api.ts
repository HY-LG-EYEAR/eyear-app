import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { storage } from '@/lib/storage';

const TOKEN_KEY = 'eyear.token';
const BACKEND_PORT = 8081;

/**
 * 네이티브는 백엔드에 직접 연결한다. 실기기에서 localhost는 기기 자신이므로
 * 개발 서버가 실행 중인 컴퓨터의 주소를 쓴다. EXPO_PUBLIC_API_URL이 있으면 그 값이 우선한다.
 * 웹은 CORS를 피하려고 같은 출처의 프록시(src/app/api/[...path]+api.ts)를 거친다.
 */
function resolveBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, '');
  if (Platform.OS === 'web') return '';
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:${BACKEND_PORT}`;
}

const BASE_URL = resolveBaseUrl();
export const SERVER_URL = BASE_URL;

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : '요청을 처리하지 못했습니다.';

export async function restoreToken() {
  token = await storage.read(TOKEN_KEY);
  return token;
}

export async function saveToken(value: string | null) {
  token = value;
  await storage.write(TOKEN_KEY, value);
}

/** 세션이 만료되어 401을 받았을 때 호출할 함수를 등록한다. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

type Options = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown };

export async function api<T = unknown>(path: string, { method = 'GET', body }: Options = {}) {
  const headers: Record<string, string> = {};
  headers['ngrok-skip-browser-warning'] = 'true'; 
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, '서버에 연결할 수 없습니다.');
  }

  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // JSON이 아닌 오류 응답
  }

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized?.();
    const message = (data as { message?: string } | null)?.message;
    throw new ApiError(response.status, message ?? '요청을 처리하지 못했습니다.');
  }
  return data as T;
}
